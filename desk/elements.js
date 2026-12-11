export function element(tag, options = {}, children = []) {
  const node = document.createElement(tag);
  const { text, className, attrs = {}, data = {} } = options;
  if (text !== undefined) {
    node.textContent = text;
  }
  if (className) {
    node.className = className;
  }
  for (const [name, value] of Object.entries(attrs)) {
    if (value !== null && value !== false) {
      node.setAttribute(name, value === true ? '' : String(value));
    }
  }
  for (const [name, value] of Object.entries(data)) {
    node.dataset[name] = value;
  }
  for (const child of children) {
    node.append(child);
  }
  return node;
}

export function button(title, action, options = {}) {
  return element('button', {
    text: title,
    className: options.primary ? 'primary' : '',
    attrs: {
      type: 'button',
      disabled: options.disabled ?? false,
      'aria-label': options.ariaLabel ?? null,
      'aria-pressed': options.pressed ?? null
    },
    data: { action, ...options.data }
  });
}

export function select(id, caption, choices) {
  const control = element('select', { attrs: { id, name: id } });
  for (const [value, title] of choices) {
    control.append(element('option', { text: title, attrs: { value } }));
  }
  const wrap = element('label', { className: 'field', attrs: { for: id } }, [
    element('span', { text: caption }),
    control
  ]);
  return { control, wrap };
}

export function row(children, attributes = {}) {
  return element('div', { className: 'button-row', attrs: attributes }, children);
}

export function readout(id) {
  return element('dl', { className: 'readout', attrs: { id } });
}

export function setReadout(node, fields) {
  const rows = fields.map(([name, value]) => element('div', {}, [
    element('dt', { text: name }),
    element('dd', { text: String(value ?? '—') })
  ]));
  node.replaceChildren(...rows);
}

export function panel(heading, id, children) {
  const name = id + '-heading';
  return element('section', { className: 'panel', attrs: { id, 'aria-labelledby': name } }, [
    element('h2', { text: heading, attrs: { id: name } }),
    ...children
  ]);
}

export function sectionLink(title, route) {
  return element('a', {
    className: 'section-link',
    text: title,
    attrs: { href: route }
  });
}
