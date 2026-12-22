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
 const selected=selectMissions();assert.ok(selected.some(m=>m.interactive));const ids=selected.map(m=>m.id);assert.equal(new Set(ids).size,3);assert.ok(ids.every(id=>!previous.includes(id)));ids.forEach((id,j)=>{positions[j].add(id);if(i<10)firstCycle.add(id)});previous=ids;
}
assert.equal(firstCycle.size,19);positions.forEach(s=>assert.equal(s.size,19));
for(const [difficulty,c] of Object.entries(configs)){
 for(const m of missions.filter(m=>!m.interactive)){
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
runMode='normal';round=0;session=missions.filter(m=>!m.interactive).slice(0,3);results=[];
for(round=0;round<3;round++){play();if(task.memory)advance(configs.normal.exposure*1000);advance(7000);finish(task.answer,false)}
summary();assert.ok(app.innerHTML.includes('94'));assert.ok(app.innerHTML.includes('21.0초'));
round=0;session=missions.filter(m=>!m.interactive).slice(0,3);play();advance(2000);finish('0',false);advance(33000);assert.equal(phase,'feedback');assert.equal(results.at(-1).timedOut,true);assert.equal(results.at(-1).score,0);
round=0;session=[missions.find(m=>m.id==='digits')];results=[];play();advance(2000);finish('0',false);document.hidden=true;listeners.visibilitychange();assert.equal(phase,'interrupted');document.hidden=false;intro();play();advance(5000);finish(task.answer,false);assert.equal(results[0].attempts,2);assert.equal(results[0].seconds,7);assert.equal(results[0].points,50);

function prepareInteractive(m,difficulty){runMode=difficulty;round=0;session=[m];results=[];resumeSnapshot=null;intro();play();if(phase==='memorize')advance(m.id==='pads'?(task.sequence.length+.5)*1000:configs[runMode].exposure*1000);assert.equal(phase,'play')}
function expectedChoice(){return task.kind==='ink'?task.trials[task.progress].ink:task.kind==='pads'?task.sequence[task.progress]:task.kind==='target'?task.positions[task.progress]:task.kind==='change'?task.changed:task.end}
for(const difficulty of Object.keys(configs)){
 for(const m of missions.filter(m=>m.interactive)){
  for(let j=0;j<20;j++){
   runMode=difficulty;const t=makeTask(m,configs[difficulty]);
   if(m.id==='ink')assert.ok(t.trials.every(x=>x.ink!==x.word));
   if(m.id==='change')assert.equal(t.original.filter((x,i)=>x!==t.modified[i]).length,1);
   if(m.id==='pads')assert.ok(t.sequence.every((x,i)=>i===0||x!==t.sequence[i-1]));
   if(m.id==='target')assert.equal(new Set(t.positions).size,6);
   if(m.id==='route'){let position=t.start;for(const arrow of t.route){const row=Math.floor(position/t.side),col=position%t.side;if(arrow==='↑'){assert.ok(row>0);position-=t.side}if(arrow==='↓'){assert.ok(row<t.side-1);position+=t.side}if(arrow==='←'){assert.ok(col>0);position--}if(arrow==='→'){assert.ok(col<t.side-1);position++}}assert.equal(position,t.end)}
  }
  prepareInteractive(m,difficulty);const originalTask=task,required=task.required,correctChoice=expectedChoice();
  advance(1000);touchChoice((correctChoice+1)%(task.side?task.side*task.side:4));
  assert.equal(phase,'play');assert.equal(task,originalTask);assert.equal(task.progress,0);assert.equal(currentAttempts,1);assert.equal(results.length,0);
  for(let i=0;i<required;i++){advance(500);touchChoice(expectedChoice())}
  assert.equal(phase,'feedback');assert.equal(results[0].attempts,required+1);assert.ok(Math.abs(results[0].points-100*required/(required+1))<1e-8);assert.equal(results[0].seconds,1+required*.5);
  prepareInteractive(m,difficulty);advance(1000);touchChoice(expectedChoice());
  if(phase==='play'){
   const previousTask=task;document.hidden=true;listeners.visibilitychange();assert.equal(phase,'interrupted');document.hidden=false;intro();play();assert.equal(task,previousTask);if(phase==='memorize')advance((task.sequence.length+.5)*1000);assert.equal(task.progress,1);assert.equal(currentAttempts,1);while(phase==='play'){advance(500);touchChoice(expectedChoice())}assert.equal(results[0].points,100);
  }
  prepareInteractive(m,difficulty);advance(configs[difficulty].limit*1000);assert.equal(phase,'feedback');assert.equal(results[0].score,0);assert.equal(results[0].timedOut,true);
 }
}
localStorage.getItem=()=>{throw Error('blocked')};localStorage.setItem=()=>{throw Error('blocked')};
for(let i=0;i<10;i++){const before=lastSession.slice(),next=selectMissions().map(m=>m.id);assert.ok(next.every(id=>!before.includes(id)))}
console.log('PASS: 19 missions x 3 difficulties; 5 interactive games; touch retries/progress/timeout/resume; shuffle-bag coverage; answer generation; wrong-answer retries preserve problem and timer; attempt penalty; score; timeout; storage fallback');
`,ctx);
