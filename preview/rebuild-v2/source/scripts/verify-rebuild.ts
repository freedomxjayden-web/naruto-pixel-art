import assert from 'node:assert/strict';
(globalThis as any).window={addEventListener(){},removeEventListener(){}};
import {createBattleState,BattleSimulation} from '../src/engine/gameLoop';
import {InputManager} from '../src/engine/input';
import {startNormal,updateNormal,NORMAL_MOVES,normalCanCancel,normalFrame} from '../src/characters/normalMoves';
import {trySubstitution} from '../src/engine/combat';
const make=(c:'naruto'|'sasuke'='naruto')=>createBattleState({mode:'practice',playerChar:c,enemyChar:c==='naruto'?'sasuke':'naruto',playerScroll:'bati',enemyScroll:'bati',difficulty:'chunin'});
for(const char of ['naruto','sasuke'] as const) {
 const s=make(char);s.p1.x=400;s.p2.x=490;startNormal(s,s.p1);const m=NORMAL_MOVES[char][0];
 s.p1.stateTimer=m.hits[0].at-.001;updateNormal(s,s.p1);assert.equal(s.p2.hp,1000);assert.equal(normalCanCancel(s.p1),false);
 s.p1.stateTimer=m.hits[0].at;updateNormal(s,s.p1);const hp=s.p2.hp;assert(hp<1000);assert.equal(normalFrame(s.p1),4);
 updateNormal(s,s.p1);assert.equal(s.p2.hp,hp,'contact only once');s.p1.stateTimer=m.cancel.from;assert(normalCanCancel(s.p1));
 const miss=make(char);miss.p2.x=1100;startNormal(miss,miss.p1);miss.p1.stateTimer=.3;updateNormal(miss,miss.p1);assert(!normalCanCancel(miss.p1));
}
const sub=make();sub.p1.state='hitstun';sub.p1.orbs=0;assert(!trySubstitution(sub,sub.p1));sub.p1.orbs=2;sub.p1.grabbedUntil=1;assert(!trySubstitution(sub,sub.p1));sub.p1.grabbedUntil=0;assert(trySubstitution(sub,sub.p1));assert.equal(sub.p1.orbs,1);assert.equal(sub.p1.subCd,15);assert.equal(sub.p1.invincibleTimer,1.05);
for(const char of ['naruto','sasuke'] as const) {
 const s=make(char),sim=new BattleSimulation(),input=new InputManager();s.p1.x=400;s.p2.x=490;input.beginPress('attack');
 let active=false,first=0,last=0,maxChain=0,maxDamage=0,ends:any[]=[];
 for(let j=0;j<60*30;j++) {
  sim.step(s,input,1/60);
  if(s.p1.hitCount>0){if(!active){first=j/60;active=true;}last=j/60;maxChain=Math.max(maxChain,s.p1.hitCount);maxDamage=Math.max(maxDamage,s.p1.comboDamage);}
  else if(active){ends.push({duration:Math.round((last-first)*100)/100,hits:maxChain,damage:maxDamage});active=false;}
 }
 console.log(char,JSON.stringify({ends,maxChain,maxDamage,hp:s.p2.hp,protection:s.p2.protection,last:s.p1.lastComboDuration,lastDamage:s.p1.lastComboDamage}));
 input.destroy();
}
const fixed=[30,60,120].map(hz=>{const s=make(),sim=new BattleSimulation(),input=new InputManager();s.p1.x=400;s.p2.x=490;input.beginPress('attack');for(let j=0;j<hz*5;j++)sim.step(s,input,1/hz);return {x:s.p1.x,hp:s.p2.hp,count:s.p1.hitCount,time:s.timeElapsed};});assert.deepEqual(fixed[0],fixed[1]);assert.deepEqual(fixed[1],fixed[2]);
console.log('PASS contact-frame sync, no duplicate damage, confirmed-hit cancel, substitution resources/grab, fixed-step equivalence');

// A single uninterrupted chain must meet the agreed time/damage target.
const chains:any[]=[];
for(const char of ['naruto','sasuke'] as const) {
 const s=make(char),sim=new BattleSimulation(),input=new InputManager();s.p1.x=400;s.p2.x=490;input.beginPress('attack');
 let result:any=null;
 for(let j=0;j<60*22;j++){
  sim.step(s,input,1/60);
  if(s.p1.lastComboHits>0){result={character:char,duration:s.p1.lastComboDuration,hits:s.p1.lastComboHits,damage:s.p1.lastComboDamage};break;}
 }
 assert(result,'chain must end through protection/recovery');assert(result.duration>=10&&result.duration<=20);assert(result.damage>=300&&result.damage<=500);chains.push(result);
 input.destroy();
}
// Exact DOM event timestamps, independent of render-frame quantization.
for(const delta of [.119,.120,.121]) {
 const i=new InputManager();i.beginPress('skill1',100);i.beginPress('skill2',100+delta);
 const a=i.consumeAction('skill1');assert.equal(a?.variant==='combo',delta<=.12);
 i.reset();i.destroy();
}
for(const delta of [.299,.300,.301]) {
 const i=new InputManager();i.beginPress('skill1',100);i.endPress('skill1',100+delta);
 assert.equal(i.consumeAction('skill1')?.held,delta>=.3);i.destroy();
}
const gesture=new InputManager();gesture.beginPress('skill1');gesture.finishGesture('skill1','attack');assert.equal(gesture.consumeAction('skill1')?.variant,'slide');assert.equal(gesture.consumeAction('attack'),null);
gesture.beginPress('skill2');gesture.finishGesture('skill2','skill1');assert.equal(gesture.consumeAction('skill1')?.variant,'combo');assert.equal(gesture.consumeAction('skill2'),null);
gesture.beginPress('skill1');gesture.finishGesture('skill1',null);assert.equal(gesture.consumeAction('skill1'),null);gesture.destroy();
const inspect=make(),inspectSim=new BattleSimulation(),inspectInput=new InputManager();inspect.practice.inspectionPaused=true;inspectSim.step(inspect,inspectInput,.1);assert.equal(inspect.timeElapsed,0);inspect.practice.stepFrames=1;inspectSim.step(inspect,inspectInput,.1);assert.equal(inspect.timeElapsed,1/60);inspectSim.step(inspect,inspectInput,.1);assert.equal(inspect.timeElapsed,1/60);
const axis=make();axis.p1.x=400;axis.p2.x=470;axis.p2.y=axis.p1.y+100;startNormal(axis,axis.p1);axis.p1.stateTimer=.2;updateNormal(axis,axis.p1);assert.equal(axis.p2.hp,1000);
const ko=make();ko.config.mode='vs_ai';ko.phase='fight';ko.p1.x=400;ko.p2.x=490;ko.p2.hp=1;startNormal(ko,ko.p1);ko.p1.stateTimer=.12;updateNormal(ko,ko.p1);assert.equal(ko.p2.state,'dead');const koSim=new BattleSimulation(),koInput=new InputManager();for(let j=0;j<20;j++)koSim.step(ko,koInput,1/60);assert.equal(ko.phase,'round_over');assert.equal(ko.p1Wins,1);for(let j=0;j<125;j++)koSim.step(ko,koInput,1/60);assert.equal(ko.phase,'intro');assert.equal(ko.roundNumber,2);assert.equal(ko.p2.hp,1000);
console.log('PASS real timestamp 119/120/121ms and 299/300/301ms, gesture dispatch, inspector frame step, axis miss, KO and round restart');
console.log('REBUILD_RESULT '+JSON.stringify({status:'passed',fixedRates:[30,60,120],chains,limits:'Simulation tests only; not visual/physical-device acceptance.'}));
