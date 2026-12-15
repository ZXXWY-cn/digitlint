const assert=require('node:assert/strict');
const fs=require('node:fs');
const {read}=require('./formats');
const {compare}=require('./digitlint');
const kinds=(a,b)=>compare(a,b).map(r=>r.kind);
const file=name=>read(name,fs.readFileSync(__dirname+'/examples/'+name));
const text=(ext,s)=>read('sample.'+ext,Buffer.from(s));
async function test(){
  const [doc,tex,md]=await Promise.all(['original.docx','equivalent.tex','revision.md'].map(file));
  assert.deepEqual(kinds(doc,tex),Array(4).fill('same'));
  for(const s of [doc,tex])assert.deepEqual(kinds(s,md),['value','same','unit','citation']);
  const formula=await text('tex',String.raw`\label{eq:42} p \leq 0.05; 5\% \citep[p. 9]{Doe2023} % 200`);
  const markdown=await text('md','1. p ≤ 0.05; **5%** [@Doe2023]');
  assert.deepEqual(kinds(formula,markdown),['same','same','same']);
  assert.deepEqual(kinds(await text('tex',String.raw`\SI{250}{\milli\second}`),'0.25 s'),['same']);
  assert.equal(await text('tex',String.raw`\$30`),'$30');
  assert.equal(await text('markdown','[paper](https://example.org/2026) **12%**'),'paper 12%');
  assert.equal(await text('md','| n | p |\n|---|---|\n| 44 | &lt; 0.01 |'),'| n | p |\n|---|---|\n| 44 | < 0.01 |');
  assert.equal(await text('TXT','中文 20%'),'中文 20%');
  for(const [ext,s] of [['docx','broken'],['doc','old'],['md',''],['tex','% 23']])await assert.rejects(text(ext,s));
  console.log('Document import checks passed');
}
test().catch(e=>{console.error(e);process.exitCode=1});
