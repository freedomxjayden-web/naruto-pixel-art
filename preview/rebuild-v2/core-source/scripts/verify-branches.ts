import assert from 'node:assert/strict';
(globalThis as any).window={addEventListener(){},removeEventListener(){}};
import {InputManager} from '../src/engine/input';
import {createBattleState,BattleSimulation} from '../src/engine/gameLoop';
import {castBranch,updateBranch} from '../src/characters/branchCombat';
const input=new InputManager();
input.beginPress('skill1');input.tick(.299);input.endPress('skill1');assert.equal(input.consumeAction('skill1')?.variant,'tap');
input.beginPress('skill1');input.tick(.3);assert.equal(input.consumeAction('skill1'),null);input.endPress('skill1');assert.equal(input.consumeAction('skill1')?.variant,'hold');
input.beginPress('skill1');input.tick(.119);input.beginPress('skill2');assert.equal(input.consumeAction('skill1')?.variant,'combo');assert.equal(input.consumeAction('skill2'),null);input.reset();
input.beginPress('skill2');input.finishGesture('skill2','attack');assert.equal(input.consumeAction('skill2')?.variant,'slide');assert.equal(input.consumeAction('attack'),null);
input.beginPress('skill1');input.finishGesture('skill1',null);assert.equal(input.consumeAction('skill1'),null);
let count=0;
for(const char of ['naruto','sasuke'] as const)for(const skill of [1,2,3])for(const branch of (skill===3?['tap']:['tap','hold','slide','combo']) as any[]){
const s=createBattleState({mode:'vs_ai',playerChar:char,enemyChar:char==='naruto'?'sasuke':'naruto',playerScroll:'bati',enemyScroll:'bati',difficulty:'chunin'});s.phase='fight';s.p1.orbs=4;s.p2.x=s.p1.x+95;
assert(castBranch(s,s.p1,skill,branch));const before=s.p1.orbs;assert(!castBranch(s,s.p1,skill,branch));
for(let j=0;j<130;j++){s.p1.stateTimer=j/60;updateBranch(s,s.p1)}
assert(Number.isFinite(s.p2.hp));if(branch==='combo'){assert.equal(before,2);assert.equal(s.p1.skill1Cd,18);assert(s.p2.hp<1000)}count++;
}
const s=createBattleState({mode:'vs_ai',playerChar:'naruto',enemyChar:'sasuke',playerScroll:'bati',enemyScroll:'bati',difficulty:'chunin'});s.phase='fight';s.p2.hp=0;s.p2.state='dead';new BattleSimulation().step(s,input,1/60);assert.equal(s.phase,'round_over');assert.equal(s.p1Wins,1);
console.log(`PASS input boundaries, cancel, no duplicate; ${count} move routes; KO round transition`);
