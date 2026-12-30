import { branchDefinition } from '../characters/branchCombat';
import { renderNarutoCore } from './corePreview';
import { normalFrame, normalMove } from '../characters/normalMoves';
import { Fighter, KunaiMarker, MeditationClone, SubLog } from '../engine/types';
import { CharacterSpriteSet, drawAnchoredFrame, getCharacterSprites, SpriteFrame } from './spriteSheet';
import { drawHeldStudyEnergy, representativePose } from './moveArt';

interface AnimePoseTransform {
  scaleX: number;
  scaleY: number;
  skewX: number; // horizontal shear for anime dash/lunge tension!
  offsetX: number;
  offsetY: number;
  rotation: number;
  smearPhase: number; // 0 = none, 0..1 = active smear arc progress
  anticipation: boolean;
}

const strideStates = new WeakMap<Fighter, { x: number; y: number; time: number; phase: number }>();
const afterimageFrames = new WeakMap<object, SpriteFrame>();

function stridePhase(f: Fighter): number {
  let stride = strideStates.get(f);
  if (!stride) {
    stride = { x: f.x, y: f.y, time: f.animTime, phase: 0 };
    strideStates.set(f, stride);
  }
  if (stride.time !== f.animTime) {
    const distance = Math.hypot(f.x - stride.x, f.y - stride.y);
    // Distance-driven feet stop during hitstop and follow depth movement too.
    // A teleport must not advance a whole series of running cycles.
    if (f.state === 'move' && distance < 48) stride.phase += distance / 84;
    stride.x = f.x;
    stride.y = f.y;
    stride.time = f.animTime;
  }
  return stride.phase;
}

/** Mirrors existing contact times; this only schedules pictures, never hits. */
function contactTime(f: Fighter): number {
  if (f.state === 'attack') return normalMove(f)?.hits[0].at ?? .075;
  const branch=branchDefinition(f);
  if(branch&&['skill1','skill2','ultimate'].includes(f.state))return branch.contact;
  if (f.state === 'ultimate') return f.charId === 'naruto' ? 0.42 : 0.44;
  const times: Record<string, number> = {
    naruto_s1_p1: 0.1, naruto_s1_hold_magnet: 0.16,
    naruto_s1_p2_lava: 0.15, naruto_s1_p2_magnet: 0.15, naruto_s1_p2_boil: 0.12,
    naruto_s2_p1: 0.09, naruto_s2_p2: 0.14, naruto_combo_super_bijuu: 0.2,
    sasuke_s1_p1: 0.09, sasuke_s1_p2: 0.1, sasuke_s1_hold_black_chidori: 0.11,
    sasuke_s2_p1: 0.14, sasuke_s2_p2: 0.15, sasuke_combo_chibaku: 0.2,
  };
  return times[f.currentMoveId] ?? Math.min(0.12, f.stateDuration * 0.3);
}

function actionFrameIndex(f: Fighter): number {
  const contact = contactTime(f);
  const t = f.stateTimer;
  if (t < contact * 0.48) return 0;
  if (t < contact) return 1;
  if (f.state === 'ultimate') {
    // Keep the release pose for both existing ultimate bursts.
    return t < 0.92 ? 2 : t < f.stateDuration - 0.12 ? 3 : 4;
  }
  if (t < contact + 0.055) return 2;
  return t < Math.max(contact + 0.07, f.stateDuration - 0.055) ? 3 : 4;
}

/** Small, grounded accents around authored poses and existing contact times. */
function computeAnimePose(f: Fighter): AnimePoseTransform {
  const pose: AnimePoseTransform = {
    scaleX: 1 + (f.squashX - 1) * 0.18,
    scaleY: 1 + (f.squashY - 1) * 0.18,
    skewX: 0,
    offsetX: 0,
    offsetY: 0,
    rotation: 0,
    smearPhase: 0,
    anticipation: false,
  };

  const norm = f.stateDuration > 0 ? Math.min(1, Math.max(0, f.stateTimer / f.stateDuration)) : 0;

  if (f.state === 'idle') {
    const breath = Math.sin(f.animTime * 3.8);
    pose.scaleX *= 1 + breath * 0.004;
    pose.scaleY *= 1 - breath * 0.004;
    return pose;
  }

  if (f.state === 'move') {
    // Dynamic forward ninja-run lean + energetic stride bounce
    const speedRatio = Math.min(1, Math.hypot(f.vx, f.vy) / 270);
    pose.skewX = -0.025 * speedRatio;
    pose.offsetY = -Math.round(Math.abs(Math.sin(stridePhase(f) * Math.PI * 2)) * 1.5);
    return pose;
  }

  if (
    f.state === 'attack' ||
    f.state === 'skill1' ||
    f.state === 'skill2' ||
    f.state === 'subskill' ||
    f.state === 'ultimate'
  ) {
    const ultimate = f.state === 'ultimate';
    const contact = contactTime(f);
    const power = ultimate ? 2.2 : f.state === 'attack' ? 0.65 : 1;

    if (f.stateTimer < contact) {
      const p = f.stateTimer / contact;
      pose.anticipation = true;
      pose.skewX = 0.025 * p * power;
      pose.offsetX = -Math.round(2 * p * power);
    } else {
      const elapsed = f.stateTimer - contact;
      const release = Math.max(0, 1 - elapsed / (ultimate ? 0.3 : 0.11));
      pose.scaleX *= 1 + 0.035 * release * power;
      pose.scaleY *= 1 - 0.018 * release * power;
      pose.skewX = -0.035 * release * power;
      // Root position stays on the actual collision body.
      pose.smearPhase = elapsed < 0.085 ? Math.max(0.01, elapsed / 0.085) : 0;
    }
    return pose;
  }

  if (f.state === 'hitstun') {
    const p = 1 - norm;
    pose.skewX = 0.045 * p;
    pose.offsetX = -Math.round(3 * p);
    return pose;
  }

  if (f.state === 'launched') {
    // Dynamic parabolic arc tilt based on vertical velocity!
    pose.rotation = Math.max(-0.35, Math.min(0.35, -f.vz / 1100));
    return pose;
  }

  return pose;
}

export function pickSpriteFrame(set: CharacterSpriteSet, f: Fighter): SpriteFrame | null {
  if(f.state==='attack' && normalMove(f)) {
    const clips=[set.a1,set.a2,set.a3,set.a4,set.a5];const frames=clips[f.comboStep-1];
    const authored=normalFrame(f);
    // Existing reference atlas has five poses; contact frame remains pose 2.
    const index=frames.length>=8?authored:[0,0,1,1,2,3,3,4][authored];
    return frames[index]??frames[0]??null;
  }
  const study = representativePose(f, contactTime(f));
  if (study) return study.frame;
  const norm = f.stateDuration > 0 ? Math.min(0.999, Math.max(0, f.stateTimer / f.stateDuration)) : 0;

  if(f.turnTimer>0 && set.turn?.length && (f.state==='move'||f.state==='idle')) {
    return set.turn[Math.min(set.turn.length-1,Math.floor((1-f.turnTimer/.12)*set.turn.length))]??set.turn[0];
  }
  switch (f.state) {
    case 'idle':
      return set.idle[Math.floor(f.animTime * 5) % set.idle.length] ?? null;
    case 'move':
      // The source contains a three-pose run followed by repeated extension
      // poses. Ping-pong the three unique strides to avoid a long foot hold.
      return set.move.length>=8 ? set.move[Math.floor(stridePhase(f)*set.move.length)%set.move.length] : set.move[[0,1,2,1][Math.floor(stridePhase(f)*4)%4]]??null;
    case 'attack': {
      const attackSets = [set.a1, set.a2, set.a3, set.a4, set.a5];
      const frames = attackSets[Math.max(0, Math.min(4, f.comboStep - 1))] ?? set.a1;
      return frames[Math.min(frames.length - 1, actionFrameIndex(f))] ?? frames[0] ?? null;
    }
    case 'skill1':
      return set.skill1[Math.min(set.skill1.length - 1,
        f.charId === 'naruto' && actionFrameIndex(f) === 2 ? 3 : actionFrameIndex(f))] ?? null;
    case 'skill2':
      return set.skill2[Math.min(set.skill2.length - 1, actionFrameIndex(f))] ?? null;
    case 'subskill':
      return set.subskill[Math.min(set.subskill.length - 1, actionFrameIndex(f))] ?? null;
    case 'ultimate':
      return set.ultimate[Math.min(set.ultimate.length - 1,
        f.charId === 'naruto' && actionFrameIndex(f) === 2 ? 3 : actionFrameIndex(f))] ?? null;
    case 'hitstun':
      return set.hitstun[Math.min(set.hitstun.length-1,{high:0,body:1,low:2,slash:3}[f.reaction??'body'])]??null;
    case 'launched':
      // Read the impact before the airborne tumble, using the actual body-fold image.
      if(f.moveSubFlags.corePalmReaction&&f.stateTimer<.075)return set.hitstun[Math.min(1,set.hitstun.length-1)]??null;
      return set.launched[f.vz>150?0:f.vz>10?Math.min(1,set.launched.length-1):f.vz< -150?Math.min(3,set.launched.length-1):Math.min(2,set.launched.length-1)]??null;
    case 'knockdown':
      return set.knockdown[Math.min(set.knockdown.length-1,Math.floor(norm*set.knockdown.length))]??null;
    case 'dead':
      return set.knockdown.at(-1)??null;
    case 'wakeup':
      return set.wakeup[Math.min(set.wakeup.length - 1, Math.floor(norm * set.wakeup.length))] ?? null;
    default:
      return set.idle[0] ?? null;
  }
}

export function renderFighter(ctx: CanvasRenderingContext2D, f: Fighter, camX: number) {
  if(renderNarutoCore(ctx,f,camX))return;
  const hitJitter = f.hitShakeTimer > 0 ? Math.sin(f.animTime * 70) * 2 : 0;
  const sx = Math.floor(f.x - camX + hitJitter);
  const sy = Math.floor(f.y);
  const sz = Math.floor(f.z);

  const spriteSet = getCharacterSprites(f.charId);
  stridePhase(f);
  const spriteFrame = spriteSet ? pickSpriteFrame(spriteSet, f) : null;
  const pose = computeAnimePose(f);

  // 1. High-speed anime afterimages
  for (const img of f.afterimages) {
    if (!spriteFrame) continue;
    if (!afterimageFrames.has(img)) afterimageFrames.set(img, spriteFrame);
    ctx.save();
    ctx.globalAlpha = img.alpha * 0.34;
    ctx.translate(Math.floor(img.x - camX), Math.floor(img.y - img.z));
    ctx.scale(img.facing, 1);
    drawSpriteCore(ctx, f, afterimageFrames.get(img)!, false, img.color);
    ctx.restore();
  }

  // 2. Real Flipped Nano Banana Sprite Water Reflection
  if (spriteFrame && sz < 130) {
    const waveShift = Math.sin(f.animTime * 5 + f.x * 0.04) * 2.5;

    ctx.save();
    ctx.globalAlpha = Math.max(0.06, 0.24 * (1 - sz / 140));
    ctx.translate(sx + waveShift, sy + 4 + sz * 0.2);
    ctx.scale(f.facing, -0.38);
    ctx.imageSmoothingEnabled = false;
    drawSpriteCore(ctx, f, spriteFrame, false, null);
    ctx.restore();
  }

  // 3. Ground Shadow + Buff Rings
  const shadowScale = Math.max(0.45, 1 - sz / 260);
  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.48)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 2, 24 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  if (f.superArmorTimer > 0) {
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(sx, sy + 2, 34, 11, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (f.boilBuffTimer > 0) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(sx, sy + 2, 38, 13, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 4. Back-layer Aura (Sasuke Half-Susanoo Spectral Samurai Armor / Naruto Kurama Flame!)
  if (f.charId === 'sasuke' && (f.susanooFormTimer > 0 || f.counterTimer > 0)) {
    drawHalfSusanooAura(ctx, sx, sy - sz, f.facing, f.animTime, f.susanooFormTimer > 0, pose.smearPhase);
  }
  if (f.charId === 'naruto' && f.kuramaFormTimer > 0) {
    drawKuramaCloakAura(ctx, sx, sy - sz, f.facing, f.animTime);
  }

  // 5. Main Fighter Sprite with 3-Phase Anime Kinematics (Skew + Stretch + Rotation)
  ctx.save();
  if (f.invincibleTimer > 0 && Math.floor(f.animTime * 24) % 2 === 0) {
    ctx.globalAlpha = 0.45;
  }
  ctx.translate(sx + pose.offsetX * f.facing, sy - sz + pose.offsetY);
  if (pose.rotation !== 0) {
    ctx.translate(0, -45);
    ctx.rotate(pose.rotation * f.facing);
    ctx.translate(0, 45);
  }
  ctx.scale(f.facing, 1);
  // Apply anime horizontal shear (skewX) & squash/stretch!
  ctx.transform(pose.scaleX, 0, pose.skewX, pose.scaleY, 0, 0);

  // Anticipation gathering chakra glow
  if (pose.anticipation && f.state !== 'attack') {
    ctx.save();
    ctx.globalAlpha = 0.55;
    ctx.strokeStyle = f.charId === 'naruto' ? '#fde047' : '#c084fc';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(8, -48, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  if (spriteFrame) {
    drawSpriteCore(ctx, f, spriteFrame, f.hitFlashTimer > 0, null);
    drawHeldStudyEnergy(ctx, f, contactTime(f));
  }

  // Front-layer Anime Smear Slash / Chakra Burst Arcs (toned down when sprite sheet already has baked pixel smears!)
  if (pose.smearPhase > 0 && (!spriteSet?.hasBakedSmears || f.susanooFormTimer > 0 || f.kuramaFormTimer > 0)) {
    drawAnimeSmearArc(ctx, f, pose.smearPhase);
  }

  // Naruto Truth-Seeking Black Sphere Shield
  if (f.shieldTimer > 0) {
    ctx.strokeStyle = '#fbbf24';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.52)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -48, 50, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Burn / Paralyze visual indicators
  if (f.burnTimer > 0) {
    const fl = Math.floor(f.animTime * 14) % 2;
    ctx.fillStyle = '#09090b';
    ctx.fillRect(-14, -44 - fl * 4, 6, 14);
    ctx.fillStyle = '#c084fc';
    ctx.fillRect(-12, -42 - fl * 4, 4, 10);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(10, -34 + fl * 3, 6, 10);
  }
  if (f.paralyzeTimer > 0) {
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-18, -72);
    ctx.lineTo(16, -46);
    ctx.lineTo(-14, -22);
    ctx.stroke();
  }

  ctx.restore();

  // 6. Dynamic Orbiting Truth-Seeking Orbs (skip when sprite sheet already draws all 6 orbs cleanly!)
  if (f.charId === 'naruto' && f.truthOrbs > 0 && f.state !== 'dead' && (!spriteSet?.hasBakedSmears || f.shieldTimer > 0)) {
    drawDynamicTruthOrbs(ctx, f, sx, sy - sz);
  }

  // 7. Overhead Arrow & Protection Bar
  drawOverheadTags(ctx, f, sx, sy - sz - 110);
}

/** Draws dynamic anime sword/chakra smear arcs during active attack frames! */
function drawAnimeSmearArc(ctx: CanvasRenderingContext2D, f: Fighter, p: number) {
  ctx.save();
  ctx.globalAlpha = Math.sin(p * Math.PI) * 0.92;

  if (f.charId === 'sasuke') {
    const step = f.state === 'attack' ? f.comboStep : 5;
    const isSusanoo = f.susanooFormTimer > 0;
    const r = isSusanoo ? 88 : step >= 4 ? 62 : 48;
    const mainColor =
      isSusanoo ? '#a855f7' : step === 2 ? '#38bdf8' : step >= 4 ? '#c084fc' : '#e2e8f0';
    const coreColor = step === 4 ? '#09090b' : '#ffffff';

    // Wide anime crescent slash smear!
    ctx.strokeStyle = mainColor;
    ctx.lineWidth = isSusanoo ? 18 : 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (step === 4) {
      // Upward Blaze slash
      ctx.arc(16, -44, r, 0.7 - p * 1.9, 1.3 - p * 1.4);
    } else if (step === 5) {
      // Downward Amenotejikara lightning cleave
      ctx.arc(18, -48, r + 6, -1.7 + p * 1.8, -0.6 + p * 2.1);
    } else {
      ctx.arc(14, -46, r, -1.3 + p * 1.1, 0.9 + p * 0.8);
    }
    ctx.stroke();

    // Razor-sharp inner highlight
    ctx.strokeStyle = coreColor;
    ctx.lineWidth = isSusanoo ? 6 : 4;
    ctx.stroke();
  } else {
    // Naruto: Golden chakra fist shockwave / Truth-Seeking Staff arc / Kurama claw rend!
    const step = f.state === 'attack' ? f.comboStep : 5;
    const isKurama = f.kuramaFormTimer > 0;
    const r = isKurama ? 74 : step >= 4 ? 58 : 44;
    const mainColor =
      f.boilBuffTimer > 0 ? '#38bdf8' : step === 4 ? '#38bdf8' : isKurama ? '#f97316' : '#fbbf24';

    ctx.strokeStyle = mainColor;
    ctx.lineWidth = isKurama ? 14 : 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(18, -46, r, -1.1 + p * 0.9, 1.0 + p * 0.6);
    ctx.stroke();

    // Triple Kurama claw scratch lines when in Kurama Cloak form!
    if (isKurama) {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 3;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(16, -54 + i * 12);
        ctx.lineTo(78 + p * 18, -44 + i * 16);
        ctx.stroke();
      }
    }
  }

  ctx.restore();
}

/** Draws Naruto's 6 Truth-Seeking Orbs dynamically reacting to his state! */
function drawDynamicTruthOrbs(ctx: CanvasRenderingContext2D, f: Fighter, sx: number, sy: number) {
  ctx.save();
  const count = f.truthOrbs;
  for (let i = 0; i < count; i++) {
    let ox: number;
    let oy: number;
    if (f.shieldTimer > 0) {
      // Fast protective dome orbit
      const a = f.animTime * 10 + (i * Math.PI * 2) / count;
      ox = sx + Math.cos(a) * 44;
      oy = sy - 48 + Math.sin(a) * 40;
    } else if ((f.state === 'attack' && (f.comboStep === 3 || f.comboStep === 5)) || f.state === 'skill1') {
      // Front orbs lunge forward with the strike!
      const a = f.animTime * 3.5 + (i * Math.PI * 2) / 6;
      const thrust = i < 2 ? f.facing * 42 : -f.facing * 26;
      ox = sx + thrust + Math.cos(a) * 14;
      oy = sy - 54 + Math.sin(a) * 18;
    } else {
      // Majestic halo arc behind Six Paths Naruto
      const a = -Math.PI * 0.85 + (i / 5) * Math.PI * 0.95 + Math.sin(f.animTime * 2.5 + i) * 0.1;
      ox = sx - f.facing * 18 + Math.cos(a) * 32 * f.facing;
      oy = sy - 56 + Math.sin(a) * 32;
    }

    // Crisp pixel Truth-Seeking Orb (jet black + subtle golden rim!)
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(Math.floor(ox - 5), Math.floor(oy - 5), 10, 10);
    ctx.fillStyle = '#09090b';
    ctx.fillRect(Math.floor(ox - 4), Math.floor(oy - 4), 8, 8);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(Math.floor(ox - 2), Math.floor(oy - 2), 2, 2);
  }
  ctx.restore();
}

/** Draws multi-layer spectral purple Half-Susanoo Samurai Armor + Giant Swinging Blade! */
function drawHalfSusanooAura(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  facing: 1 | -1,
  t: number,
  isHalfForm: boolean,
  smearPhase: number
) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(facing, 1);

  const pulse = Math.sin(t * 14) * 3;
  // Translucent spectral purple armored torso & ribs
  ctx.globalAlpha = isHalfForm ? 0.52 : 0.42;
  ctx.fillStyle = '#581c87';
  ctx.fillRect(-34, -118 + pulse, 68, 92);

  // Horned samurai pauldrons & glowing pixel ribs
  ctx.strokeStyle = '#d8b4fe';
  ctx.lineWidth = 4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(0, -82 + i * 20 + pulse, 36 + i * 2, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }

  if (isHalfForm) {
    // Glowing Susanoo eyes above Sasuke!
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-10, -114 + pulse, 7, 4);
    ctx.fillRect(6, -114 + pulse, 7, 4);

    // Colossal spectral purple Susanoo Katana swinging in sync with attacks!
    ctx.save();
    ctx.translate(22, -74);
    const bladeAngle = smearPhase > 0 ? -1.4 + smearPhase * 2.5 : -0.7 + Math.sin(t * 5) * 0.12;
    ctx.rotate(bladeAngle);
    ctx.fillStyle = 'rgba(168,85,247,0.75)';
    ctx.fillRect(0, -7, 86, 14);
    ctx.fillStyle = '#f3e8ff';
    ctx.fillRect(4, -3, 78, 6);
    ctx.restore();
  }

  ctx.restore();
}

function drawKuramaCloakAura(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  facing: 1 | -1,
  t: number
) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(facing, 1);
  ctx.globalAlpha = 0.45;
  // Blazing golden fox-flame silhouette + twin chakra tails!
  ctx.fillStyle = '#f59e0b';
  for (let i = 0; i < 3; i++) {
    const sway = Math.sin(t * 14 + i * 1.4) * 8;
    ctx.fillRect(-46 - i * 8, -42 - i * 14 + sway, 32, 10);
  }
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, -54, 40 + Math.sin(t * 16) * 3, 56, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawSpriteCore(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  frame: SpriteFrame,
  flash: boolean,
  tint: string | null
) {
  const targetH = frame.bodyHeight ? 104 : f.state === 'knockdown' || f.state === 'dead' ? 38 : 104;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (flash) {
    ctx.filter = 'brightness(3.0) contrast(1.3)';
  } else if (tint) {
    ctx.filter = 'brightness(1.45) saturate(2)';
  }
  drawAnchoredFrame(ctx, frame, targetH);
  ctx.restore();
}

function drawOverheadTags(ctx: CanvasRenderingContext2D, f: Fighter, sx: number, topY: number) {
  ctx.save();
  ctx.fillStyle = f.isPlayer ? '#fde047' : '#f43f5e';
  ctx.beginPath();
  ctx.moveTo(sx, topY + 6);
  ctx.lineTo(sx - 5, topY);
  ctx.lineTo(sx + 5, topY);
  ctx.closePath();
  ctx.fill();

  if (f.protection >= 45 && (f.state === 'hitstun' || f.state === 'launched')) {
    const barW = 38;
    const ratio = Math.min(1, f.protection / 100);
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(sx - barW / 2, topY - 8, barW, 4);
    ctx.fillStyle = f.protection >= 85 ? '#ef4444' : '#facc15';
    ctx.fillRect(sx - barW / 2, topY - 8, barW * ratio, 4);
  }
  ctx.restore();
}

/** Real-sprite golden Meditation Clone (replaces blocky rectangle!) */
export function renderMeditationClone(
  ctx: CanvasRenderingContext2D,
  clone: MeditationClone,
  camX: number,
  t: number
) {
  const sx = Math.floor(clone.x - camX);
  const sy = Math.floor(clone.y);
  const pct = Math.min(1, clone.timer / clone.maxTimer);

  ctx.save();
  // Golden sage energy ring on water
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(sx, sy + 2, 30, 10, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Draw actual Nano Banana Naruto idle sprite glowing with Nature Energy!
  const narutoSprites = getCharacterSprites('naruto');
  const frame = narutoSprites?.idle[0];
  if (frame) {
    ctx.save();
    ctx.globalAlpha = 0.85 + Math.sin(t * 10) * 0.1;
    ctx.translate(sx, sy);
    ctx.scale(clone.facing, 1);
    ctx.filter = 'brightness(1.35) drop-shadow(0 0 8px #fde047)';
    ctx.imageSmoothingEnabled = false;
    drawAnchoredFrame(ctx, frame, 84);
    ctx.restore();
  }

  // Circular Nature-Energy Charge Ring above clone
  ctx.strokeStyle = 'rgba(15,23,42,0.8)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(sx, sy - 98, 13, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(sx, sy - 98, 13, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
  ctx.stroke();

  ctx.fillStyle = '#fef08a';
  for (let i = 0; i < 6; i++) {
    const py = sy - ((t * 50 + i * 16) % 86);
    ctx.fillRect(sx - 22 + i * 9, py, 3, 3);
  }
  ctx.restore();
}

export function renderKunaiMarker(
  ctx: CanvasRenderingContext2D,
  marker: KunaiMarker,
  camX: number,
  t: number
) {
  const sx = Math.floor(marker.x - camX);
  const sy = Math.floor(marker.y);
  const pulse = 1 + Math.sin(t * 10) * 0.15;

  ctx.save();
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(sx, sy + 2, 18 * pulse, 6 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#1e1b4b';
  ctx.fillRect(sx - 2, sy - 24, 4, 24);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(sx - 4, sy - 14, 8, 12);
  ctx.fillStyle = '#c084fc';
  ctx.fillRect(sx - 3, sy - 28, 6, 6);
  ctx.restore();
}

export function renderSubLog(ctx: CanvasRenderingContext2D, log: SubLog, camX: number) {
  const sx = Math.floor(log.x - camX);
  const sy = Math.floor(log.y - log.z);
  const alpha = Math.max(0, 1 - log.life / log.maxLife);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(sx, sy);
  ctx.rotate(log.rotation);
  ctx.fillStyle = '#78350f';
  ctx.fillRect(-14, -7, 28, 14);
  ctx.fillStyle = '#92400e';
  ctx.fillRect(-12, -5, 24, 4);
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(10, -6, 4, 12);
  ctx.restore();
}
