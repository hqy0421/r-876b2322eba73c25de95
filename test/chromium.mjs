import { spawn } from 'node:child_process';
import { access, mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const runParent = fileURLToPath(new URL('../node_modules/', import.meta.url));

async function chromePath() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.ProgramFiles && path.join(process.env.ProgramFiles, 'Google/Chrome/Application/chrome.exe'),
    process.env['ProgramFiles(x86)'] && path.join(process.env['ProgramFiles(x86)'], 'Microsoft/Edge/Application/msedge.exe'),
    process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google/Chrome/Application/chrome.exe'),
    '/usr/bin/chromium',
    '/usr/bin/google-chrome'
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      continue;
    }
  }
  throw new Error('Set CHROME_PATH to a local Chromium, Chrome or Edge executable.');
}

class DevTools {
  constructor(socket) {
    this.socket = socket;
    this.waiting = new Map();
    this.listeners = new Map();
    this.sequence = 0;
    socket.addEventListener('message', event => this.receive(JSON.parse(event.data)));
    socket.addEventListener('close', () => {
      for (const { fail } of this.waiting.values()) {
        fail(new Error('Chromium DevTools closed'));
      }
      this.waiting.clear();
    });
  }

  receive(message) {
    if (message.id && this.waiting.has(message.id)) {
      const pending = this.waiting.get(message.id);
      this.waiting.delete(message.id);
      if (message.error) {
        pending.fail(new Error(pending.method + ': ' + message.error.message));
      } else {
        pending.finish(message.result);
      }
    } else {
      for (const fn of this.listeners.get(message.method) ?? []) {
        fn(message.params, message.sessionId);
      }
    }
  }

  on(method, fn) {
    const listeners = this.listeners.get(method) ?? [];
    listeners.push(fn);
    this.listeners.set(method, listeners);
  }

  send(method, params = {}, sessionId) {
    const id = ++this.sequence;
    return new Promise((finish, fail) => {
      this.waiting.set(id, { method, finish, fail });
      this.socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }
}

export async function until(read, timeoutMs = 8000) {
  const start = Date.now();
  do {
    const result = await read();
    if (result) {
      return result;
    }
    await delay(25);
  } while (Date.now() - start < timeoutMs);
  throw new Error('Expected browser condition timed out');
}

async function waitFile(file, proc) {
  return until(async () => {
    if (proc.exitCode !== null) {
      throw new Error('Chromium exited with code ' + proc.exitCode);
    }
    try {
      return (await readFile(file, 'utf8')).trim();
    } catch {
      return null;
    }
  });
}

async function socketAt(url) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  return socket;
}

function browserArgs(profile) {
  return [
    '--headless=new',
    '--remote-debugging-port=0',
    '--remote-debugging-address=127.0.0.1',
    '--user-data-dir=' + profile,
    '--window-size=1360,960',
    '--disable-background-networking',
    '--disable-default-apps',
    '--disable-sync',
    '--no-first-run',
    '--no-default-browser-check',
    '--metrics-recording-only',
    '--disable-component-update',
    '--no-proxy-server',
    '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1',
    'about:blank'
  ];
}

export async function openChromium() {
  const exe = await chromePath();
  await access(runParent).catch(async () => {
    const { mkdir } = await import('node:fs/promises');
    await mkdir(runParent, { recursive: true });
  });
  const run = await mkdtemp(path.join(runParent, 'chromium-'));
  const profile = path.join(run, 'profile');
  const downloads = path.join(run, 'downloads');
  const proc = spawn(exe, browserArgs(profile), { windowsHide: true, stdio: 'ignore' });
  let socket;
  async function close() {
    socket?.close();
    if (proc.exitCode === null && proc.signalCode === null) {
      const finish = new Promise(resolve => proc.once('exit', resolve));
      proc.kill();
      await Promise.race([finish, delay(1400)]);
    }
    await rm(run, { recursive: true, force: true, maxRetries: 5, retryDelay: 180 });
  }
  try {
    const [port, endpoint] = (await waitFile(path.join(profile, 'DevToolsActivePort'), proc)).split(/\r?\n/);
    socket = await socketAt('ws://127.0.0.1:' + port + endpoint);
    const dev = new DevTools(socket);
    const revision = await dev.send('Browser.getVersion');
    const { targetId } = await dev.send('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await dev.send('Target.attachToTarget', { targetId, flatten: true });
    const send = (method, params) => dev.send(method, params, sessionId);
    const exceptions = [];
    dev.on('Runtime.exceptionThrown', (event, session) => {
      if (session === sessionId) {
        exceptions.push(event.exceptionDetails.exception?.description ?? event.exceptionDetails.text);
      }
    });
    await send('Runtime.enable');
    await send('Page.enable');
    await send('DOM.enable');
    await send('Emulation.setDeviceMetricsOverride', {
      width: 1320,
      height: 980,
      deviceScaleFactor: 1,
      mobile: false
    });
    await dev.send('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: downloads });
    async function evaluate(expression) {
      const response = await send('Runtime.evaluate', {
        expression, awaitPromise: true, returnByValue: true, userGesture: true
      });
      if (response.exceptionDetails) {
        throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
      }
      return response.result.value;
    }
    async function getDownload(match) {
      const file = await until(async () => {
        const names = await readdir(downloads).catch(() => []);
        return names.find(name => !name.endsWith('.crdownload') && match(name));
      });
      const target = path.join(downloads, file);
      // Chromium 可能先创建目标文件再写入，轮询到字节数连续两次稳定且非空，避免读到半成品。
      let previous = -1;
      await until(async () => {
        const size = (await stat(target)).size;
        const stable = size > 0 && size === previous;
        previous = size;
        return stable;
      });
      return target;
    }
    return {
      evaluate,
      send,
      revision,
      exceptions,
      close,
      getDownload,
      navigate: url => send('Page.navigate', { url })
    };
  } catch (error) {
    await close();
    throw error;
  }
}

export const click = (browser, action) => browser.evaluate(
  'document.querySelector(' + JSON.stringify('[data-action="' + action + '"]') + ').click()'
);

export async function choose(browser, id, value) {
  return browser.evaluate(`(() => {
    const el = document.getElementById(${JSON.stringify(id)});
    el.value = ${JSON.stringify(value)};
    el.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
}

export async function stageReady(browser) {
  return until(() => browser.evaluate(`(() => {
    const terms = [...document.querySelectorAll('#frame-counts dt')];
    const progressTerm = terms.find(dt => dt.textContent.trim() === '进度');
    const progress = progressTerm?.nextElementSibling;
    if (!progress) return null;
    const [visible, needed] = progress.textContent.split(' / ').map(part => parseInt(part, 10));
    return visible === needed ? progress.textContent : null;
  })()`));
}

export async function loadInputFile(browser, selector, file) {
  const { root } = await browser.send('DOM.getDocument');
  const { nodeId } = await browser.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  await browser.send('DOM.setFileInputFiles', { files: [file], nodeId });
}
