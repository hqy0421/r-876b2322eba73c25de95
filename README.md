# RasterTilePress

RasterTilePress 是在本机浏览器核对大幅工程线稿的纸样工作台。两份合成工程图包含工艺管线、管架、阀组、轴线和核样标记。所有素材由本仓构造。工程图、浏览器采样、印样及签样都留在本机。

## Windows 本机

需要 Node.js 22 或更新版本，以及已安装的 Google Chrome、Chromium 或 Microsoft Edge。代码采用浏览器原生 ES 模块，依赖锁文件中没有第三方包。命令在本目录执行。

```powershell
npm.cmd run build
npm.cmd test
npm.cmd run test:browser
npm.cmd start
```

`build` 生成静态 `dist/` 和实际资源哈希清单。`test` 运行几何、视图、内存驻留、排队、出样规划和时序对照的 Node 测试。`test:browser` 需要已生成 `dist/`，通过真实 Chromium 和临时回环端口运行，通过安装位置识别浏览器。可选的自定义路径用 `$env:CHROME_PATH = 'C:/path/to/chrome.exe'` 设置。浏览器测试涵盖 OffscreenCanvas、HTML Canvas、真实帧样本、本地 PNG 与签样下载、交付复核。开发服务器也可通过 `$env:PORT = '4174'` 指定端口。

- [制样台](http://127.0.0.1:4173/) 可切换纸样、跳至图面工位、平移缩放、调整图层、移动接缝或引流段及撤销。画布获得焦点后可用方向键平移，用正负号缩放，用 Escape 清除选择和测距。定位图及坐标输入可直接跳到图面位置。
- 在「画面与图块」检查当前栅格档、后端、队列和内存估计。用「记一帧」「记冷样」「记暖样」记录浏览器绘制过程，用「下载采样」取得 JSON。「栅格记录」可查看每帧实际入屏的块。
- 在「纸面交付」更改纸型、范围与密度，显示框线并下载 PNG 或签样单。「本次制样」可重取当前会话最近的印样与对应签样单。
- [交付复核](http://127.0.0.1:4173/?station=inspection) 可选择本地 PNG、比对像素尺寸、浏览实际解码图像并查看编码分段和文件中存在的密度信息。

帧时序来自浏览器的 requestAnimationFrame 和 performance.now。估计内存使用 RGBA 像素数，Chrome 的内部纹理、驱动分配和 GC 时机不属于像素估计。PNG 为本地浏览器 Canvas 生成的制样品。网页在回环运行。浏览器对外无应用请求，不读取账户或个人材料。
