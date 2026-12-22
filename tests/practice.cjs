const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('assert');
const repo=process.env.HAMMER_REPO||path.join(__dirname,'..');
const noop=()=>{},drawing=new Proxy({},{get:(o,k)=>o[k]||noop,set:(o,k,v)=>(o[k]=v,true)}),els=new Map(),callbacks={};let now=0;
function element(){return {value:'normal',checked:false,textContent:'',innerHTML:'',hidden:false,classList:{add:noop,remove:noop},getContext:()=>drawing,addEventListener:noop,style:{},setPointerCapture:noop}}
const c={document:{getElementById(k){if(!els.has(k))els.set(k,element());return els.get(k)},addEventListener:noop},window:{},performance:{now:()=>now},requestAnimationFrame:()=>1,cancelAnimationFrame:noop,addEventListener:(k,f)=>{callbacks[k]=f},Math,console};vm.createContext(c);const run=s=>vm.runInContext(s,c);
run(fs.readFileSync(path.join(repo,'index.html'),'utf8').match(/<script>([\s\S]*?)<\/script>/)[1]);run(fs.readFileSync(path.join(repo,'practice.js'),'utf8'));run('draw=()=>{}');
function at(t){now=(run('base')+t)*1000;run('setClock()')}
function setup(mode='rhythm',limit=6,adaptive=false){els.get('practiceMode').value=mode;els.get('sessionLength').value=String(limit);els.get('adaptive').checked=adaptive;run('start(false)')}
// Basic mode still supports exact timing and strict rejection of repeated clicks.
setup();assert.equal(run('groups.length'),6);at(run('groups[0].times[0]'));run('strike()');at(run('groups[0].times[0]+.04'));run('strike()');assert.equal(run('failedNails'),1);assert.equal(run('score'),0);
// No-go notes require an actual wait; pressing the X fails that nail.
setup('stop');const stop=run('events.find(e=>e.noGo)');for(const e of run('events.filter(e=>e.group.id===0&&e.index<groups[0].stopIndex)')){at(e.time);run('strike()')}at(stop.time);run('strike()');assert.equal(run('practice.stopErrors'),1);assert.equal(run('failedNails'),1);assert.equal(run('score'),0);
setup('stop');for(const e of run('events.filter(e=>e.group.id===0)')){if(e.noGo){at(e.time+.3);run('processMisses()')}else{at(e.time);run('strike()')}}assert.equal(run('practice.correctStops'),1);assert.equal(run('completed'),1);assert.equal(run('groups[0].depth'),1);
// Memory mode retains only the initial response cue, hiding subsequent rhythmic guidance.
setup('memory');assert.equal(run("rhythmCues.filter(c=>c.group.id===0&&c.phase==='play').length"),1);assert(run("rhythmCues.filter(c=>c.group.id===0&&c.phase==='listen').length")>=3);
// Three successes offer a break and increase future tempo; resuming loses no completed score.
setup('rhythm',6,true);for(let i=0;i<3;i++){for(const e of run(`events.filter(e=>e.group.id===${i})`)){at(e.time);run('strike()')}}assert.equal(run('completed'),3);assert.equal(run('paused'),true);assert.equal(run('practice.resting'),true);assert.equal(run('practice.tempo'),120);const earned=run('score');run('resume()');assert.equal(run('score'),earned);assert.equal(run('completed'),3);assert.equal(run('paused'),false);
// Two failures in a block reduce the future speed, and pausing after a correct wait rolls it back.
setup('rhythm',6,true);for(let i=0;i<3;i++){at(run(`groups[${i}].times[0]+.35`));run('processMisses()')}assert.equal(run('practice.tempo'),107);assert.equal(run('failedNails'),3);
setup('stop');const e0=run('events.find(e=>e.noGo)');for(const e of run('events.filter(e=>e.group.id===0&&e.index<groups[0].stopIndex)')){at(e.time);run('strike()')}at(e0.time+.2);run('processMisses()');assert.equal(run('practice.correctStops'),1);run('pause();resume()');assert.equal(run('practice.correctStops'),0);assert.equal(run('score'),0);assert.equal(run('groups[0].hits'),0);
setup('mixed',6,false);assert.equal(run("groups.slice(0,3).map(n=>n.practiceType).join(',')"),'rhythm,stop,memory');run('finish()');assert.equal(run('screen'),'result');assert(els.get('practiceStats').innerHTML.includes('시도한 못'));
setup('mixed',12,true);let guard=0;while(run('practice.history.length<groups.length')&&guard++<200){if(run('paused'))run('resume()');const e=run("events.find(e=>e.group===activeNail()&&e.state==='pending')");assert(e);if(e.noGo){at(e.time+run('eventWindow(events.find(e=>e.group===activeNail()&&e.state==="pending"))')+.001);run('processMisses()')}else{at(e.time);run('strike()')}}assert.equal(run('completed'),12);assert.equal(run('failedNails'),0);assert(run('practice.correctStops')>0);run('original.draw(g,1000,490,position,false)');
console.log('PASS: stop rules, memory guidance removal, adaptive speed, short goals, three-nail rest, partial-score rollback, mixed rules, results.');
