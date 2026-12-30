import type { Fighter } from '../engine/types';
import { normalMove } from '../characters/normalMoves';
import { coreReleaseAt } from '../characters/narutoCore';
import { palmPoseAt } from '../characters/palmTiming';
import type { SpriteFrame } from './spriteSheet';

const clips=new Map<string,SpriteFrame[]>();
let hands:Record<string,[number,number][]>= {};
export async function preloadCoreArt(){
 try{
  const response=await fetch('./assets/core-v3/naruto.json?v=5.1');if(!response.ok)return;
  const meta=await response.json();if(meta.version!==3||meta.reviewApproved!==true)return;
  hands=meta.hands??{};
  const image=await new Promise<HTMLImageElement|null>(resolve=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=()=>resolve(null);im.src='./assets/core-v3/naruto.png?v=5.1';});
  if(!image||meta.cellWidth!==256||meta.cellHeight!==192||meta.anchorX!==112||meta.anchorY!==176||meta.bodyHeight!==112)return;
  for(const [name,value] of Object.entries(meta.clips)){
   const clip=value as {row:number;count:number};
   if(!Number.isInteger(clip.row)||clip.row<0||!Number.isInteger(clip.count)||clip.count<1||clip.count>8||(clip.row+1)*192>image.height||clip.count*256>image.width)continue;
   clips.set(name,Array.from({length:clip.count},(_,col)=>{
    const canvas=document.createElement('canvas');canvas.width=256;canvas.height=192;
    canvas.getContext('2d')!.drawImage(image,col*256,clip.row*192,256,192,0,0,256,192);
    return {canvas,w:256,h:192,anchorX:112,anchorY:176,bodyHeight:112};
   }));
  }
 }catch{/* Procedural animation study remains visibly usable if a sprite request fails. */}
}
export function coreArtFrame(f:Fighter):{frame:SpriteFrame;name:string;index:number;hand:[number,number]}|null{
 const c=f.core;if(!c||clips.size===0)return null;
 let name='idle',index=0;const t=f.stateTimer;
 if(f.state==='attack'){
  name=c.route==='middle'?['jab','elbow','kick','dash_palm'][f.comboStep-1]:c.route==='lower'?['low_thrust','low_sweep','low_press'][f.comboStep-1]:['jump','air_kick','air_finish'][f.comboStep-1];
  const m=normalMove(f),at=m?.hits[0].at??.2;
  index=t<at*.52?0:t<at?1:t<at+.07?2:3;
  if(c.route==='upper'&&f.comboStep===1)index=t<.055?0:t<.105?1:t<at?2:3;
  if(c.route==='upper'&&f.comboStep===3)index=t<.07?0:t<at+.06?1:f.z>4?1:t<f.stateDuration-.06?2:3;
  if(c.route==='middle'&&f.comboStep===4)({name,index}=palmPoseAt(t));
 }else if(f.state==='move'){
  name='move';index=Math.floor(f.animTime*13)%8;
 }else if(f.state==='skill1'){
  if(c.mode==='recoil'){name='hitstun';index=0;}
  if(c.mode==='guard'){name='guard';index=Math.min(3,1+Math.floor(t*7));}
  else if(c.mode==='dash'){name='dash';index=t<.08?0:t<.2?1:2;}
  else if(c.mode==='grapple'){
   if(!c.charged){name='finish';index=t<.12?0:t<.24?1:t<.33?2:3;}
   else if(t<.32){name='punch';index=t<.1?0:t<.18?1:2;}
   else {name='finish';index=t<.43?0:t<.62?1:t<.85?2:3;}
  }
 }else if(f.state==='skill2'){
  name=c.beast===1?(c.mode==='charge'?'magnet':'dash_palm'):c.beast===3?'boil':c.charged?'throw_large':'throw';
  if(c.mode==='charge')index=1;
  else if(c.beast===3&&c.charged){name=t<.4?'punch':t<.65?'elbow':'finish';index=t<.25?1:t<.4?2:t<.49?1:t<.65?2:t<.78?1:2;}
  else {
   const at=c.beast===1?.32:c.beast===3?.25:coreReleaseAt(f);
   index=t<at*.5?0:t<at?1:t<at+.08?2:3;
   if(c.charged&&(c.beast===0||c.beast===2)){
    // Release starts at the raised-hand pose already held during charging.
    index=t<at?1:t<at+.16?2:3;
    if(t>=at+.16&&t<f.stateDuration-.1){name='throw';index=3;}
   }
  }
 }else if(f.state==='hitstun'){name='hitstun';index={high:0,body:1,low:2,slash:3}[f.reaction];}
 else if(f.state==='launched'){name='launched';index=f.vz>150?0:f.vz>0?1:f.vz> -200?2:3;}
 else if(f.state==='knockdown'||f.state==='dead'){name='knockdown';index=f.state==='dead'?3:Math.min(3,Math.floor(t/Math.max(.1,f.stateDuration)*4));}
 else if(f.state==='wakeup'){name='wakeup';index=Math.min(3,Math.floor(t/.24*4));}
 else if(f.z>2){name='jump';index=f.vz>100?2:3;}
 if(f.turnTimer>0&&['idle','move'].includes(f.state)){name='turn';index=Math.min(3,Math.floor((1-f.turnTimer/.12)*4));}
 const frames=clips.get(name);if(!frames)return null;
 return {frame:frames[Math.min(frames.length-1,index)],name,index,hand:hands[name]?.[Math.min(frames.length-1,index)]??[24,-66]};
}
