import type { Fighter, Projectile } from '../engine/types';
import type { SpriteFrame } from './spriteSheet';

type StudyName = string;
type EnergyName = 'rasengan' | 'magnet_rasengan' | 'rasenshuriken' | 'lava_shuriken' |
  'chakra_trail' | 'gold_trail' | 'rasengan_impact' | 'chidori_impact' | 'chidori_charge' | 'sword_arc';
const sheets = new Map<string, HTMLImageElement>();
const poses = new Map<StudyName, SpriteFrame[]>();
let hands: ([number, number] | null)[] = [];
let chidoriHands: ([number, number] | null)[] = [];
let releaseHand: [number, number] = [136, 77];

export async function preloadMoveArt(): Promise<void> {
  try {
    await Promise.all(['03-naruto-s1','04-naruto-s2','05-sasuke-s1','06-sasuke-s2','07-naruto-combo','08-sasuke-combo'].map(name => new Promise<void>(resolve => {
      const im = new Image(); im.onload = () => {
        poses.set(name, Array.from({length:8},(_,i) => {
          const canvas = document.createElement('canvas'); canvas.width=192; canvas.height=160;
          canvas.getContext('2d')!.drawImage(im,i*192,0,192,160,0,0,192,160);
          return {canvas,w:192,h:160,anchorX:80,anchorY:148,bodyHeight:104};
        })); resolve();
      }; im.onerror=()=>resolve(); im.src=`./assets/final/${name}.png`;
    })));
    const response = await fetch('./assets/polished/move_studies.json');
    if (!response.ok) return;
    const meta = await response.json();
    if (meta.frames !== 8 || meta.cellWidth !== 192 || meta.cellHeight !== 160) return;
    hands = meta.handAnchors;
    chidoriHands = meta.chidoriHands;
    releaseHand = meta.releaseAnchor;
    const names = ['naruto_throw', 'sasuke_slash', 'sasuke_chidori', 'rasengan',
      'magnet_rasengan', 'rasenshuriken', 'lava_shuriken', 'chakra_trail', 'gold_trail',
      'rasengan_impact', 'chidori_impact', 'chidori_charge', 'sword_arc'];
    await Promise.all(names.map(name => new Promise<void>(resolve => {
      const image = new Image();
      image.onload = () => { sheets.set(name, image); resolve(); };
      image.onerror = () => resolve();
      image.src = `./assets/polished/${name}.png`;
    })));
    for (const name of ['naruto_throw', 'sasuke_slash', 'sasuke_chidori'] as const) {
      const sheet = sheets.get(name);
      if (!sheet || sheet.width !== 192 * 8 || sheet.height !== 160) continue;
      poses.set(name, Array.from({ length: 8 }, (_, i) => {
        const canvas = document.createElement('canvas');
        canvas.width = 192; canvas.height = 160;
        canvas.getContext('2d')!.drawImage(sheet, i * 192, 0, 192, 160, 0, 0, 192, 160);
        return { canvas, w: 192, h: 160, anchorX: 80, anchorY: 148, bodyHeight: 104 };
      }));
    }
  } catch {
    // The existing character/energy art remains available if a study is missing.
  }
}

export function representativePose(f: Fighter, contact: number) {
  if (f.currentMoveId.startsWith('v2_') && ['skill1','skill2','ultimate'].includes(f.state)) {
    const i=Number(f.currentMoveId.split('_').at(-1));
    const name=i===6 ? f.charId==='naruto'?'07-naruto-combo':'08-sasuke-combo' : f.charId==='naruto' ? i<3?'03-naruto-s1':'04-naruto-s2' : i<3?'05-sasuke-s1':'06-sasuke-s2';
    const frames=poses.get(name);
    if(frames){ const index=Math.min(7,Math.floor(f.stateTimer/f.stateDuration*8));return {name,index,frame:frames[index]}; }
  }
  if (['idle','move','hitstun','launched','knockdown','wakeup','dead'].includes(f.state)) {
    const name=f.charId==='naruto'?'03-naruto-s1':'05-sasuke-s1'; const frames=poses.get(name);
    if(frames) { const index=f.state==='move'?[1,5,1,6][Math.floor(f.animTime*10)%4]:f.state==='hitstun'?6:0; return {name,index,frame:frames[index]}; }
  }
  if(f.state==='attack') {
    const name=f.charId==='naruto'?'03-naruto-s1':'05-sasuke-s1';const frames=poses.get(name);
    if(frames) {const index=Math.min(7,Math.floor(f.stateTimer/f.stateDuration*8));return {name,index,frame:frames[index]};}
  }
  let name: StudyName | undefined;
  if (f.charId === 'naruto' && f.state === 'skill1' &&
    ['naruto_s1_hold_magnet', 'naruto_s1_p2_magnet', 'naruto_s1_p2_lava'].includes(f.currentMoveId)) {
    name = 'naruto_throw';
  } else if (f.charId === 'sasuke') {
    if (f.state === 'attack' && f.comboStep === 1) name = 'sasuke_slash';
    if ((f.state === 'attack' && f.comboStep === 2) || f.state === 'skill1') name = 'sasuke_chidori';
  }
  const frames = name ? poses.get(name) : undefined;
  if (!name || !frames) return null;
  const t = f.stateTimer;
  const index = t < contact * .2 ? 0 : t < contact * .48 ? 1 : t < contact * .74 ? 2 :
    t < contact ? 3 : t < contact + .04 ? 4 :
    t < Math.max(contact + .055, f.stateDuration - .09) ? 5 :
    t < f.stateDuration - .035 ? 6 : 7;
  return { name, index, frame: frames[index] };
}

export function drawEnergyFrame(ctx: CanvasRenderingContext2D, name: EnergyName,
  phase: number, x: number, y: number, width?: number, height?: number): boolean {
  const sheet = sheets.get(name);
  if (!sheet) return false;
  const w = sheet.width / 8, h = sheet.height;
  const dw = width ?? w, dh = height ?? h;
  const index = Math.max(0, Math.min(7, Math.floor(phase)));
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sheet, index * w, 0, w, h, Math.round(x - dw / 2),
    Math.round(y - dh / 2), dw, dh);
  return true;
}

export function drawHeldStudyEnergy(ctx: CanvasRenderingContext2D, f: Fighter, contact: number) {
  const pose = representativePose(f, contact);
  if (!pose) return;
  const phase = Math.floor(f.animTime * 18) % 8;
  if(f.currentMoveId.startsWith('v2_') && ['skill1','skill2'].includes(f.state)) {
    const i=Number(f.currentMoveId.split('_').at(-1));
    if(f.charId==='naruto' && i<3 && f.stateTimer>.13 && f.stateTimer<.5) drawEnergyFrame(ctx,'rasengan',phase,52,-56,i===1?86:50,i===1?86:50);
    if(f.charId==='naruto' && i===4 && f.stateTimer>.13 && f.stateTimer<.5) drawEnergyFrame(ctx,'magnet_rasengan',phase,52,-56,58,58);
    if(f.charId==='naruto' && i===3 && f.stateTimer>.1 && f.stateTimer<.29) drawEnergyFrame(ctx,'lava_shuriken',phase,10,-102,70,70);
    if(f.charId==='sasuke' && i<3 && f.stateTimer>.13 && f.stateTimer<.5) drawEnergyFrame(ctx,'chidori_impact',phase,50,-56,i===1?110:65,65);
    return;
  }
  if (pose.name === 'naruto_throw' && pose.index < 4) {
    const hand = hands[pose.index];
    if (!hand) return;
    drawEnergyFrame(ctx, f.currentMoveId.endsWith('lava') ? 'lava_shuriken' : 'magnet_rasengan',
      phase, hand[0] - 80, hand[1] - 148, 60, 60);
  } else if (pose.name === 'sasuke_chidori' && pose.index >= 2 && pose.index <= 6) {
    const hand = chidoriHands[pose.index];
    if (!hand) return;
    // Charge strip has its authored centre at (125,106), not the cell centre.
    drawEnergyFrame(ctx, 'chidori_charge', phase, hand[0] - 80 - 29, hand[1] - 148 - 26);
  } else if (pose.name === 'sasuke_slash' && pose.index >= 3 && pose.index <= 5) {
    drawEnergyFrame(ctx, 'sword_arc', Math.min(7, (pose.index - 3) * 2 + phase % 2), 16, -68);
  }
}

/** Returns false for unchanged projectile kinds so their original renderer runs. */
export function drawProjectileStudy(ctx: CanvasRenderingContext2D, p: Projectile): boolean {
  const name = p.kind === 'magnet_rasengan' ? 'magnet_rasengan' :
    p.kind === 'lava_shuriken' ? 'lava_shuriken' :
    p.kind === 'giant_rasenshuriken' || p.kind === 'super_bijuu_shuriken' ? 'rasenshuriken' : null;
  if (!name || !sheets.has(name)) return false;
  const phase = Math.floor(p.life * 20) % 8;
  ctx.save();
  ctx.scale(p.facing, 1);
  // The released image starts at the hand, then settles onto the existing
  // projectile path. Physics, collision bounds and spawn time are untouched.
  const settle = Math.max(0, 1 - p.life / .13);
  const handY = 148 - releaseHand[1];
  const offset = (p.kind === 'magnet_rasengan' || p.kind === 'lava_shuriken') ?
    -(handY - p.z) * settle : 0;
  drawEnergyFrame(ctx, p.kind === 'magnet_rasengan' || p.kind === 'lava_shuriken' ? 'gold_trail' : 'chakra_trail',
    phase, -54, offset, 130, 64);
  const size = p.kind === 'magnet_rasengan' ? 160 : p.kind === 'giant_rasenshuriken' ? 180 : 110;
  drawEnergyFrame(ctx, name, phase, 0, offset, size, size);
  ctx.restore();
  return true;
}
