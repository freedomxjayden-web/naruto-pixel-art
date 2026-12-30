import type { BattleState, Fighter } from './types';
import { getOpponent } from './combat';

/** Grapple ownership is separate from stun, armor, cinematic and seal. */
export function releaseGrab(target: Fighter) {
  target.grabbedUntil=0;target.grabbedBy=null;target.grabMoveId='';
}
export function beginGrab(s: BattleState, owner: Fighter, target: Fighter, seconds: number) {
  if(target.state==='dead'||target.invincibleTimer>0||owner.state==='dead')return false;
  target.grabbedBy=owner.id;target.grabMoveId=owner.currentMoveId;
  target.grabbedUntil=s.timeElapsed+seconds;target.grabOffset=owner.facing*78;
  target.state='hitstun';target.stateTimer=0;target.stateDuration=seconds;
  target.vx=target.vy=target.vz=0;target.superArmorTimer=0;target.queuedAttack=false;
  target.comboWindow=0;return true;
}
export function updateGrabs(s: BattleState) {
  for(const target of [s.p1,s.p2]){
    if(!target.grabbedBy)continue;
    const owner=getOpponent(s,target.id);
    const active=target.grabbedUntil>s.timeElapsed && owner.id===target.grabbedBy &&
      owner.currentMoveId===target.grabMoveId && ['skill1','skill2','ultimate'].includes(owner.state) &&
      target.state!=='dead';
    if(!active){
      const held=target.grabbedUntil>0;releaseGrab(target);
      if(held&&target.state==='hitstun'){target.stateTimer=0;target.stateDuration=.16;}
      continue;
    }
    target.x=Math.max(58,Math.min(s.arenaWidth-148,owner.x+target.grabOffset));
    target.y=owner.y;target.z=0;target.vx=target.vy=target.vz=0;
    target.state='hitstun';target.stateTimer=0;target.stateDuration=target.grabbedUntil-s.timeElapsed;
  }
}
