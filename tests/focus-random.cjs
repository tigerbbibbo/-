const fs = require('fs');
const vm = require('vm');
const assert = require('assert/strict');
const nodes = new Map(), storage = new Map();
let now = 1000, tick;
const node = key => {
  if (!nodes.has(key)) nodes.set(key, {value: key === '#mode' ? 'normal' : '', style: {}, focus() {}, click() {}});
  return nodes.get(key);
};
const ctx = vm.createContext({
  document: {querySelector: node, addEventListener() {}, createElement: () => node('link')},
  localStorage: {getItem: k => storage.get(k) || null, setItem: (k,v) => storage.set(k,v)},
  performance: {now: () => now}, setInterval: fn => {tick = fn; return 1}, clearInterval() {}, setTimeout() {},
  Blob, URL, assert, console,
  advance: ms => {now += ms; tick()},
});
const file = process.argv[2] || 'focus-game.html';
const source = fs.readFileSync(file, 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
vm.runInContext(source, ctx);
vm.runInContext(`
const positions = [new Set(), new Set(), new Set()];
let previous = [];
for(let i=0;i<300;i++) {
 const selected=selectMissions(),ids=selected.map(m=>m.id);
 assert.equal(new Set(ids).size,3);
 assert.ok(!ids.every(id=>previous.includes(id)));
 ids.forEach((id,j)=>positions[j].add(id));previous=ids;
}
positions.forEach(s=>assert.equal(s.size,8));
for(const [difficulty,c] of Object.entries(configs)) {
 for(const m of missions) {
  for(let i=0;i<15;i++) {
   const t=makeTask(m,c);
   if(m.memory) assert.equal(t.answer,(m.reverse?t.cells.slice().reverse():t.cells).join(''));
   else assert.equal(Number(t.answer),t.cells.filter(x=>(m.targets||[m.target]).includes(x)).length);
   assert.equal(evaluate(t,t.answer,false,7,35).score,94);
   assert.ok(Math.abs(evaluate(t,t.answer,false,28,35).score-76)<1e-9);
   assert.equal(evaluate(t,'',true,35,35).score,0);
  }
  runMode=difficulty;round=0;results=[];session=[m];intro();play();
  if(m.memory){assert.equal(phase,'memorize');advance(c.exposure*1000);assert.equal(phase,'play');}
  advance(7000);finish(task.answer,false);
  assert.equal(results[0].correct,true);assert.equal(results[0].seconds,7);assert.equal(results[0].id,m.id);
 }
}
runMode='normal';round=0;session=missions.slice(0,3);results=[];
for(round=0;round<3;round++){play();if(task.memory)advance(configs.normal.exposure*1000);advance(7000);finish(task.answer,false)}
summary();assert.ok(app.innerHTML.includes('94'));assert.ok(app.innerHTML.includes('21.0초'));
round=0;play();advance(35000);assert.equal(results.at(-1).timedOut,true);assert.equal(results.at(-1).score,0);
localStorage.getItem=()=>{throw Error('blocked')};localStorage.setItem=()=>{throw Error('blocked')};
for(let i=0;i<10;i++){const before=lastSession.slice();const next=selectMissions().map(m=>m.id);assert.ok(!next.every(id=>before.includes(id)))}
console.log('PASS: 8 missions × 3 difficulties; generated answers; 300 random selections; memory timing; score; timeout; storage fallback; full session');
`, ctx);
