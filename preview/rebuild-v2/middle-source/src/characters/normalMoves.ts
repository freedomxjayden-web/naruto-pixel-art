import { audio } from '../engine/audio';
import { enterKnockdown } from '../engine/physics';
import { PALM_TIMING } from './palmTiming';
import { MIDDLE_TIMELINES } from './middleTimeline';
import { applyHit, getOpponent } from '../engine/combat';
import type { BattleState, CharacterId, Fighter, MoveDefinition, NormalRoute } from '../engine/types';

const make = (char: CharacterId, step: number, damage: number, duration: number, contact: number,
  reach: number, drive: number, launch: number): MoveDefinition => ({
  id: `normal_${char}_${step}`, clip: `a${step}`, duration,
  frames: [0,.22,.48,.76,1,1.18,1.55,2].map((v, i) => ({
    at: i < 4 ? contact * v : contact + (duration - contact) * [0,.18,.55,.84][i-4],
    frame: i, foot: [96,164], hand: i >= 3 && i <= 5 ? [143,103] : [119,110],
    weapon: char === 'sasuke' ? [i>=3&&i<=5?184:125,99] : undefined,
  })),
  hits: [{ at: contact, damage, reach, depth: 31, lift: launch,
    reaction: char === 'sasuke' ? 'slash' : step === 2 ? 'high' : step === 3 ? 'low' : 'body',
    sweep: step === 3 || step === 5, protection: 2.1 }],
  motion: [{ at: .04, speed: drive }, { at: contact + .06, speed: 0 }],
  cancel: { from: contact + .055, to: duration, onHitOnly: true },
});
export const NORMAL_MOVES: Record<CharacterId, MoveDefinition[]> = {
  naruto: [make('naruto',1,18,.34,.12,68,180,0),make('naruto',2,20,.36,.135,73,200,0),
    make('naruto',3,22,.39,.155,85,240,350),make('naruto',4,24,.41,.17,110,280,350),make('naruto',5,32,.45,.2,108,290,360)],
  sasuke: [make('sasuke',1,18,.34,.12,87,150,0),make('sasuke',2,20,.36,.135,93,190,0),
    make('sasuke',3,22,.39,.155,83,230,350),make('sasuke',4,24,.41,.17,112,250,350),make('sasuke',5,32,.45,.2,116,300,360)],
};
const routeMove=(route:NormalRoute,step:number,damage:number,duration:number,contact:number,reach:number,drive:number,lift:number,clip:string)=>{
 const m=make('naruto',step,damage,duration,contact,reach,drive,lift);
 m.id=`normal_core_${route}_${step}`;m.clip=clip;m.hits[0].sweep=false;
 m.hits[0].reaction=route==='upper'?'high':route==='lower'?'low':'body';
 m.hits[0].protection=route==='upper'?6:4;
 return m;
};
export const CORE_NORMALS:Record<NormalRoute,MoveDefinition[]>={
 upper:[routeMove('upper',1,24,.38,.16,100,195,600,'a2'),routeMove('upper',2,26,.34,.15,105,230,300,'a3'),routeMove('upper',3,38,.46,.16,115,180,-620,'a5')],
 middle:[routeMove('middle',1,18,.34,.12,65,170,0,'a1'),routeMove('middle',2,21,.36,.14,70,170,0,'a2'),routeMove('middle',3,24,.4,.17,86,200,0,'a3'),routeMove('middle',4,46,.58,.25,91,230,245,'a4')],
 lower:[routeMove('lower',1,22,.4,.16,108,135,0,'a1'),routeMove('lower',2,26,.47,.21,124,110,0,'a3'),routeMove('lower',3,38,.56,.25,112,130,0,'a5')],
};
for(const move of CORE_NORMALS.lower){move.hits[0].sweep=true;move.hits[0].protection=18;}
// Chamber first, drive into contact, then brake while the palm still bears the impact.
CORE_NORMALS.middle[3].motion=[{at:PALM_TIMING.drive,speed:610},{at:PALM_TIMING.brake,speed:0}];
for(let i=0;i<4;i++){
 const move=CORE_NORMALS.middle[i],timeline=MIDDLE_TIMELINES[i];
 move.hits[0].at=timeline.contact;
 move.frames=timeline.at.map((at,frame)=>({at,frame,foot:[112,176],hand:[140,110]}));
 if(i<3)move.motion=[{at:timeline.drive,speed:[170,180,145][i]},{at:timeline.brake,speed:0}];
}
export function routeFromY(y:number):NormalRoute{return y<-.35?'upper':y>.35?'lower':'middle';}
export function normalMove(f: Fighter): MoveDefinition | null {
  if(f.core&&f.currentMoveId.startsWith('normal_core_'))return CORE_NORMALS[f.core.route][f.comboStep-1]??null;
  return f.currentMoveId.startsWith('normal_') && f.comboStep>=1 && f.comboStep<=5 ? NORMAL_MOVES[f.charId][f.comboStep-1] : null;
}
export function normalFrame(f: Fighter) {
  const def = normalMove(f); if (!def) return 0;
  let frame=0; for(const entry of def.frames) if(f.stateTimer+1e-8>=entry.at) frame=entry.frame;
  return frame;
}
export function normalCanCancel(f: Fighter) {
  const m=normalMove(f); return !!m && !!f.moveSubFlags.confirmed && f.stateTimer >= m.cancel.from && f.stateTimer <= m.cancel.to;
}
export function startNormal(s: BattleState, f: Fighter) {
  if(f.core){
    const c=f.core,previous=normalMove(f),continuing=f.comboWindow>0&&previous&&f.comboStep<CORE_NORMALS[c.route].length;
    const changed=c.queuedRoute!==c.route;
    const step=continuing&&!changed?f.comboStep+1:1;
    c.route=c.queuedRoute;c.mode='none';
    const m=CORE_NORMALS[c.route][step-1];
    f.state='attack';f.comboStep=step;f.currentMoveId=m.id;f.stateTimer=0;f.stateDuration=m.duration;
    f.moveHitApplied=false;f.moveSubFlags={};f.queuedAttack=false;f.comboWindow=m.duration+.2;f.vx=f.vy=0;
    if(c.route==='upper'){
      if(step===1&&f.z>0)f.vz=Math.max(f.vz,330);
      else if(step===2)f.vz=Math.max(f.vz,260);
    }
    else if(c.route==='lower'&&f.z>2)f.vz=Math.min(f.vz,-500);
    const o=getOpponent(s,f.id);if(Math.abs(o.x-f.x)<165&&Math.abs(o.y-f.y)<48){f.facing=o.x>=f.x?1:-1;f.y+=(o.y-f.y)*.1;}
    audio.playSfx('slash');return;
  }
  const step = f.comboWindow > 0 && f.comboStep < 5 ? f.comboStep+1 : 1;
  const m=NORMAL_MOVES[f.charId][step-1]; const o=getOpponent(s,f.id);
  f.state='attack'; f.comboStep=step; f.currentMoveId=m.id; f.stateTimer=0; f.stateDuration=m.duration;
  f.moveHitApplied=false; f.moveSubFlags={}; f.queuedAttack=false; f.comboWindow=m.duration+.24;
  f.vx=f.vy=0;
  if(Math.abs(o.x-f.x)<165 && Math.abs(o.y-f.y)<48 && o.invincibleTimer<=0) {
    f.facing=o.x>=f.x?1:-1; f.y+=(o.y-f.y)*.13;
  }
  audio.playSfx('slash');
}
export function updateNormal(s: BattleState, f: Fighter) {
  const m=normalMove(f); if(!m)return;
  const core=f.core;
  if(core?.route==='upper'&&f.comboStep===1&&f.stateTimer>=.05&&!f.moveSubFlags.takeoff){f.moveSubFlags.takeoff=true;f.vz=Math.max(f.vz,590);}
  if(core?.route==='upper'&&f.comboStep===3&&f.stateTimer>=.07&&!f.moveSubFlags.dive){f.moveSubFlags.dive=true;f.vz=-500;}
  for(let i=0;i<m.motion.length;i++) {
    const e=m.motion[i],key=`motion${i}`;
    if(f.stateTimer+1e-8>=e.at&&!f.moveSubFlags[key]){ f.moveSubFlags[key]=true; f.vx=f.facing*e.speed; }
  }
  if(core?.route==='middle'){
    const timeline=MIDDLE_TIMELINES[f.comboStep-1];
    if(f.stateTimer>=timeline.drive&&f.stateTimer<timeline.brake){
      const gap=(getOpponent(s,f.id).x-f.x)*f.facing,stop=[70,65,82,90][f.comboStep-1];
      if(gap<=stop)f.vx=0;
      else if(f.comboStep===4)f.vx=f.facing*(gap>stop+20?610:120);
    }
  }
  for(let i=0;i<m.hits.length;i++) {
    const e=m.hits[i],key=`contact${i}`;
    if(f.stateTimer+1e-8<e.at||f.moveSubFlags[key]) continue;
    f.moveSubFlags[key]=true; f.moveHitApplied=true;
    const target=getOpponent(s,f.id);
    const airborne=target.z>1 || target.state==='launched';
    const landed=applyHit(s,{
      ownerId:f.id,moveId:m.id,x:f.x+f.facing*e.reach*.62,y:f.y,z:core?(core.route==='lower'?f.z+16:f.z+40):airborne?Math.min(90,target.z+30):34,
      rx:e.reach*.64,ry:e.depth,rz:core?.route==='lower'?38:74,damage:e.damage,hitstun:f.core?.62:.45,
      knockX:f.facing*((f.core?f.comboStep===CORE_NORMALS[f.core.route].length:f.comboStep===5)?105:20),knockZ:f.core?(e.lift<0?e.lift:airborne?Math.max(230,e.lift):e.lift):airborne?350:e.lift,
      sweepGround:e.sweep,protectionAdd:e.protection,orbGain:0,
      hitstop:core?(core.route==='middle'?[.028,.034,.038,.06][f.comboStep-1]:f.comboStep===CORE_NORMALS[core.route].length?.026:.012):f.comboStep===5?.05:.025,trauma:core?.route==='middle'?[.06,.08,.10,.19][f.comboStep-1]:f.comboStep===5?.25:.09,
      reaction:e.reaction,vfxColor:f.charId==='naruto'?'#fcd66e':'#bcdfff',
      isFinisher:f.comboStep===5&&target.hp<45,
    });
    f.moveSubFlags.confirmed=landed||!!f.moveSubFlags.confirmed;
    if(landed&&f.core?.route==='lower'&&f.comboStep===3&&target.state!=='dead')enterKnockdown(target,false);
  }
}
