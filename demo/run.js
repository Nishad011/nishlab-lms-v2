// Runs one demo page: fills the <template> from the Component's data and updates it after every tap.
class DCLogic {
  constructor(props) { this.props = props || {}; }
  setState(next) { this.state = { ...this.state, ...next }; draw(); }
}
let page;
const look = (path, scope) => path.trim().split('.').reduce((v, k) => (v == null ? v : v[k]), scope);
const whole = /^\s*\{\{([^}]+)\}\}\s*$/;
const fill = (text, scope) => text.replace(/\{\{([^}]+)\}\}/g, (_, p) => look(p, scope) ?? '');

function build(from, scope, into) {
  for (const n of from.childNodes) {
    if (n.nodeType === 3) { into.append(fill(n.data, scope)); continue; }
    if (n.nodeType !== 1) continue;
    const tag = n.localName;
    const one = (name) => look(n.getAttribute(name).match(whole)[1], scope);
    if (tag === 'sc-if') { if (one('value')) build(n, scope, into); continue; }
    if (tag === 'sc-for') { for (const item of one('list') || []) build(n, { ...scope, [n.getAttribute('as')]: item }, into); continue; }
    const el = n.cloneNode(false);
    el.on = {};
    for (const a of [...n.attributes]) {
      const hole = a.value.match(whole);
      if (a.name.startsWith('on') && hole) {
        el.removeAttribute(a.name);
        el.on[a.name === 'onchange' ? 'input' : a.name.slice(2)] = look(hole[1], scope);
      } else if (a.value.includes('{{')) el.setAttribute(a.name, fill(a.value, scope));
    }
    build(n, scope, el);
    into.append(el);
  }
  return into;
}

function listen(el) {
  for (const type of ['click', 'input', 'submit']) el.addEventListener(type, (e) => el.on?.[type]?.(e));
}
// On a phone the detail sits below the list, so bring it up when a list item is tapped.
document.addEventListener('click', (e) => {
  if (innerWidth < 760 && e.target.closest('[data-opens]')) document.querySelector('[data-detail]').scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
});
function adopt(el) { if (el.nodeType === 1) { listen(el); el.querySelectorAll('*').forEach(listen); } return el; }

// Change only what differs, so focus, typing and scroll position stay where they are.
function match(old, fresh) {
  const a = [...old.childNodes], b = [...fresh.childNodes];
  b.forEach((n, i) => {
    const o = a[i];
    if (!o) return old.append(adopt(n));
    if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) return o.replaceWith(adopt(n));
    if (n.nodeType === 3) { if (o.data !== n.data) o.data = n.data; return; }
    for (const at of [...o.attributes]) if (!n.hasAttribute(at.name)) o.removeAttribute(at.name);
    for (const at of n.attributes) if (o.getAttribute(at.name) !== at.value) o.setAttribute(at.name, at.value);
    if (n.localName === 'input' && n.hasAttribute('value') && o.value !== n.getAttribute('value')) o.value = n.getAttribute('value');
    o.on = n.on;
    match(o, n);
  });
  a.slice(b.length).forEach((n) => n.remove());
}
function draw() {
  if (!page) return;
  match(document.getElementById('screen'), build(document.getElementById('view').content, page.renderVals(), document.createElement('div')));
}
function start(Component) { page = new Component({}); draw(); }
