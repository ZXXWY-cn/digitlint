#!/usr/bin/env node
const fs = require('node:fs/promises');
const {compare} = require('./digitlint');
const formats = require('./formats');
const {version} = require('./package.json');

const HELP = `DigitLint v${version} — Check figures, units, operators, and citations after AI rewrites.

Usage:
  digitlint <original> <revision>
  node cli.js <original> <revision>

Supported formats:
  .docx, .tex, .latex, .md, .markdown, .txt

Exit codes:
  0  No detected differences
  1  Differences found (review recommended)
  2  Error (invalid arguments, unsupported format, or read failure)`;

async function open(path) {
  if ((await fs.stat(path)).size>formats.limit) throw Error('File too large');
  return formats.read(path,await fs.readFile(path));
}
async function main(){
  const args = process.argv.slice(2);
  if (args.includes('-h') || args.includes('--help')) {
    console.log(HELP);
    return;
  }
  if (args.includes('-v') || args.includes('--version')) {
    console.log(version);
    return;
  }
  if (args.length !== 2) throw Error('Usage: node cli.js <original> <revision> (run with --help for details)');
  const [a,b] = await Promise.all(args.map(open));
  const rows=compare(a,b);
  const differences=rows.filter(r=>r.kind!=='same');
  console.log(JSON.stringify({checked:rows.length,differences},null,2));
  process.exitCode=differences.length ? 1 : 0;
}
main().catch(e=>{console.error(e.message);process.exitCode=2});
