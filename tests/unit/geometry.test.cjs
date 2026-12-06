const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
// Execute the actual pure helpers from app.js, without initializing the UI.
const source=fs.readFileSync('dist/app.js','utf8');
const names=['point','distance','clamp','round'];
const code=names.map(name=>{
  const line=source.split('\n').find(l=>l.startsWith('const '+name+' ='));
  assert.ok(line,'Missing helper '+name);
  return line;
}).join('\n');
const h=vm.runInNewContext(code+'\n({point,distance,clamp,round})');
test('wall distance uses Euclidean geometry',()=>assert.equal(h.distance(h.point(0,0),h.point(3,4)),5));
test('coordinate rounding and bounds',()=>{assert.equal(h.round(1.234),1.23);assert.equal(h.clamp(9,0,5),5);assert.equal(h.clamp(-2,0,5),0);});
