import { CORE_BEASTS } from '../characters/narutoCore';
import { normalMove } from '../characters/normalMoves';
import type { Fighter } from '../engine/types';
import { coreArtFrame } from './coreSprites';
import { drawAnchoredFrame } from './spriteSheet';

type Point=[number,number];
interface Pose {hip:Point; shoulder:Point; head:Point; elbows:[Point,Point];hands:[Point,Point];knees:[Point,Point];feet:[Point,Point]}
const v=(x:number,y:number):Point=>[x,y];
const blend=(a:Point,b:Point,t:number):Point=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
function standing():Pose{return {hip:v(-3,-42),shoulder:v(0,-78),head:v(0,-98),elbows:[v(-18,-64),v(17,-69)],hands:[v(-9,-47),v(22,-84)],knees:[v(-14,-21),v(18,-20)],feet:[v(-22,0),v(29,0)]};}
function mix(a:Pose,b:Pose,t:number):Pose{return {
 hip:blend(a.hip,b.hip,t),shoulder:blend(a.shoulder,b.shoulder,t),head:blend(a.head,b.head,t),
 elbows:[blend(a.elbows[0],b.elbows[0],t),blend(a.elbows[1],b.elbows[1],t)],
 hands:[blend(a.hands[0],b.hands[0],t),blend(a.hands[1],b.hands[1],t)],
 knees:[blend(a.knees[0],b.knees[0],t),blend(a.knees[1],b.knees[1],t)],feet:[blend(a.feet[0],b.feet[0],t),blend(a.feet[1],b.feet[1],t)]};}
function attackPose(kind:string):Pose{
 const p=standing();p.hip=v(4,-38);p.shoulder=v(14,-71);p.head=v(18,-91);p.feet=[v(-28,0),v(36,0)];p.knees=[v(-19,-19),v(26,-21)];
 if(kind==='jab'||kind==='palm'||kind==='grab'){
  p.elbows=[v(-4,-54),v(35,-70)];p.hands=[v(-6,-76),v(kind==='palm'?69:60,-70)];
 }else if(kind==='elbow'){
  p.shoulder=v(22,-72);p.head=v(23,-94);p.elbows=[v(-12,-61),v(53,-68)];p.hands=[v(4,-80),v(28,-85)];
 }else if(kind==='kick'){
  p.hip=v(3,-44);p.shoulder=v(-7,-78);p.head=v(-9,-99);p.knees[1]=v(35,-58);p.feet[1]=v(72,-63);
 }else if(kind==='sweep'){
  p.hip=v(3,-29);p.shoulder=v(15,-56);p.head=v(20,-78);p.elbows=[v(13,-41),v(38,-39)];p.hands=[v(26,-27),v(56,-27)];
 }else if(kind==='slam'){
  p.hip=v(5,-30);p.shoulder=v(24,-55);p.head=v(31,-75);p.elbows=[v(16,-48),v(47,-40)];p.hands=[v(38,-35),v(60,-16)];
 }else if(kind==='upper'){
  p.shoulder=v(9,-73);p.head=v(3,-95);p.elbows=[v(-12,-58),v(27,-91)];p.hands=[v(-5,-76),v(37,-128)];
 }else if(kind==='windup'){
  p.hip=v(-8,-39);p.shoulder=v(-15,-76);p.head=v(-9,-99);p.elbows=[v(-43,-82),v(15,-65)];p.hands=[v(-34,-115),v(29,-91)];
 }else if(kind==='throw'){
  p.shoulder=v(22,-74);p.head=v(24,-95);p.elbows=[v(40,-87),v(0,-61)];p.hands=[v(76,-95),v(6,-48)];
 }else if(kind==='guard'){
  p.hip=v(-5,-37);p.shoulder=v(-8,-72);p.head=v(-13,-94);p.elbows=[v(12,-61),v(19,-76)];p.hands=[v(34,-73),v(35,-92)];
 }else if(kind==='knee'){
  p.knees[1]=v(40,-65);p.feet[1]=v(17,-35);p.hands=[v(35,-87),v(45,-76)];
 }
 return p;
}
const pixel=(n:number)=>Math.round(n/2)*2;
function line(ctx:CanvasRenderingContext2D,a:Point,b:Point,color:string,width:number){
 ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='square';ctx.beginPath();ctx.moveTo(pixel(a[0]),pixel(a[1]));ctx.lineTo(pixel(b[0]),pixel(b[1]));ctx.stroke();
}
function disk(ctx:CanvasRenderingContext2D,x:number,y:number,r:number,color:string){
 ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
}
function rig(ctx:CanvasRenderingContext2D,p:Pose,alpha=1){
 ctx.save();ctx.globalAlpha*=alpha;
 const ink='#171b2c',gold='#ffd46a',light='#fff0a2',orange='#f0a94c',skin='#f6cca2';
 for(let i=0;i<2;i++){
  line(ctx,p.hip,p.knees[i],ink,14);line(ctx,p.knees[i],p.feet[i],ink,12);
  line(ctx,p.hip,p.knees[i],i?gold:orange,9);line(ctx,p.knees[i],p.feet[i],i?gold:orange,7);
  line(ctx,[p.feet[i][0]-5,p.feet[i][1]],[p.feet[i][0]+9,p.feet[i][1]],ink,7);
 }
 line(ctx,p.hip,p.shoulder,ink,29);line(ctx,p.hip,p.shoulder,gold,23);
 line(ctx,[p.hip[0]-5,p.hip[1]],[p.shoulder[0]-5,p.shoulder[1]],orange,5);
 line(ctx,[p.hip[0]+3,p.hip[1]+2],[p.shoulder[0]+3,p.shoulder[1]],ink,5);
 // Coat tails swing from the hips; clothing follows the authored root rather than image bounds.
 line(ctx,[p.hip[0]-10,p.hip[1]-3],[p.hip[0]-20,p.hip[1]+18],gold,8);
 line(ctx,[p.hip[0]+10,p.hip[1]-3],[p.hip[0]+17,p.hip[1]+16],gold,7);
 for(let i=0;i<2;i++){
  const shoulder:Point=[p.shoulder[0]+(i?8:-8),p.shoulder[1]+3];
  line(ctx,shoulder,p.elbows[i],ink,12);line(ctx,p.elbows[i],p.hands[i],ink,10);
  line(ctx,shoulder,p.elbows[i],i?light:orange,8);line(ctx,p.elbows[i],p.hands[i],gold,6);
  ctx.fillStyle=skin;ctx.fillRect(pixel(p.hands[i][0]-4),pixel(p.hands[i][1]-4),8,8);
 }
 const [hx,hy]=p.head;
 ctx.fillStyle=ink;ctx.fillRect(pixel(hx-12),pixel(hy-13),24,27);
 ctx.fillStyle=skin;ctx.fillRect(pixel(hx-9),pixel(hy-9),19,22);
 // Short teenage face, forehead protector, whisker marks and cross pupil.
 ctx.fillStyle=gold;
 const hair=[[-14,-12],[-12,-21],[-5,-17],[-2,-25],[4,-19],[10,-23],[12,-13]];
 ctx.beginPath();hair.forEach(([x,y],i)=>i?ctx.lineTo(pixel(hx+x),pixel(hy+y)):ctx.moveTo(pixel(hx+x),pixel(hy+y)));ctx.lineTo(pixel(hx+12),pixel(hy-8));ctx.lineTo(pixel(hx-12),pixel(hy-5));ctx.closePath();ctx.fill();
 ctx.fillStyle=ink;ctx.fillRect(pixel(hx-11),pixel(hy-8),24,6);
 ctx.fillStyle='#cbd2d7';ctx.fillRect(pixel(hx-5),pixel(hy-7),13,4);
 ctx.fillStyle='#c77028';ctx.fillRect(pixel(hx+4),pixel(hy+1),5,4);
 ctx.fillStyle=ink;ctx.fillRect(pixel(hx+6),pixel(hy),2,6);ctx.fillRect(pixel(hx+3),pixel(hy+2),7,2);
 ctx.fillRect(pixel(hx+1),pixel(hy+8),7,1);ctx.fillRect(pixel(hx-7),pixel(hy+5),5,1);ctx.fillRect(pixel(hx-7),pixel(hy+8),5,1);
 // Magatama marks are attached to the torso.
 for(let i=0;i<3;i++)disk(ctx,p.shoulder[0]-7+i*7,p.shoulder[1]+9,2.4,ink);
 ctx.restore();
}
function energy(ctx:CanvasRenderingContext2D,p:Point,r:number,color:string,shuriken:boolean,time:number,dark=false){
 disk(ctx,p[0],p[1],r+3,'#eefaff');disk(ctx,p[0],p[1],r,color);
 disk(ctx,p[0]-r*.1,p[1],r*.65,dark?'#251c41':'#f7fcff');
 ctx.save();ctx.translate(p[0],p[1]);ctx.rotate(time*13);ctx.strokeStyle=color;ctx.lineWidth=3;
 if(shuriken)for(let i=0;i<4;i++){
  ctx.rotate(Math.PI/2);ctx.fillStyle='#e5f9ff';ctx.beginPath();ctx.moveTo(0,-4);ctx.lineTo(r*2.1,-2);ctx.lineTo(r*.65,5);ctx.closePath();ctx.fill();
 }
 ctx.strokeStyle='#d9faff';ctx.beginPath();ctx.arc(0,0,r*.84,0,Math.PI*1.5);ctx.stroke();ctx.restore();
}

/** Local animation study: procedural poses, explicitly not final generated pixel artwork. */
export function renderNarutoCore(ctx:CanvasRenderingContext2D,f:Fighter,camX:number):boolean{
 const c=f.core;if(!c)return false;
 const art=coreArtFrame(f);
 const t=f.stateTimer,base=standing();let p=base,kind='',strength=0,clone=false;
 const active=['attack','skill1','skill2'].includes(f.state);
 if(f.state==='move'){
  const phase=f.animTime*13,s=Math.sin(phase);p.shoulder=v(14,-73);p.head=v(20,-94);
  p.knees=[v(-9+s*13,-23),v(12-s*13,-22)];p.feet=[v(-7+s*29,-Math.max(0,s)*13),v(7-s*29,-Math.max(0,-s)*13)];
  p.elbows=[v(-25,-65),v(-22,-63)];p.hands=[v(-43,-52),v(-36,-49)];
 }else if(f.state==='attack'){
  const m=normalMove(f),contact=m?.hits[0].at??.18;
  kind=c.route==='middle'?['jab','elbow','kick','palm'][f.comboStep-1]:c.route==='lower'?['jab','sweep','slam'][f.comboStep-1]:['upper','kick','slam'][f.comboStep-1];
  strength=t<contact?clamp(t/contact):1-clamp((t-contact)/(f.stateDuration-contact));
  p=mix(base,attackPose(kind),Math.sin(strength*Math.PI/2));clone=c.route==='upper'&&f.comboStep===2;
 }else if(active){
  if(c.mode==='guard'){kind='guard';p=attackPose(kind);}
  if(c.mode==='dash'){kind='grab';p=attackPose(kind);p.shoulder[0]+=8;p.head[0]+=8;}
  if(c.mode==='grapple'){
   kind=c.charged?(t<.32?'jab':t<.6?'knee':'palm'):'palm';
   const cycle=c.charged?(t<.32?t/.32:t<.6?(t-.32)/.28:(t-.6)/.38):t/.5;
   strength=Math.sin(clamp(cycle)*Math.PI);p=mix(base,attackPose(kind),.45+strength*.55);
  }
  if(c.mode==='charge'){kind=c.beast===1?'palm':c.beast===3?'guard':'windup';p=attackPose(kind);}
  if(c.mode==='beast'){
   const at=c.beast===1?.32:c.beast===3?.25:c.charged?.4:.29;
   kind=c.beast===1?'palm':c.beast===3?(c.charged&&t>.4?(t<.66?'elbow':'palm'):'jab'):t<at?'windup':'throw';
   strength=t<at?clamp(t/at):1-clamp((t-at)/(f.stateDuration-at));p=mix(base,attackPose(kind),Math.max(.25,strength));
  }
 }else if(f.state==='hitstun'||f.state==='launched'){
  p.shoulder=v(-17,-70);p.head=v(-24,-88);p.elbows=[v(-34,-53),v(0,-48)];p.hands=[v(-39,-37),v(12,-36)];
 }else if(f.state==='knockdown'||f.state==='dead'){
  p.hip=v(-4,-12);p.shoulder=v(-33,-13);p.head=v(-54,-14);p.knees=[v(17,-8),v(19,-17)];p.feet=[v(37,-3),v(40,-10)];p.elbows=[v(-32,-4),v(-22,-7)];p.hands=[v(-12,-3),v(-7,-3)];
 }else if(f.state==='wakeup'){p=mix(attackPose('sweep'),base,clamp(t/f.stateDuration));}
 ctx.save();ctx.translate(Math.round(f.x-camX),Math.round(f.y));
 ctx.fillStyle='#07101c88';ctx.beginPath();ctx.ellipse(0,2,30,7,0,0,Math.PI*2);ctx.fill();
 if(f.superArmorTimer>0){ctx.strokeStyle='#ffeb8e';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,2,36,10,0,0,Math.PI*2);ctx.stroke();}
 ctx.translate(0,-f.z);ctx.scale(f.facing,1);
 if(f.invincibleTimer>0&&Math.floor(f.animTime*18)%2===0)ctx.globalAlpha=.45;
 // Use the same positions for the halo, staff and held ball; no duplicate orb at an occupied hand.
 const heldStaff=f.state==='attack'&&c.route==='lower';
 const heldBall=(c.mode==='charge'||c.mode==='beast')&&f.state==='skill2'&&c.beast!==3;
 const visible=heldStaff||heldBall?5:c.mode==='guard'?3:6;
 for(let i=0;i<visible;i++){
  const a=-2.6+i*.42;disk(ctx,-18+Math.cos(a)*29,-65+Math.sin(a)*36,5,'#d3ac65');disk(ctx,-18+Math.cos(a)*29,-65+Math.sin(a)*36,4,'#141827');
 }
 if(clone){ctx.save();ctx.translate(78,-23);ctx.scale(-.85,.85);ctx.globalAlpha*=.65;if(art)drawAnchoredFrame(ctx,art.frame,112);else rig(ctx,attackPose('kick'));ctx.restore();}
 if(f.state==='attack'&&c.route==='upper'&&(!art||f.comboStep===3)){
  const end:Point=kind==='upper'?v(65,-95-strength*35):kind==='slam'?v(94,-96+strength*65):v(84,-82);
  line(ctx,[-7,-76],[29,-76], '#eaa344',15);line(ctx,[29,-76],end,'#ffdc76',12);
  ctx.fillStyle='#ffe49b';ctx.fillRect(pixel(end[0]-8),pixel(end[1]-7),18,15);
 }
 if(art)drawAnchoredFrame(ctx,art.frame,112);else rig(ctx,p);
 if(heldStaff&&!art){
  const h=p.hands[1];let a:Point,b:Point;
  if(kind==='sweep'){a=[h[0]-43,h[1]+3];b=[h[0]+45,h[1]-3];}
  else if(kind==='slam'){a=[h[0]-21,h[1]-70];b=[h[0]+17,h[1]+12];}
  else {a=[h[0]-44,h[1]+8];b=[h[0]+49,h[1]-8];}
  line(ctx,a,b,'#e5c26b',7);line(ctx,a,b,'#121624',4);
 }
 if(c.mode==='guard'&&f.state==='skill1')for(let i=0;i<3;i++){
  disk(ctx,50+i*5,-97+i*22,8,'#ffe3a2');disk(ctx,50+i*5,-97+i*22,6,'#101320');
 }
 if(heldBall){
  const release=c.charged?.4:.29,show=c.mode==='charge'||t<(c.beast===1?.385:release);
  if(show){
   const color=CORE_BEASTS[c.beast].color;
   const hand=art?.hand??(c.beast===1?p.hands[1]:p.hands[0]);
   const r=c.beast===1?13:c.charged?20+clamp(c.chargeTime/1.2)*8:16;
   const center:Point=c.beast===1?[hand[0]+7,hand[1]-3]:[hand[0],hand[1]-r-3];
   energy(ctx,center,r,color,c.beast!==1,f.animTime,c.beast===0);
   if(c.beast===1){ctx.fillStyle='#342d1b';for(let i=0;i<4;i++)ctx.fillRect(pixel(hand[0]-7+i*4),pixel(hand[1]-r*1.5+(i%2)*5),2,4);}
  }
 }
 if(f.state==='attack'&&c.route==='middle'&&f.comboStep===4&&t<.32){const hand=art?.hand??p.hands[1];energy(ctx,[hand[0]+6,hand[1]],12,'#75d9ff',false,f.animTime);}
 if(c.beast===3&&(c.mode==='charge'||c.mode==='beast')&&f.state==='skill2'){
  ctx.strokeStyle='#e0faff';ctx.lineWidth=3;
  for(let i=0;i<5;i++){const x=-22+i*11,offset=(f.animTime*66+i*13)%45;ctx.beginPath();ctx.moveTo(x,-30-offset);ctx.lineTo(x-7,-43-offset);ctx.lineTo(x-2,-55-offset);ctx.stroke();}
 }
 ctx.restore();
 ctx.save();ctx.font='bold 11px system-ui';ctx.textAlign='center';ctx.fillStyle='#fff2bd';
 const route={upper:'上路・挑空接力',middle:'中路・體術螺旋丸',lower:'下路・黑棒壓制'}[c.route];
 ctx.fillText(f.state==='attack'?route:CORE_BEASTS[c.beast].name,f.x-camX,f.y-f.z-132);ctx.restore();
 return true;
}
