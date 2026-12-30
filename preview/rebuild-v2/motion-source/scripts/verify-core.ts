import assert from 'node:assert/strict';
import { createBattleState, BattleSimulation, resetRound } from '../src/engine/gameLoop';
import { InputManager } from '../src/engine/input';
import { applyHit, trySubstitution } from '../src/engine/combat';
import { controlNarutoCore, coreDash, coreThrowOrigin, coreReleaseAt, CORE_BODY_SCALE } from '../src/characters/narutoCore';
import { startNormal, CORE_NORMALS, normalMove } from '../src/characters/normalMoves';
import { palmPoseAt } from '../src/characters/palmTiming';
import { renderNarutoCore } from '../src/render/corePreview';
import type { NormalRoute } from '../src/engine/types';
(globalThis as any).window={addEventListener(){},removeEventListener(){}};
const make=()=>{
 const s=createBattleState({mode:'practice',playerChar:'naruto',enemyChar:'sasuke',playerScroll:'bati',enemyScroll:'bati',difficulty:'genin',corePreview:true});
 s.p1.x=400;s.p2.x=490;s.p1.orbs=s.p2.orbs=4;return s;
};
function setup(){const s=make(),sim=new BattleSimulation(),input=new InputManager();return {s,sim,input};}
function run(a:ReturnType<typeof setup>,seconds:number,rate=60){for(let i=0;i<Math.ceil(seconds*rate);i++)a.sim.step(a.s,a.input,1/rate);}
const incoming=(s:ReturnType<typeof make>,fromFront=true,grab=false)=>applyHit(s,{ownerId:'p2',moveId:'test_attack',x:s.p1.x+(fromFront?20:-20),y:s.p1.y,z:35,rx:35,ry:25,rz:60,damage:40,hitstun:.4,knockX:0,knockZ:0,protectionAdd:0,isGrab:grab,breakArmor:grab});
// A palm must not slide during chambering, or keep driving after returning to guard.
{
 const a=setup(),f=a.s.p1;a.s.p2.x=700;
 f.core!.route=f.core!.queuedRoute='middle';f.comboStep=3;f.comboWindow=1;f.currentMoveId=CORE_NORMALS.middle[2].id;startNormal(a.s,f);
 run(a,.1);assert.equal(f.x,400,'windup has a planted root');
 run(a,.12);assert(f.x>440,'rear-leg drive advances before contact');
 run(a,.09);const stopped=f.x;run(a,.15);assert.equal(f.x,stopped,'root brakes before recovery');
 assert.deepEqual(palmPoseAt(.4),{name:'dash_palm',index:2},'contact pose remains after the root stops');
 assert.deepEqual(palmPoseAt(.52),{name:'dash_palm',index:3});
}
// Nine initial orbs remain a single pool through live guard/charge states.
{
 const a=setup();assert.equal(a.s.p1.truthOrbs,9);a.input.beginPress('skill1');run(a,.35);
 assert.equal(a.s.p1.truthOrbs,9);assert.equal(a.s.p1.core!.mode,'guard');
 incoming(a.s);assert.equal(a.s.p1.core!.mode,'recoil');run(a,.12);assert(['dash','grapple'].includes(a.s.p1.core!.mode));assert.equal(a.s.p1.invincibleTimer,0);
}
// A charged release uses the raised hand, and owns a distinct expanding bitmap burst.
{
 const a=setup();a.s.p2.x=1100;a.input.triggerAction('skill2',true);
 run(a,.2);assert.equal(a.s.projectiles.length,0);run(a,.04);assert.equal(a.s.projectiles.length,1);
 const p=a.s.projectiles[0],origin=coreThrowOrigin(a.s.p1);
 assert(Math.abs(p.z-origin.z)<.01);assert(p.x>=origin.x&&p.x-origin.x<35);assert.equal(p.visualWidth,132*CORE_BODY_SCALE);
 a.s.p2.x=p.x+30;run(a,.05);assert(a.s.particles.some(p=>p.kind==='core_bijuu_burst'),'projectile retains its own energy explosion');
}

// Actual input route selection, own lengths and no contact before the event.
for(const [y,route,count] of [[-1,'upper',3],[0,'middle',4],[1,'lower',3]] as const){
 const a=setup();a.input.setJoystick(0,y);a.input.triggerAction('attack');run(a,1/60);
 assert.equal(a.s.p1.core!.route,route);assert.equal(CORE_NORMALS[route].length,count);
 assert.equal(a.s.p2.hp,1000);run(a,.3);assert(a.s.p2.hp<1000);
}
// Hit-confirmed cross-route queue; whiff cannot chain just because attack is held.
// Real airborne root and contact, downward finisher and return to floor.
{
 const a=setup();a.input.setJoystick(0,-1);a.input.beginPress('attack');let highest=0,airContact=false,downward=false;
 for(let i=0;i<75;i++){
  const hp=a.s.p2.hp;a.sim.step(a.s,a.input,1/60);highest=Math.max(highest,a.s.p1.z);
  if(a.s.p2.hp<hp&&a.s.p1.comboStep===2)airContact=a.s.p1.z>40&&a.s.p2.z>30;
  if(a.s.p1.comboStep===3&&a.s.p2.vz< -100)downward=true;
 }
 assert(highest>90,`Naruto really jumps: ${highest}`);assert(airContact,'second strike is genuinely airborne for both fighters');assert(downward,'finisher sends target down, not back up');
 a.input.endPress('attack');run(a,.8);assert.equal(a.s.p1.z,0);assert.equal(a.s.p1.vz,0);
}
// Lower route really hits a grounded victim, while middle route cannot. Protection caps repeated sweeps.
{
 const low=setup();low.s.p2.state='knockdown';low.s.p2.stateDuration=2;low.input.setJoystick(0,1);low.input.triggerAction('attack');run(low,.25);assert(low.s.p2.hp<1000,'low thrust sweeps grounded target');assert(low.s.p2.protection>=18);
 const mid=setup();mid.s.p2.state='knockdown';mid.s.p2.stateDuration=2;mid.input.triggerAction('attack');run(mid,.25);assert.equal(mid.s.p2.hp,1000);
 const red=setup();red.s.p2.state='knockdown';red.s.p2.stateDuration=2;red.s.p2.protection=95;red.s.p2.protectionDecayTimer=2;red.input.setJoystick(0,1);red.input.triggerAction('attack');run(red,.25);assert(red.s.p2.invincibleTimer>0,'sweep still triggers red protection');
}
// Magnetic palm advances in world space during the authored lunge, no teleport-to-target.
{
 const a=setup();a.s.p1.core!.beast=1;a.s.p2.x=640;a.input.triggerAction('skill2');run(a,.29);assert(a.s.p1.x>490,'forward palm actually dashes');assert(a.s.p1.x<620,'bounded lunge, not teleport');
}
for(const [y,hits] of [[0,4],[-1,3],[1,3]]){
 const a=setup();a.input.setJoystick(0,y);a.input.beginPress('attack');
 // Depth direction selects the attack; while active it must not walk off the target's lane.
 run(a,y===0?1.55:1.65);assert(a.s.p1.hitCount>=hits,`complete ${y} route: ${a.s.p1.hitCount} hits`);
}
{
 const a=setup();a.input.triggerAction('attack');run(a,.22);a.input.setJoystick(0,-1);a.input.triggerAction('attack');run(a,.18);
 assert.equal(a.s.p1.core!.route,'upper');assert.equal(a.s.p1.comboStep,1);
 const b=setup();b.s.p2.y+=100;b.input.beginPress('attack');run(b,1.2);assert.equal(b.s.p2.hp,1000);assert(b.s.p1.core!.route==='middle');
}
// Switch every form; remaining cooldown survives all switches and all forms use the same slot.
{
 const a=setup();a.s.p1.skill2Cd=6;
 for(const beast of [1,2,3,0]){a.input.triggerAction('subskill');run(a,1/60);assert.equal(a.s.p1.core!.beast,beast);run(a,.45);}
 assert(a.s.p1.skill2Cd>3.9&&a.s.p1.skill2Cd<4.2);
 a.input.triggerAction('skill2');run(a,.2);assert.equal(a.s.projectiles.length,0);
}
// Tap grapple needs contact; miss doesn't teleport, grab or damage, costs remain.
{
 const a=setup();a.input.triggerAction('skill1');run(a,.18);assert.equal(a.s.p2.grabbedBy,'p1');assert.equal(a.s.p1.superArmorTimer,0);assert(!trySubstitution(a.s,a.s.p2));
 run(a,.8);assert.equal(a.s.p2.grabbedBy,null);assert(a.s.p2.hp<1000);
 const b=setup();b.s.p2.y+=105;b.input.triggerAction('skill1');run(b,.9);assert.equal(b.s.p2.hp,1000);assert.equal(b.s.p2.grabbedBy,null);assert(b.s.p1.skill1Cd>8);
}
// Front guard blocks, rewards armored grab; back and grab break the defense without fake invulnerability.
{
 const a=setup();a.input.beginPress('skill1');run(a,.35);assert.equal(a.s.p1.core!.mode,'guard');
 const hp=a.s.p1.hp;assert(!incoming(a.s));assert.equal(a.s.p1.hp,hp);assert.equal(a.s.p1.core!.mode,'recoil');assert(a.s.p1.superArmorTimer>0);assert.equal(a.s.p1.invincibleTimer,0);
 run(a,1.3);assert(a.s.p2.hp<900);assert.equal(a.s.p2.grabbedBy,null);
 for(const [front,grab] of [[false,false],[true,true]]){
  const b=setup();b.input.beginPress('skill1');run(b,.35);assert(incoming(b.s,front,grab));assert(b.s.p1.hp<1000);assert.equal(b.s.p1.state,'hitstun');
 }
}
// Guard miss -> J is one unarmored full combo, no leftover K release can recast it.
{
 const a=setup();a.input.beginPress('skill1');run(a,.35);a.input.beginPress('attack');run(a,.02);
 assert(a.s.p1.currentMoveId.includes('full_manual'));assert.equal(a.s.p1.superArmorTimer,0);
 a.input.endPress('skill1');run(a,1.4);const hp=a.s.p2.hp;run(a,.35);assert.equal(a.s.p2.hp,hp);assert.equal(a.s.p2.grabbedBy,null);
}
// An interrupted owner immediately releases its victim.
{
 const a=setup();coreDash(a.s,a.s.p1,false,true);run(a,.17);assert.equal(a.s.p2.grabbedBy,'p1');
 a.s.p1.state='hitstun';a.s.p1.stateDuration=.4;a.s.p1.stateTimer=0;run(a,.02);assert.equal(a.s.p2.grabbedBy,null);
}
// Real held input: grow/move, one release, larger and stronger projectile; no shot on blur/reset.
for(const charged of [false,true]){
 const a=setup();a.s.p2.x=1100;
 if(charged){a.input.beginPress('skill2');run(a,.55);assert.equal(a.s.p1.core!.mode,'charge');a.input.setJoystick(-1,0);const x=a.s.p1.x;run(a,.2);assert(a.s.p1.x<x);a.input.endPress('skill2');}
 else a.input.triggerAction('skill2');
 run(a,.47);assert.equal(a.s.projectiles.length,1);const p=a.s.projectiles[0];assert.equal(p.damage,charged?155:104);assert.equal(p.radiusX,charged?57:33);
 const n=a.s.projectiles.length;run(a,.04);assert.equal(a.s.projectiles.length,n);
}
{
 const a=setup();a.input.beginPress('skill2');run(a,.5);a.input.reset();run(a,.6);assert.equal(a.s.projectiles.length,0);assert.equal(a.s.p1.state,'idle');
}
// Magnetic auto-release at limit, never a projectile or seal; lava size-only; boil confirms subsequent hits.
{
 const a=setup();a.s.p1.core!.beast=1;a.input.beginPress('skill2');run(a,2.85);assert.equal(a.s.p1.core!.mode,'beast');assert(a.s.p2.hp<1000);assert.equal(a.s.p2.subSealTimer,0);assert.equal(a.s.projectiles.length,0);
 a.input.endPress('skill2');run(a,.6);assert.equal(a.s.p2.grabbedBy,null);
 for(const charged of [false,true]){const b=setup();b.s.p1.core!.beast=2;b.s.p2.x=1100;b.input.triggerAction('skill2',charged);run(b,.47);assert.equal(b.s.projectiles[0].damage,110);assert.equal(b.s.projectiles[0].radiusX,charged?57:33);}
 const b=setup();b.s.p1.core!.beast=3;b.input.triggerAction('skill2',true);run(b,1.3);assert(b.s.p1.hitCount>=3);
 const c=setup();c.s.p1.core!.beast=3;c.s.p2.y+=100;c.input.triggerAction('skill2',true);run(c,1.3);assert.equal(c.s.p2.hp,1000);assert.equal(c.s.p1.state,'idle');
}
// Fixed-step equivalence for the new mechanic itself, not only the legacy game.
const outcomes=[30,60,120].map(rate=>{const a=setup();a.input.triggerAction('skill1');run(a,1.5,rate);return [a.s.p1.x,a.s.p2.hp,a.s.p1.skill1Cd,a.s.p2.state];});
assert.deepEqual(outcomes[0],outcomes[1]);assert.deepEqual(outcomes[1],outcomes[2]);
// Procedural pose geometry stays finite and balanced, with different contact poses per route.
{
 let depth=0,calls=0;
 const ctx=new Proxy({}, {get:(_,name:string)=>(...args:any[])=>{for(const n of args)if(typeof n==='number')assert(Number.isFinite(n),name);if(name==='save')depth++;if(name==='restore')assert(--depth>=0);calls++;},set:()=>true}) as CanvasRenderingContext2D;
 const a=setup();
 for(const route of ['upper','middle','lower'] as NormalRoute[])for(let i=0;i<CORE_NORMALS[route].length;i++){
  a.s.p1.core!.route=a.s.p1.core!.queuedRoute=route;a.s.p1.comboStep=i;a.s.p1.comboWindow=1;a.s.p1.currentMoveId=i?CORE_NORMALS[route][i-1].id:'';startNormal(a.s,a.s.p1);
  for(const time of [0,.12,.25,.4,.6])for(const face of [-1,1] as const){a.s.p1.stateTimer=time;a.s.p1.facing=face;assert(renderNarutoCore(ctx,a.s.p1,0));assert.equal(depth,0);}
 }
 assert(calls>1000);
 resetRound(a.s);assert.equal(a.s.p1.core!.beast,0);assert.equal(a.s.p1.core!.mode,'none');assert.equal(a.s.p2.grabbedBy,null);
}
console.log('PASS Naruto core: three routes, hit-confirmed switching, shared cooldown, tap/armored/manual grabs, front/back/grab defense, interruption, held movement/release, reset cancellation, magnetic timeout, lava size-only, boil confirms, 30/60/120Hz, finite animation geometry.');
