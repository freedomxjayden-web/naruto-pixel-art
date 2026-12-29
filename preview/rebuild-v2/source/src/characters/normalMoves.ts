import { audio } from '../engine/audio';
import { applyHit, getOpponent } from '../engine/combat';
import type { BattleState, CharacterId, Fighter, MoveDefinition } from '../engine/types';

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
export function normalMove(f: Fighter): MoveDefinition | null {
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
  for(let i=0;i<m.motion.length;i++) {
    const e=m.motion[i],key=`motion${i}`;
    if(f.stateTimer+1e-8>=e.at&&!f.moveSubFlags[key]){ f.moveSubFlags[key]=true; f.vx=f.facing*e.speed; }
  }
  for(let i=0;i<m.hits.length;i++) {
    const e=m.hits[i],key=`contact${i}`;
    if(f.stateTimer+1e-8<e.at||f.moveSubFlags[key]) continue;
    f.moveSubFlags[key]=true; f.moveHitApplied=true;
    const target=getOpponent(s,f.id);
    const airborne=target.z>1 || target.state==='launched';
    f.moveSubFlags.confirmed=applyHit(s,{
      ownerId:f.id,moveId:m.id,x:f.x+f.facing*e.reach*.62,y:f.y,z:airborne?Math.min(90,target.z+30):34,
      rx:e.reach*.64,ry:e.depth,rz:74,damage:e.damage,hitstun:.45,
      knockX:f.facing*(f.comboStep===5?105:20),knockZ:airborne?350:e.lift,
      sweepGround:e.sweep,protectionAdd:e.protection,orbGain:0,
      hitstop:f.comboStep===5?.05:.025,trauma:f.comboStep===5?.25:.09,
      reaction:e.reaction,vfxColor:f.charId==='naruto'?'#fcd66e':'#bcdfff',
      isFinisher:f.comboStep===5&&target.hp<45,
    }) || !!f.moveSubFlags.confirmed;
  }
}
