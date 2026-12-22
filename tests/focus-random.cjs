const fs = require('fs');
const vm = require('vm');
const assert = require('assert/strict');
const nodes = new Map(), storage = new Map();
let now = 1000, tick;
const listeners = {};
const node = key => {
  if (!nodes.has(key)) nodes.set(key, {value: key === '#mode' ? 'normal' : '', style: {}, focus() {}, select() {}, click() {}});
  return nodes.get(key);
};
const ctx = vm.createContext({
  document: {querySelector: node, addEventListener: (event, fn) => {listeners[event] = fn}, createElement: () => node('link')},
  localStorage: {getItem: k => storage.get(k) || null, setItem: (k,v) => storage.set(k,v)},
  performance: {now: () => now}, setInterval: fn => {tick = fn; return 1}, clearInterval() {}, setTimeout() {},
  Blob, URL, assert, console, listeners,
  advance: ms => {now += ms; tick()},
});
const file = process.argv[2] || 'focus-game.html';
const source = fs.readFileSync(file, 'utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
vm.runInContext(source, ctx);
vm.runInContext(`
const positions=[new Set(),new Set(),new Set()];let previous=[];const firstCycle=new Set();
for(let i=0;i<300;i++){
 const ids=selectMissions().map(m=>m.id);assert.equal(new Set(ids).size,3);assert.ok(!ids.every(id=>previous.includes(id)));ids.forEach((id,j)=>{positions[j].add(id);if(i<5)firstCycle.add(id)});previous=ids;
}
assert.equal(firstCycle.size,14);positions.forEach(s=>assert.equal(s.size,14));
for(const [difficulty,c] of Object.entries(configs)){
 for(const m of missions){
  for(let i=0;i<15;i++){
   const t=makeTask(m,c);
   if(m.memory)assert.equal(t.answer,(m.reverse?t.cells.slice().reverse():m.ascending?t.cells.slice().sort((a,b)=>Number(a)-Number(b)):t.cells).join(''));
   else if(m.id==='sum')assert.equal(Number(t.answer),t.cells.reduce((s,x)=>s+Number(x),0));
   else if(m.id==='missing'){const ix=t.cells.indexOf('?'),nums=t.cells.map(Number);assert.equal(Number(t.answer),(nums[ix-1]+nums[ix+1])/2)}
   else if(m.equations)assert.equal(Number(t.answer),t.cells.filter(x=>{const [a,b,c]=x.split(/[+=]/).map(Number);return a+b===c}).length);
   else assert.equal(Number(t.answer),t.cells.filter(x=>(m.targets||[m.target]).includes(x)).length);
  }
  runMode=difficulty;round=0;results=[];session=[m];intro();play();
  if(m.memory){assert.equal(phase,'memorize');advance(c.exposure*1000);assert.equal(phase,'play')}
  const expected=task.answer,originalCells=task.cells.join('|');
  advance(2000);finish('0'.repeat(m.memory?c.memory:1),false);
  assert.equal(phase,'play');assert.equal(results.length,0);assert.equal(task.answer,expected);assert.equal(task.cells.join('|'),originalCells);assert.equal(currentAttempts,1);
  assert.ok(!document.querySelector('#error').textContent.includes(expected+' · 정답'));
  advance(5000);finish(expected,false);assert.equal(results[0].correct,true);assert.equal(results[0].seconds,7);assert.equal(results[0].attempts,2);assert.equal(results[0].points,50);
 }
}
runMode='normal';round=0;session=missions.slice(0,3);results=[];
for(round=0;round<3;round++){play();if(task.memory)advance(configs.normal.exposure*1000);advance(7000);finish(task.answer,false)}
summary();assert.ok(app.innerHTML.includes('94'));assert.ok(app.innerHTML.includes('21.0초'));
round=0;play();advance(2000);finish('0',false);advance(33000);assert.equal(phase,'feedback');assert.equal(results.at(-1).timedOut,true);assert.equal(results.at(-1).score,0);
round=0;session=[missions[0]];results=[];play();advance(2000);finish('0',false);document.hidden=true;listeners.visibilitychange();assert.equal(phase,'interrupted');document.hidden=false;intro();play();advance(5000);finish(task.answer,false);assert.equal(results[0].attempts,2);assert.equal(results[0].seconds,7);assert.equal(results[0].points,50);
localStorage.getItem=()=>{throw Error('blocked')};localStorage.setItem=()=>{throw Error('blocked')};
for(let i=0;i<10;i++){const before=lastSession.slice(),next=selectMissions().map(m=>m.id);assert.ok(!next.every(id=>before.includes(id)))}
console.log('PASS: 14 missions x 3 difficulties; shuffle-bag coverage; answer generation; wrong-answer retries preserve problem and timer; attempt penalty; score; timeout; storage fallback');
`,ctx);
