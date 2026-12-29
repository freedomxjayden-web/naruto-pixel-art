import assert from 'node:assert/strict';
(globalThis as any).window={addEventListener(){},removeEventListener(){}};
import {createBattleState,BattleSimulation,resetRound} from '../src/engine/gameLoop';
import {InputManager} from '../src/engine/input';
import {castBranch,updateBranch,BRANCH_DEFINITIONS,branchFrame} from '../src/characters/branchCombat';
import {trySubstitution,applyHit} from '../src/engine/combat';
import {updateGrabs} from '../src/engine/grab';
import {getCharacterSprites, type CharacterSpriteSet} from '../src/render/spriteSheet';
import {pickSpriteFrame} from '../src/render/pixelArt';
import {startNormal,NORMAL_MOVES} from '../src/characters/normalMoves';
import type {CharacterId} from '../src/engine/types';
const make=(c:CharacterId='naruto')=>{const s=createBattleState({mode:'practice',playerChar:c,enemyChar:c==='naruto'?'sasuke':'naruto',playerScroll:'bati',enemyScroll:'bati',difficulty:'chunin'});s.p1.x=400;s.p2.x=490;s.p1.orbs=s.p2.orbs=4;return s;};
function tickTo(s:ReturnType<typeof make>,sim:BattleSimulation,input:InputManager,t:number){for(let guard=0;s.p1.stateTimer<t&&guard<2000;guard++)sim.step(s,input,1/60);assert(s.p1.stateTimer>=t,`advance to ${t}`);}
// Direct event schedules: no projectile before release; exact contact pose.
for(const char of ['naruto','sasuke'] as const) for(let i=0;i<8;i++){
 const s=make(char),d=BRANCH_DEFINITIONS[char][i];
 assert(castBranch(s,s.p1,i===7?3:i>=3&&i<6?2:1,i===6?'combo':i%3===1?'hold':i%3===2?'slide':'tap'));
 assert(!castBranch(s,s.p1,1,'tap'),'no recast during an active move');
 s.p1.stateTimer=d.contact-1e-5;assert.equal(branchFrame(s.p1),3);
 s.p1.stateTimer=d.contact;assert.equal(branchFrame(s.p1),4);
 if(d.release){
  s.p1.stateTimer=d.release.at-.001;updateBranch(s,s.p1);assert.equal(s.projectiles.length,0);
  s.p1.stateTimer=d.release.at;updateBranch(s,s.p1);const count=s.projectiles.length;assert(count>=1);updateBranch(s,s.p1);assert.equal(s.projectiles.length,count);
 }
}
// Naruto: full confirmed grapple, no sub at any point until finisher release.
{
 const s=make(),sim=new BattleSimulation(),input=new InputManager();assert(castBranch(s,s.p1,1,'combo'));
 tickTo(s,sim,input,.32);assert.equal(s.p2.grabbedBy,'p1');assert(s.p2.grabbedUntil>s.timeElapsed);assert(!trySubstitution(s,s.p2));
 const start=s.p2.hp;tickTo(s,sim,input,1.1);assert(s.p2.hp<start);assert(!trySubstitution(s,s.p2));
 tickTo(s,sim,input,1.5);assert.equal(s.p2.grabbedBy,null);assert(s.p2.hp<900);assert.equal(s.p1.orbs,2);assert(s.p1.skill1Cd>15&&s.p1.skill2Cd>15);
}
// Sasuke: opening grab blocks sub; the following window permits a real escape.
{
 const s=make('sasuke'),sim=new BattleSimulation(),input=new InputManager();castBranch(s,s.p1,1,'combo');tickTo(s,sim,input,.33);
 assert.equal(s.p2.grabbedBy,'p1');assert(!trySubstitution(s,s.p2));tickTo(s,sim,input,.55);assert.equal(s.p2.grabbedBy,null);
 assert(trySubstitution(s,s.p2));const hp=s.p2.hp;tickTo(s,sim,input,1.6);assert.equal(s.p2.hp,hp,'escaped target takes no hidden follow-up');assert(s.p1.moveSubFlags.escaped);
}
// Whiff never grabs or opens a cut-in, costs stay consumed.
{
 const s=make();s.p2.y+=110;castBranch(s,s.p1,1,'combo');const sim=new BattleSimulation(),input=new InputManager();tickTo(s,sim,input,1.5);
 assert.equal(s.p2.hp,1000);assert.equal(s.p2.grabbedBy,null);assert.equal(s.cutin,null);assert.equal(s.p1.orbs,2);assert(s.p1.skill1Cd>0);
}
// Interruption frees target immediately; a later move cannot inherit the grapple.
{
 const s=make();castBranch(s,s.p1,1,'combo');s.p1.stateTimer=.28;s.timeElapsed=.28;updateBranch(s,s.p1);updateGrabs(s);assert.equal(s.p2.grabbedBy,'p1');
 s.p1.state='hitstun';updateGrabs(s);assert.equal(s.p2.grabbedBy,null);assert.equal(s.p2.grabbedUntil,0);
}
// Release at wall clamps inside arena, doesn't leave target offscreen.
{
 const s=make();s.p1.x=1100;s.p2.x=1120;castBranch(s,s.p1,1,'combo');s.p1.stateTimer=.28;s.timeElapsed=.28;updateBranch(s,s.p1);updateGrabs(s);assert(s.p2.x<=s.arenaWidth-148);
 s.p1.state='dead';updateGrabs(s);assert.equal(s.p2.grabbedBy,null);
}
// Magnetic branch is melee, costs one; normal multihit grants at most one orb.
{
 const s=make();s.p1.orbs=2;castBranch(s,s.p1,2,'hold');assert.equal(s.p1.orbs,1);s.p1.stateTimer=.36;updateBranch(s,s.p1);assert.equal(s.projectiles.length,0);assert.equal(s.p2.subSealTimer,1);
 const n=make();n.p1.orbs=0;castBranch(n,n.p1,1,'tap');n.p1.stateTimer=.2;updateBranch(n,n.p1);n.p1.stateTimer=.33;updateBranch(n,n.p1);assert.equal(n.p1.orbs,1);
}
// Short-range release doesn't teleport to live target; only swaps with authored kunai.
{
 const s=make('sasuke');s.p2.x=1080;castBranch(s,s.p1,2,'slide');s.p1.stateTimer=.26;updateBranch(s,s.p1);assert.equal(s.p1.x,570);assert.equal(s.p1.kunaiMarker?.x,400);
}
// Round restart purges all transient freezes, hitboxes and camera effects.
{
 const s=make();s.hitstopTimer=.5;s.ultimateFreezeTimer=1;s.slowMoTimer=2;s.flashAlpha=1;s.trauma=1;resetRound(s);
 assert.equal(s.hitstopTimer+s.ultimateFreezeTimer+s.slowMoTimer+s.flashAlpha+s.trauma,0);assert.equal(s.p1.grabbedBy,null);
}
// Regression: render every normal's actual contact using its own reference clip.
{
 const frame=(id:string)=>({canvas:{id} as any,w:192,h:160,anchorX:80,anchorY:148,bodyHeight:104});
 const set:any={};for(const name of ['idle','move','a1','a2','a3','a4','a5','skill1','skill2','subskill','ultimate','hitstun','launched','knockdown','wakeup'])set[name]=Array.from({length:5},(_,i)=>frame(`${name}:${i}`));
 for(const char of ['naruto','sasuke'] as const)for(let step=1;step<=5;step++){
  const s=make(char);s.p1.comboWindow=1;s.p1.comboStep=step-1;startNormal(s,s.p1);s.p1.stateTimer=NORMAL_MOVES[char][step-1].hits[0].at;
  assert.equal((pickSpriteFrame(set,s.p1)!.canvas as any).id,`a${step}:2`);
 }
}
// Base states must use base reference clips, not eight unrelated skill poses.
{
 const frame=(id:string)=>({canvas:{id} as any,w:192,h:160,anchorX:80,anchorY:148,bodyHeight:104});
 const set:any={};for(const name of ['idle','move','a1','a2','a3','a4','a5','skill1','skill2','subskill','ultimate','hitstun','launched','knockdown','wakeup'])set[name]=Array.from({length:5},(_,i)=>frame(`${name}:${i}`));
 const s=make();
 for(const state of ['idle','move','hitstun','launched','knockdown','wakeup','dead'] as const){
  s.p1.state=state;s.p1.stateTimer=0;s.p1.stateDuration=.5;
  const expected=state==='dead'?'knockdown':state;
  assert((pickSpriteFrame(set,s.p1)!.canvas as any).id.startsWith(expected+':'));
 }
}
console.log('PASS 16 branch timelines, contact/release single-dispatch, confirmed full/partial grabs, substitution escape, interruption, whiff cost, wall/KO release, melee magnet, orb cap, kunai location, restart cleanup, per-normal rendered contact.');
