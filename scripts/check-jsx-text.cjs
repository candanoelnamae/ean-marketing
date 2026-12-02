const fs = require('node:fs');
const parser = require('@babel/parser');

const source = fs.readFileSync('App.js', 'utf8');
const ast = parser.parse(source, {
  sourceType: 'module',
  plugins: ['jsx', 'optionalChaining', 'nullishCoalescingOperator']
});

const errors = [];
function isTextElement(node) {
  return node && node.type === 'JSXElement' &&
    node.openingElement.name.type === 'JSXIdentifier' &&
    node.openingElement.name.name === 'Text';
}
function literalString(node) {
  if (!node) return false;
  if (node.type === 'StringLiteral') return node.value.trim().length > 0;
  if (node.type === 'TemplateLiteral') return node.expressions.length === 0 &&
    node.quasis.some(q => q.value.cooked && q.value.cooked.trim().length > 0);
  return false;
}
function mayRenderBareString(node) {
  if (!node) return false;
  if (literalString(node)) return true;
  if (node.type === 'LogicalExpression') return mayRenderBareString(node.right);
  if (node.type === 'ConditionalExpression') {
    return mayRenderBareString(node.consequent) || mayRenderBareString(node.alternate);
  }
  if (node.type === 'SequenceExpression') return mayRenderBareString(node.expressions.at(-1));
  return false;
}
function walk(node, parent = null) {
  if (!node || typeof node !== 'object') return;
  if (node.type === 'JSXElement') {
    const textParent = isTextElement(node);
    for (const child of node.children || []) {
      if (child.type === 'JSXText' && child.value.trim() && !textParent) {
        errors.push({line: child.loc.start.line, issue: 'Text node outside <Text>', text: child.value.trim().slice(0, 100)});
      }
      if (child.type === 'JSXExpressionContainer' && !textParent && mayRenderBareString(child.expression)) {
        errors.push({line: child.loc.start.line, issue: 'Expression may render a bare string outside <Text>'});
      }
    }
  }
  for (const [key, value] of Object.entries(node)) {
    if (key === 'loc' || key === 'start' || key === 'end') continue;
    if (Array.isArray(value)) value.forEach(item => walk(item, node));
    else if (value && typeof value === 'object') walk(value, node);
  }
}
walk(ast);
if (errors.length) {
  console.error('Potential React Native text-rendering errors:');
  for (const item of errors) console.error(JSON.stringify(item));
  process.exit(1);
}
console.log('JSX text check passed: no direct bare text nodes or obvious conditional string children found.');
