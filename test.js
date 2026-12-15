const assert = require('node:assert/strict');
const {compare} = require('./digitlint');
const cases = require('./cases.json');
for (const [source, draft, expected] of cases) {
  const rows = compare(source,draft);
  assert.deepEqual(rows.map(r=>r.kind),expected,source+' → '+draft);
  for (const {before,after} of rows) {
    if(before) assert.equal(source.slice(before.start,before.end),before.raw);
    if(after) assert.equal(draft.slice(after.start,after.end),after.raw);
  }
}
assert.throws(()=>compare('1 '.repeat(251),'1'),RangeError);
assert.ok(compare('10 20','20 10').some(r=>r.kind!=='same'));
console.log(cases.length+' fixtures, length limit and reordering check passed.');
