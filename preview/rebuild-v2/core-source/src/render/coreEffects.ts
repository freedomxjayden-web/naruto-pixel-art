/** Draw only generated PNG effects. Code selects frames and placement, never synthesizes the artwork. */
export type CoreEffect='rasengan'|'bijuu'|'lava'|'magnet'|'impact'|'steam'|'orb'|'arm';
const names:CoreEffect[]=['rasengan','bijuu','lava','magnet','impact','steam','orb','arm'];
let atlas:HTMLImageElement|null=null;
export async function preloadCoreEffects(){
 atlas=await new Promise<HTMLImageElement|null>(resolve=>{
  const im=new Image();im.onload=()=>resolve(im.width===1024&&im.height===2048?im:null);im.onerror=()=>resolve(null);im.src='./assets/core-v3/effects.png?v=4.1';
 });
}
export function drawCoreEffect(ctx:CanvasRenderingContext2D,name:CoreEffect,phase:number,x:number,y:number,width:number,height=width,angle=0){
 if(!atlas)return false;
 const row=names.indexOf(name),col=Math.min(3,Math.max(0,Math.floor(phase)));
 ctx.save();ctx.translate(Math.round(x),Math.round(y));if(angle)ctx.rotate(angle);ctx.imageSmoothingEnabled=false;
 ctx.drawImage(atlas,col*256,row*256,256,256,-Math.round(width/2),-Math.round(height/2),width,height);ctx.restore();return true;
}
