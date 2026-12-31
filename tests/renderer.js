import { createRenderer } from 'vue';

export function createNode(text = '') {
  return { text, children: [] };
}

export const { createApp } = createRenderer({
  createElement: () => createNode(),
  createText: createNode,
  createComment: () => createNode(),
  setText(node, text) {
    node.text = text;
  },
  setElementText(node, text) {
    node.children = [];
    node.text = text;
  },
  patchProp(node, key, previous, value) {
    if (key === 'class') node.className = value;
    if (key === 'onAnimationend') node.onAnimationend = value;
  },
  insert(node, parent, anchor) {
    const { children } = parent;
    node.parent = parent;
    children.splice(anchor ? children.indexOf(anchor) : children.length, 0, node);
  },
  remove(node) {
    const { children } = node.parent;
    children.splice(children.indexOf(node), 1);
    node.parent = null;
  },
  parentNode: node => node.parent,
  nextSibling(node) {
    const { children } = node.parent;
    return children[children.indexOf(node) + 1] ?? null;
  },
});

export function findByClass(node, name) {
  if (node.className?.split(' ').includes(name)) return [node];
  return node.children.flatMap(child => findByClass(child, name));
}

export function textContent(node) {
  return node.text + node.children.map(textContent).join('');
}

export function displayText(node) {
  // 翻页卡片只读目标数字的上半页，跳过旧数字和重复的下半页。
  if (node.className === 'count-clock-current' || node.className === 'count-clock-down') return '';
  return node.text + node.children.map(displayText).join('');
}
