#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const formats = fs.readFileSync(path.join(root, 'formats.js'), 'utf8');
const engine = fs.readFileSync(path.join(root, 'digitlint.js'), 'utf8');

const target = '<script src="formats.js"></script>\n<script src="digitlint.js"></script>';
if (!html.includes(target)) {
  throw new Error('Could not locate script tags in index.html');
}

const bundled = html.replace(
  target,
  `<script>\n${formats.trimEnd()}\n</script>\n<script>\n${engine.trimEnd()}\n</script>`
);

const outPath = path.join(root, 'DigitLint.html');
fs.writeFileSync(outPath, bundled, 'utf8');
console.log(`Built standalone ${path.relative(root, outPath)} (${Buffer.byteLength(bundled, 'utf8')} bytes)`);
