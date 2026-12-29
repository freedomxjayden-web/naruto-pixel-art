import { audio } from '../engine/audio';
import { applyHit, getOpponent, spawnTagPopup } from '../engine/combat';
import { beginGrab, releaseGrab } from '../engine/grab';
import { normalCanCancel } from './normalMoves';
import type { BattleState, CharacterId, Fighter, Projectile } from '../engine/types';
export type Branch = 'tap' | 'hold' | 'slide' | 'combo';
export const BRANCH_NAMES: Record<CharacterId, string[]> = {
  naruto: ['影分身・螺旋丸','大玉螺旋丸','查克拉手臂','熔遁・螺旋手裏劍','磁遁・螺旋丸','沸遁・怪力無雙','影分身・尾獸螺旋連擊','六道・超大玉螺旋手裏劍'],
  sasuke: ['草薙劍・千鳥','千鳥銳槍','千鳥流','炎遁・加具土命','須佐能乎・炎遁之箭','天手力・追斬','天手力・炎遁千鳥','因陀羅之矢'],
};
export interface BranchHit {
  at:number; damage:number; reach:number; offset:number; depth:number; lift?:number;
  grab?:number; burn?:number; seal?:number; paralyze?:number; final?:boolean; confirmedOnly?:boolean;
}
export interface BranchDefinition {
  duration:number; contact:number; motions:{at:number;speed:number}[]; hits:BranchHit[];
  release?:{at:number;kind:Projectile['kind'];damage:number;ultimate?:boolean};
  swapAt?:number; area?:boolean;
}
const hit=(at:number,damage:number,reach:number,offset=reach*.6,extra:Partial<BranchHit>={}):BranchHit=>({at,damage,reach,offset,depth:33,...extra});
export const BRANCH_DEFINITIONS: Record<CharacterId,BranchDefinition[]>={
 naruto:[
  {duration:.78,contact:.33,motions:[{at:.12,speed:470},{at:.37,speed:0}],hits:[hit(.2,24,73,42),hit(.33,78,88,53,{final:true,confirmedOnly:true})]},
  {duration:.93,contact:.41,motions:[{at:.16,speed:285},{at:.45,speed:0}],hits:[hit(.41,132,112,63,{final:true,lift:260})]},
  {duration:.74,contact:.24,motions:[{at:.36,speed:270},{at:.49,speed:0}],hits:[hit(.24,30,137,92),hit(.47,52,90,48,{final:true,confirmedOnly:true})]},
  {duration:.76,contact:.32,motions:[],hits:[],release:{at:.32,kind:'lava_shuriken',damage:104}},
  {duration:.88,contact:.36,motions:[{at:.14,speed:390},{at:.39,speed:0}],hits:[hit(.36,108,79,47,{seal:1,final:true})]},
  {duration:.66,contact:.25,motions:[{at:.09,speed:680},{at:.3,speed:0}],hits:[hit(.25,98,72,42,{final:true,lift:310})]},
  {duration:1.85,contact:.27,motions:[{at:.1,speed:560},{at:.28,speed:0}],hits:[
   hit(.27,24,92,53,{grab:1.32}),hit(.62,28,98,60,{confirmedOnly:true}),
   hit(.98,32,98,60,{confirmedOnly:true}),hit(1.48,85,115,68,{confirmedOnly:true,final:true,lift:310})]},
  {duration:4.5,contact:1.15,motions:[],hits:[],release:{at:1.15,kind:'giant_rasenshuriken',damage:100,ultimate:true}},
 ],
 sasuke:[
  {duration:.84,contact:.4,motions:[{at:.08,speed:210},{at:.31,speed:560},{at:.44,speed:0}],hits:[hit(.18,28,96,50),hit(.4,74,92,55,{confirmedOnly:true,final:true})]},
  {duration:.68,contact:.27,motions:[],hits:[hit(.27,100,138,150,{final:true})]},
  {duration:.56,contact:.18,motions:[],area:true,hits:[hit(.18,76,108,0,{paralyze:.22,final:true})]},
  {duration:.79,contact:.3,motions:[],hits:[],release:{at:.3,kind:'black_flame',damage:91}},
  {duration:1.02,contact:.49,motions:[],hits:[],release:{at:.49,kind:'susanoo_arrow',damage:128}},
  {duration:.8,contact:.43,motions:[{at:.45,speed:0}],swapAt:.26,hits:[hit(.43,93,94,54,{final:true})]},
  {duration:1.85,contact:.28,motions:[{at:.1,speed:490},{at:.29,speed:0}],hits:[
   hit(.28,25,94,53,{grab:.23}),hit(.67,29,105,62,{confirmedOnly:true,burn:1}),
   hit(1.03,34,106,64,{confirmedOnly:true,grab:.16}),hit(1.44,81,116,68,{confirmedOnly:true,final:true,lift:285})]},
  {duration:4.5,contact:1.15,motions:[],hits:[],release:{at:1.15,kind:'indras_arrow',damage:105,ultimate:true}},
 ],
};
export function moveIndex(f:Fighter){return Number(f.currentMoveId.split('_').at(-1))||0;}
export function branchDefinition(f:Fighter){return f.currentMoveId.startsWith('v2_')?BRANCH_DEFINITIONS[f.charId][moveIndex(f)]:null;}
/** Contact-synchronized frame selection, shared by all visual consumers. */
export function branchFrame(f:Fighter){
 const d=branchDefinition(f);if(!d)return 0;
 const t=f.stateTimer,c=d.contact;
 return t<c*.25?0:t<c*.5?1:t<c*.76?2:t<c?3:t<c+.055?4:t<c+(d.duration-c)*.5?5:t<d.duration-.08?6:7;
}
export function castBranch(s:BattleState,f:Fighter,skill:number,branch:Branch):boolean {
 if(![1,2,3].includes(skill)||!['tap','hold','slide','combo'].includes(branch))return false;
 if(!(f.state==='idle'||f.state==='move'||(f.state==='attack'&&normalCanCancel(f)))||f.grabbedUntil>s.timeElapsed)return false;
 const combo=branch==='combo'&&skill!==3;
 if(skill===3?f.orbs<4:combo?f.skill1Cd>0||f.skill2Cd>0||f.orbs<2:skill===1?f.skill1Cd>0:f.skill2Cd>0)return false;
 const i=skill===3?7:combo?6:(skill-1)*3+(branch==='hold'?1:branch==='slide'?2:0);
 if(f.charId==='naruto'&&i===4&&f.orbs<1)return false;
 if(i===7)f.orbs-=4;
 else if(combo){f.orbs-=2;f.skill1Cd=f.skill2Cd=18;}
 else{if(skill===1)f.skill1Cd=10;else f.skill2Cd=12;if(f.charId==='naruto'&&i===4)f.orbs--;}
 f.skill1MaxCd=combo?18:10;f.skill2MaxCd=combo?18:12;
 f.state=i===7?'ultimate':skill===2?'skill2':'skill1';
 f.currentMoveId=`v2_${f.charId}_${i}`;f.stateTimer=0;f.stateDuration=BRANCH_DEFINITIONS[f.charId][i].duration;
 f.moveSubFlags={};f.moveHitApplied=false;f.queuedAttack=false;f.comboWindow=0;f.comboStep=0;
 f.vx=f.vy=0;const o=getOpponent(s,f.id);f.facing=o.x>=f.x?1:-1;
 f.skillRootX=f.x;f.skillRootY=f.y;
 if(i===7){
  f.superArmorTimer=1.45;
  // Existing reference banner only: full-screen new animation is not yet accepted.
  s.cutin={assetKey:`${f.charId}_ult_cutin`,title:BRANCH_NAMES[f.charId][i],subtitle:'奧義・演出待重製',accentColor:f.charId==='naruto'?'#fbbf24':'#c084fc',side:f.isPlayer?'left':'right',life:0,maxLife:.55,isUltimate:true};
 }
 spawnTagPopup(s,f.x,f.y,140,BRANCH_NAMES[f.charId][i],f.charId==='naruto'?'#fde68a':'#ddd6fe',.9);
 audio.playSfx(f.charId==='naruto'?'rasengan':'chidori');return true;
}
function spawn(s:BattleState,f:Fighter,kind:Projectile['kind'],damage:number,ultimate=false){
 const black=kind==='black_flame',arrow=kind==='susanoo_arrow'||kind==='indras_arrow';
 s.projectiles.push({id:`${f.currentMoveId}_${s.timeElapsed}`,ownerId:f.id,kind,
  x:f.x+f.facing*65,y:f.y,z:60,vx:f.facing*(black?290:arrow?850:650),vy:0,vz:0,facing:f.facing,
  radiusX:ultimate?100:arrow?64:48,radiusY:ultimate?75:35,radiusZ:ultimate?130:60,
  life:0,maxLife:black?1.45:1.7,damage,hitInterval:.2,hitTimer:0,hitsRemaining:ultimate?3:1,
  knockX:f.facing*220,knockZ:ultimate?230:100,protectionAdd:ultimate?28:15,
  orbOnHit:!ultimate,orbGranted:false,sweepGround:ultimate,clashPower:ultimate?5:2,
  color:black?'#130e20':f.charId==='naruto'?'#fb923c':'#c084fc',secondaryColor:'#e0f2fe',
  scale:ultimate?1.5:1,rotation:0,isUltimate:ultimate,applyBurn:black?2:undefined});
}
export function updateBranch(s:BattleState,f:Fighter){
 if(!['skill1','skill2','ultimate'].includes(f.state))return;
 const d=branchDefinition(f);if(!d)return;
 const i=moveIndex(f),n=f.charId==='naruto',o=getOpponent(s,f.id),t=f.stateTimer;
 const once=(key:string,at:number,fn:()=>void)=>{if(t+1e-8>=at&&!f.moveSubFlags[key]){f.moveSubFlags[key]=true;fn();}};
 for(let j=0;j<d.motions.length;j++){const m=d.motions[j];once(`motion${j}`,m.at,()=>{f.vx=f.facing*m.speed;});}
 if(d.swapAt!==undefined)once('swap',d.swapAt,()=>{
  // Only swap with an authored physical kunai position, never auto-track an escaped target.
  const marker=f.kunaiMarker??{x:Math.min(s.arenaWidth-148,Math.max(58,f.skillRootX+f.facing*170)),y:f.skillRootY,timer:0,maxTimer:.6};
  const old={x:f.x,y:f.y};f.x=marker.x;f.y=marker.y;
  f.kunaiMarker={...old,timer:0,maxTimer:.4};f.invincibleTimer=.065;
 });
 if(d.release)once('release',d.release.at,()=>{
  spawn(s,f,d.release!.kind,d.release!.damage,d.release!.ultimate);
  if(i===7&&n){spawn(s,f,'super_bijuu_shuriken',100,true);s.projectiles.at(-1)!.z=110;}
  if(i===7){s.trauma=.6;s.flashAlpha=.28;}
 });
 for(let j=0;j<d.hits.length;j++){
  const e=d.hits[j];once(`hit${j}`,e.at,()=>{
   if(e.confirmedOnly&&(!f.moveSubFlags.confirmed||f.moveSubFlags.escaped))return;
   if(i===6&&f.moveSubFlags.confirmed&&o.invincibleTimer>0){f.moveSubFlags.escaped=true;return;}
   if(e.final&&o.grabbedBy===f.id)releaseGrab(o);
   const landed=applyHit(s,{ownerId:f.id,moveId:f.currentMoveId,
    x:f.x+f.facing*e.offset,y:f.y,z:42,rx:e.reach,ry:e.depth,rz:104,damage:e.damage,
    hitstun:e.final?.36:.42,knockX:f.facing*(e.final?230:20),knockZ:e.final?(e.lift??175):0,
    protectionAdd:e.final?16:5,orbGain:i<6&&!f.moveSubFlags.orbGranted?1:0,
    isGrab:!!e.grab,breakArmor:!!e.grab,applyBurn:e.burn,applySubSeal:e.seal,applyParalyze:e.paralyze,
    hitstop:e.final?.055:.03,trauma:e.final?.28:.12,vfxColor:n?'#7dd3fc':'#c4b5fd',
    isFinisher:e.final&&o.hp<90,reaction:!n?'slash':'body'});
   if(!landed)return;
   f.moveSubFlags.orbGranted=true;f.moveSubFlags.confirmed=true;
   if(e.grab&&o.state!=='dead')beginGrab(s,f,o,e.grab);
   if(i===6&&!f.moveSubFlags.banner){
    f.moveSubFlags.banner=true;s.cutin={assetKey:`${f.charId}_combo_cutin`,title:BRANCH_NAMES[f.charId][6],subtitle:n?'抓取段・動畫待製':'分段追擊・可替身窗口',accentColor:n?'#fbbf24':'#c084fc',side:f.isPlayer?'left':'right',life:0,maxLife:.22,isUltimate:false};
   }
  });
 }
}
