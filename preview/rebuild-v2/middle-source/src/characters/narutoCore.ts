import { applyHit, getOpponent, spawnTagPopup } from '../engine/combat';
import { beginGrab, releaseGrab } from '../engine/grab';
import { normalCanCancel, routeFromY, startNormal } from './normalMoves';
import type { ActionButton, BattleState, Fighter, HitSpec, Projectile } from '../engine/types';
import type { InputManager } from '../engine/input';

export const CORE_BEASTS=[
 {name:'九喇嘛',skill:'尾獸玉手裏劍',color:'#c4b5fd'},
 {name:'守鶴',skill:'磁遁螺旋丸',color:'#e8cf88'},
 {name:'孫悟空',skill:'熔遁手裏劍',color:'#fb783e'},
 {name:'穆王',skill:'沸遁怪力',color:'#d4f7ff'},
] as const;
export const CORE_BODY_SCALE=104/112;
export function coreReleaseAt(f:Fighter){return f.core?.charged?.22:.29;}
export function coreThrowWidth(f:Fighter){return f.core?.charged?132:92;}
/** Authored palm of the actual release frame, in normalized atlas coordinates. */
export function coreThrowOrigin(f:Fighter){
 const hand=f.core?.charged?[75,-83]:[45,-87];
 return {x:f.x+f.facing*hand[0]*CORE_BODY_SCALE,y:f.y,z:f.z+(-hand[1]+coreThrowWidth(f)*.24)*CORE_BODY_SCALE};
}

export function enableNarutoCore(f:Fighter){
 if(f.charId!=='naruto')return;
 f.core={route:'middle',queuedRoute:'middle',beast:0,mode:'none',charged:false,armored:false,chargeTime:0,ignoreRelease1:false,ignoreRelease2:false,inputVersion:0};
 f.skill1MaxCd=10;f.skill2MaxCd=12;f.subskillMaxCd=.4;f.shieldTimer=0;
 f.truthOrbs=9;
}
const free=(f:Fighter)=>f.state==='idle'||f.state==='move'||f.state==='attack'&&normalCanCancel(f);
function begin(f:Fighter,id:string,mode:NonNullable<Fighter['core']>['mode'],duration:number){
 f.state=id.includes('beast')?'skill2':'skill1';f.currentMoveId=id;f.stateTimer=0;f.stateDuration=duration;
 f.vx=f.vy=0;f.moveSubFlags={};f.queuedAttack=false;f.comboWindow=0;f.comboStep=0;
 f.core!.mode=mode;
}
export function coreDash(s:BattleState,f:Fighter,armored:boolean,full:boolean){
 begin(f,`core_grab_${full?'full':'short'}_${armored?'counter':'manual'}`,'dash',.72);
 f.core!.armored=armored;f.core!.charged=full;f.shieldTimer=0;
 if(armored)f.superArmorTimer=.68;
 f.skill1Cd=f.skill1MaxCd;
 spawnTagPopup(s,f.x,f.y,110,armored?'防護成功・霸體追擊':full?'手動追擊・無霸體':'突進捉取','#f9d879',.85);
}
/** Called only after collision has been established, never merely on a button press. */
export function coreGuardHit(s:BattleState,target:Fighter,sourceX:number,breakArmor=false,ultimate=false){
 if(!target.core||target.core.mode!=='guard'||target.state!=='skill1'||breakArmor||ultimate)return false;
 if((sourceX-target.x)*target.facing<0)return false;
 begin(target,'core_counter_recoil','recoil',.12);
 target.core.armored=true;target.core.charged=true;target.superArmorTimer=.24;target.vx=-target.facing*95;
 return true;
}
function startGuard(f:Fighter,live=false){
 begin(f,'core_guard','guard',1.65);f.core!.ignoreRelease1=true;f.skill1Cd=f.skill1MaxCd;
 f.moveSubFlags.live=live;
}
function startCharge(f:Fighter){
 begin(f,`core_beast_charge_${f.core!.beast}`,'charge',3.2);
 f.core!.charged=true;f.core!.chargeTime=0;f.core!.ignoreRelease2=true;
}
function castBeast(s:BattleState,f:Fighter,charged:boolean){
 const c=f.core!;
 begin(f,`core_beast_${c.beast}_${charged?'hold':'tap'}`,'beast',c.beast===3&&charged?1.15:.82);
 c.charged=charged;f.skill2Cd=f.skill2MaxCd;
 spawnTagPopup(s,f.x,f.y,112,`${CORE_BEASTS[c.beast].skill}${charged?'・長按':''}`,CORE_BEASTS[c.beast].color,.85);
}

/** Handles this preview only. Other characters and the legacy lab stay on their own timelines. */
export function controlNarutoCore(s:BattleState,f:Fighter,x:number,y:number,action:ActionButton|null,held:boolean,variant:string|undefined,input?:InputManager){
 if(!f.core)return false;
 const c=f.core;
 if(input&&['skill1','skill2'].includes(f.state)&&f.moveSubFlags.live&&(c.mode==='guard'||c.mode==='charge')&&c.inputVersion!==input.resetVersion){
  c.mode='none';c.ignoreRelease1=c.ignoreRelease2=false;f.state='idle';f.vx=f.vy=0;return true;
 }
 // Ignore the release buffer of a hold whose live state already started.
 if(action==='skill1'&&c.ignoreRelease1&&variant!=='slide'){c.ignoreRelease1=false;action=null;}
 if(action==='skill2'&&c.ignoreRelease2){c.ignoreRelease2=false;action=null;}
 if(c.mode==='guard'&&f.state==='skill1'){
  f.vx=x*75;f.vy=y*48;if(Math.abs(x)>.2)f.facing=x>0?1:-1;
  if(action==='attack'||action==='skill1'&&variant==='slide'){c.ignoreRelease1=false;coreDash(s,f,false,true);return true;}
  if(f.moveSubFlags.live&&input&&!input.isActionPressed('skill1')){f.state='idle';c.mode='none';f.vx=f.vy=0;}
  return true;
 }
 if(c.mode==='charge'&&f.state==='skill2'){
  f.vx=x*85;f.vy=y*50;if(Math.abs(x)>.2)f.facing=x>0?1:-1;
  if(input&&!input.isActionPressed('skill2')){castBeast(s,f,true);return true;}
  return true;
 }
 if(f.state==='attack'&&action==='attack'){
  if(f.stateTimer>=f.stateDuration*.35){f.queuedAttack=true;c.queuedRoute=routeFromY(y);}
  return true;
 }
 if(!free(f))return action==='skill1'||action==='skill2'||action==='subskill'||action==='attack';
 if(input&&f.skill1Cd<=0&&input.isActionPressed('skill1')&&input.getHeldSeconds('skill1')>=.3){startGuard(f,true);c.inputVersion=input.resetVersion;return true;}
 if(input&&f.skill2Cd<=0&&input.isActionPressed('skill2')&&input.getHeldSeconds('skill2')>=.3){startCharge(f);c.inputVersion=input.resetVersion;f.moveSubFlags.live=true;return true;}
 if(action==='subskill'){
  if(f.subskillCd<=0){c.beast=((c.beast+1)%4) as 0|1|2|3;f.subskillCd=.4;
   spawnTagPopup(s,f.x,f.y,115,CORE_BEASTS[c.beast].name,CORE_BEASTS[c.beast].color,.9);}
  return true;
 }
 if(action==='attack'){c.queuedRoute=routeFromY(y);startNormal(s,f);return true;}
 if(action==='skill1'){
  if(variant==='combo'){spawnTagPopup(s,f.x,f.y,115,'組合技留待下一階段','#e2e8f0',.8);return true;}
  if(f.skill1Cd>0)return true;
  if(held||variant==='hold'){
   // Synthetic/AI hold: a timed guard still has a functional counter window.
   startGuard(f);c.ignoreRelease1=false;
  }else coreDash(s,f,false,variant==='slide');
  return true;
 }
 if(action==='skill2'){
  if(f.skill2Cd<=0)castBeast(s,f,held||variant==='hold');
  return true;
 }
 return false;
}

function contact(s:BattleState,f:Fighter,damage:number,extra:Partial<HitSpec>={}){
 return applyHit(s,{ownerId:f.id,moveId:f.currentMoveId,x:f.x+f.facing*48,y:f.y,z:42,rx:56,ry:28,rz:70,
 damage,hitstun:.48,knockX:f.facing*18,knockZ:0,protectionAdd:6,orbGain:0,hitstop:.035,trauma:.18,
 reaction:'body',vfxColor:'#fcd46a',...extra});
}
function projectile(s:BattleState,f:Fighter){
 const c=f.core!,large=c.charged,kind:Projectile['kind']=c.beast===0?'super_bijuu_shuriken':'lava_shuriken';
 const radius=large?57:33;
 s.projectiles.push({id:`core_projectile_${f.id}_${s.timeElapsed}`,ownerId:f.id,kind,
  ...coreThrowOrigin(f),vx:f.facing*650,vy:0,vz:0,facing:f.facing,
  radiusX:radius,radiusY:28,radiusZ:70,life:0,maxLife:1.45,damage:c.beast===0?(large?155:104):110,
  hitInterval:.2,hitTimer:0,hitsRemaining:1,knockX:f.facing*220,knockZ:230,protectionAdd:19,
  orbOnHit:true,orbGranted:false,sweepGround:false,clashPower:2,color:CORE_BEASTS[c.beast].color,
  secondaryColor:'#effcff',scale:large?1.5:1,visualWidth:coreThrowWidth(f)*CORE_BODY_SCALE,rotation:0});
}
export function updateNarutoCore(s:BattleState,f:Fighter,dt:number){
 const c=f.core;if(!c||!f.currentMoveId.startsWith('core_')||!['skill1','skill2'].includes(f.state))return false;
 const t=f.stateTimer,o=getOpponent(s,f.id);
 const once=(key:string,at:number,fn:()=>void)=>{if(t+1e-8>=at&&!f.moveSubFlags[key]){f.moveSubFlags[key]=true;fn();}};
 if(c.mode==='recoil'){if(t>=.085)coreDash(s,f,true,true);return true;}
 if(c.mode==='guard'){
  if(t>=1.55){c.mode='none';f.state='idle';f.vx=f.vy=0;}
  return true;
 }
 if(c.mode==='charge'){
  c.chargeTime+=dt;
  // Magnetic hold has an explicit auto-release. Other beasts stop growing and wait for release.
  if(c.beast===1&&c.chargeTime>=2.1)castBeast(s,f,true);
  else f.stateDuration=Math.max(f.stateDuration,t+.2);
  return true;
 }
 if(c.mode==='dash'){
  f.vx=t<.34?f.facing*620:0;f.vy=0;
  if(t>=.08&&t<.35&&!f.moveSubFlags.attempted&&Math.abs(o.x-f.x)<89&&Math.abs(o.y-f.y)<40&&o.z<75){
   f.moveSubFlags.attempted=true;
   if(contact(s,f,12,{isGrab:true,breakArmor:true,knockZ:0})&&beginGrab(s,f,o,c.charged?.85:.35)){
    f.vx=0;f.stateTimer=0;f.stateDuration=c.charged?1.02:.52;c.mode='grapple';
    o.grabOffset=f.facing*48;f.moveSubFlags={confirmed:true};
    if(c.armored)f.superArmorTimer=.9;
   }
  }
  return true;
 }
 if(c.mode==='grapple'){
  f.vx=f.vy=0;
  if(o.grabbedBy!==f.id&&t<.76){f.stateDuration=Math.min(f.stateDuration,t+.16);f.moveSubFlags.escaped=true;}
  if(!f.moveSubFlags.escaped){
   if(c.charged){once('punch',.18,()=>contact(s,f,24));once('knee',.43,()=>contact(s,f,28,{reaction:'high'}));}
   once('finish',c.charged?.76:.24,()=>{
    releaseGrab(o);contact(s,f,c.charged?47:51,{knockX:f.facing*240,knockZ:260,hitstop:.06,trauma:.3});
   });
  }
  return true;
 }
 if(c.mode==='beast'){
  if(c.beast===0||c.beast===2){once('release',coreReleaseAt(f),()=>projectile(s,f));}
  else if(c.beast===1){
   const distance=(o.x-f.x)*f.facing;
   f.vx=t>=.07&&t<.32?f.facing*(distance>72?680:140):0;
   once('contact',.32,()=>contact(s,f,100,{knockX:f.facing*95,knockZ:90,hitstun:.68,protectionAdd:13,orbGain:1}));
  }else{
   f.vx=t>=.08&&t<.24?f.facing*590:0;
   once('first',.25,()=>{f.moveSubFlags.confirmed=contact(s,f,c.charged?36:96,{knockX:f.facing*(c.charged?15:230),knockZ:c.charged?0:260,orbGain:1});
    if(c.charged&&!f.moveSubFlags.confirmed)f.stateDuration=.55;});
   if(c.charged&&f.moveSubFlags.confirmed){
    once('elbow',.49,()=>{if(o.invincibleTimer<=0)contact(s,f,37);else f.moveSubFlags.escaped=true;});
    once('final',.78,()=>{if(!f.moveSubFlags.escaped)contact(s,f,62,{knockX:f.facing*250,knockZ:280,hitstop:.06,trauma:.3});});
   }
  }
  return true;
 }
 return false;
}
