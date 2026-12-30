import { BattleState, Projectile, VIEW_HEIGHT, VIEW_WIDTH } from '../engine/types';
import { AssetKey, getAsset } from './assets';
import { drawAnchoredFrame, getCharacterSprites } from './spriteSheet';
import { drawEnergyFrame, drawProjectileStudy } from './moveArt';
import { drawCoreEffect } from './coreEffects';

function drawPixelDisc(ctx: CanvasRenderingContext2D, r: number, color: string, step = 4) {
  ctx.fillStyle = color;
  for (let y = -r; y <= r; y += step) {
    const span = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
    ctx.fillRect(-span, y, span * 2, step);
  }
}

function drawPixelShuriken(
  ctx: CanvasRenderingContext2D,
  r: number,
  rot: number,
  outerColor: string,
  coreColor: string
) {
  // Multi-layered spinning pixel energy blades (authentic 16-bit look!)
  ctx.save();
  ctx.rotate(rot);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = outerColor;
    ctx.fillRect(6, -10, r * 0.85, 8);
    ctx.fillRect(14, -14, r * 0.65, 6);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(10, -7, r * 0.55, 3);
  }
  ctx.restore();

  // Pulsing pixel vortex core
  drawPixelDisc(ctx, Math.round(r * 0.44), outerColor, 4);
  drawPixelDisc(ctx, Math.round(r * 0.3), coreColor, 4);
  drawPixelDisc(ctx, Math.round(r * 0.16), '#ffffff', 3);

  // Orbiting energy sparks
  ctx.fillStyle = '#fef08a';
  for (let i = 0; i < 6; i++) {
    const a = rot * 1.4 + (i * Math.PI) / 3;
    ctx.fillRect(Math.round(Math.cos(a) * r * 0.85), Math.round(Math.sin(a) * r * 0.85), 4, 4);
  }
}

export function renderProjectile(ctx: CanvasRenderingContext2D, p: Projectile, camX: number) {
  const sx = Math.floor(p.x - camX);
  const sy = Math.floor(p.y - p.z);

  ctx.save();
  ctx.translate(sx, sy);
  ctx.imageSmoothingEnabled = false;

  if(p.id.startsWith('core_projectile_')){
    const dark=p.kind==='super_bijuu_shuriken';
    drawCoreEffect(ctx,dark?'bijuu':'lava',(p.life*16)%4,0,0,p.visualWidth??p.radiusX*2.8);
    ctx.restore();return;
  }

  if (drawProjectileStudy(ctx, p)) {
    ctx.restore();
    return;
  }

  switch (p.kind) {
    case 'truth_rod': {
      ctx.scale(p.facing, 1);
      ctx.fillStyle = 'rgba(251,191,36,0.35)';
      ctx.fillRect(-38, -7, 74, 14);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-34, -4, 68, 8);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(24, -6, 12, 12);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-28, -1, 52, 2);
      break;
    }

    case 'lava_shuriken':
    case 'super_bijuu_shuriken':
    case 'giant_rasenshuriken': {
      const r = p.kind === 'giant_rasenshuriken' ? 76 : 46;
      drawPixelShuriken(ctx, r, p.rotation, p.color, p.secondaryColor ?? '#fde047');
      break;
    }

    case 'magnet_rasengan': {
      const r = 36 + Math.round(Math.sin(p.life * 24) * 3);
      drawPixelDisc(ctx, r, '#facc15', 4);
      drawPixelDisc(ctx, Math.round(r * 0.65), '#fef08a', 4);
      // Shukaku black curse-mark pixel rings!
      ctx.fillStyle = '#0f172a';
      for (let i = 0; i < 8; i++) {
        const a = p.rotation + (i * Math.PI) / 4;
        ctx.fillRect(Math.round(Math.cos(a) * r * 0.72) - 3, Math.round(Math.sin(a) * r * 0.72) - 3, 6, 6);
      }
      break;
    }

    case 'shadow_clone_dash': {
      ctx.scale(p.facing, 1);
      const sprites = getCharacterSprites('naruto');
      const runFrames = sprites?.move;
      const frame = runFrames ? runFrames[Math.floor(p.life * 16) % runFrames.length] : null;
      if (frame) {
        ctx.globalAlpha = 0.85;
        ctx.filter = 'brightness(1.3) drop-shadow(0 0 6px #fde047)';
        drawAnchoredFrame(ctx, frame, 92, 24);
      }
      drawPixelDisc(ctx, 13, '#38bdf8', 3);
      break;
    }

    case 'bijuu_bomb':
    case 'chibaku_tensei': {
      const isChibaku = p.kind === 'chibaku_tensei';
      const r = isChibaku ? 46 + Math.round(Math.sin(p.life * 16) * 4) : 40;
      drawPixelDisc(ctx, r + 10, isChibaku ? 'rgba(168,85,247,0.38)' : 'rgba(251,191,36,0.38)', 4);
      drawPixelDisc(ctx, r, '#09090b', 4);
      // Orbiting pixel boulders / energy chunks
      for (let i = 0; i < 8; i++) {
        const a = p.rotation * 0.7 + (i * Math.PI) / 4;
        const dist = r + 14 + (i % 2) * 12;
        ctx.fillStyle = isChibaku ? (i % 2 === 0 ? '#64748b' : '#c084fc') : '#fbbf24';
        ctx.fillRect(Math.round(Math.cos(a) * dist) - 5, Math.round(Math.sin(a) * dist) - 5, 10, 10);
      }
      break;
    }

    case 'chidori_spear': {
      ctx.scale(p.facing, 1);
      const len = p.radiusX * 1.9;
      ctx.fillStyle = 'rgba(56,189,248,0.4)';
      ctx.fillRect(-len / 2, -10, len, 20);
      ctx.fillStyle = '#60a5fa';
      ctx.fillRect(-len / 2, -4, len, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-len / 2, -2, len, 4);
      // Pixel lightning zig-zags
      ctx.fillStyle = '#e0f2fe';
      for (let x = -len / 2; x <= len / 2; x += 14) {
        const dy = Math.round(Math.sin(p.life * 60 + x) * 12);
        ctx.fillRect(x, dy - 2, 8, 4);
      }
      break;
    }

    case 'chidori_stream': {
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6 + p.life * 12;
        const dist = 35 + ((i * 23 + p.life * 160) % 85);
        ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#ffffff';
        ctx.fillRect(Math.round(Math.cos(a) * dist) - 4, Math.round(Math.sin(a) * dist * 0.5) - 4, 8, 8);
      }
      break;
    }

    case 'susanoo_arrow':
    case 'indras_arrow': {
      ctx.scale(p.facing, 1);
      const isUlt = p.kind === 'indras_arrow';
      const len = isUlt ? 240 : 96;
      const thick = isUlt ? 20 : 10;
      // Layered pixel lightning arrow shaft
      ctx.fillStyle = isUlt ? 'rgba(168,85,247,0.45)' : 'rgba(192,132,252,0.4)';
      ctx.fillRect(-len / 2, -thick, len, thick * 2);
      ctx.fillStyle = isUlt ? '#60a5fa' : '#a855f7';
      ctx.fillRect(-len / 2, -thick / 2, len, thick);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-len / 2, -3, len, 6);
      // Pixel lightning crackling branches
      ctx.fillStyle = '#e0f2fe';
      for (let x = -len / 2; x < len / 2; x += 16) {
        ctx.fillRect(x, Math.round(Math.sin(p.life * 55 + x) * thick), 10, 4);
      }
      // Sharp pixel arrowhead
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(len / 2, -thick, 10, thick * 2);
      ctx.fillRect(len / 2 + 10, -thick * 0.5, 10, thick);
      ctx.fillRect(len / 2 + 20, -4, 10, 8);
      break;
    }

    case 'black_flame': {
      // Flickering organic pixel Amaterasu fire cluster (replaces 5 vertical bars!)
      for (let i = -3; i <= 3; i++) {
        const fx = i * 16;
        const flick = Math.round(Math.sin(p.life * 24 + i * 1.9) * 6);
        const h = 22 + (3 - Math.abs(i)) * 6 + flick;
        ctx.fillStyle = '#7e22ce';
        ctx.fillRect(fx - 8, -h - 4, 16, h + 6);
        ctx.fillStyle = '#09090b';
        ctx.fillRect(fx - 6, -h, 12, h + 2);
        ctx.fillStyle = '#e9d5ff';
        ctx.fillRect(fx - 3, -h - 6, 6, 4);
      }
      break;
    }

    case 'qixuan_vortex': {
      for (let i = 0; i < 6; i++) {
        const yOff = -i * 18;
        const w = 44 + i * 14 + Math.round(Math.sin(p.life * 22 + i) * 8);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(56,189,248,0.68)' : 'rgba(224,242,254,0.65)';
        ctx.fillRect(-w, yOff, w * 2, 6);
      }
      break;
    }

    case 'lightning_bolt': {
      ctx.fillStyle = 'rgba(96, 165, 250, 0.35)';
      ctx.fillRect(-26, -340, 52, 360);
      ctx.fillStyle = '#ffffff';
      for (let y = -340; y < 16; y += 22) {
        const j = Math.round(Math.sin(p.life * 70 + y) * 10);
        ctx.fillRect(j - 7, y, 14, 24);
      }
      break;
    }

    case 'gamakichi_water': {
      ctx.scale(p.facing, 1);
      // Swirling pixel water cannon wave
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(-56, -20, 112, 40);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-48, -14, 96, 22);
      ctx.fillStyle = '#e0f2fe';
      for (let x = -48; x < 48; x += 16) {
        ctx.fillRect(x, -10 + Math.round(Math.sin(p.life * 30 + x) * 6), 12, 6);
      }
      break;
    }

    case 'enma_sweep': {
      // Spinning pixel Adamantine Staff + crimson-gold whirlwind trails
      ctx.rotate(p.life * 16);
      ctx.fillStyle = 'rgba(249,115,22,0.4)';
      drawPixelDisc(ctx, 88, 'rgba(249,115,22,0.28)', 6);
      ctx.fillStyle = '#111827';
      ctx.fillRect(-94, -8, 188, 16);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-94, -9, 24, 18);
      ctx.fillRect(70, -9, 24, 18);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-70, -2, 140, 4);
      break;
    }

    case 'panda_smash': {
      const dropZ = Math.max(0, (0.24 - p.life) * 820);
      ctx.translate(0, -dropZ);
      drawPixelDisc(ctx, 52, 'rgba(250,204,21,0.35)', 6);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-38, -62, 76, 66);
      ctx.fillStyle = '#111827';
      ctx.fillRect(-42, -68, 18, 18);
      ctx.fillRect(24, -68, 18, 18);
      ctx.fillRect(-26, -46, 14, 12);
      ctx.fillRect(12, -46, 14, 12);
      break;
    }
  }

  ctx.restore();
}

export function renderParticlesAndOverlay(ctx: CanvasRenderingContext2D, state: BattleState) {
  const camX = Math.floor(state.cameraX);

  // 1. Particles
  for (const pt of state.particles) {
    const sx = Math.floor(pt.x - camX);
    const sy = Math.floor(pt.y - pt.z);
    const ratio = 1 - pt.life / pt.maxLife;

    ctx.save();
    ctx.globalAlpha = Math.max(0, ratio * pt.alpha);
    if(pt.kind==='core_bijuu_burst'||pt.kind==='core_lava_burst'){
      const progress=pt.life/pt.maxLife,size=pt.size*(1+progress*.65);
      drawCoreEffect(ctx,pt.kind==='core_bijuu_burst'?'bijuu':'lava',progress*12%4,sx,sy,size);
      if(progress>.3)drawCoreEffect(ctx,'impact',Math.min(3,(progress-.3)*5),sx,sy,size*1.15);
    } else if(pt.kind==='core_impact'||pt.kind==='core_steam'){
      drawCoreEffect(ctx,pt.kind==='core_impact'?'impact':'steam',pt.life/pt.maxLife*4,sx,sy,pt.size,pt.size);
    } else if(state.config.corePreview){
      // Legacy summon/scroll particles also use the bitmap burst in this preview.
      drawCoreEffect(ctx,pt.kind==='smoke'?'steam':'impact',pt.life/pt.maxLife*4,sx,sy,Math.max(12,pt.size*2));
    } else if (pt.kind === 'ring') {
      const violet = pt.color === '#a855f7' || pt.color === '#c084fc';
      if (violet || pt.color === '#38bdf8' || pt.color === '#60a5fa') {
        drawEnergyFrame(ctx, violet ? 'chidori_impact' : 'rasengan_impact',
          (pt.life / pt.maxLife) * 8, sx, sy, 94, 94);
      }
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = 4 * ratio;
      ctx.beginPath();
      ctx.arc(sx, sy, pt.size, 0, Math.PI * 2);
      ctx.stroke();
    } else if (pt.kind === 'slash') {
      ctx.translate(sx, sy);
      ctx.rotate(pt.angle ?? 0);
      ctx.fillStyle = pt.color;
      ctx.fillRect(-pt.size, -3, pt.size * 2, 6);
    } else {
      ctx.fillStyle = pt.color;
      ctx.fillRect(sx - pt.size / 2, sy - pt.size / 2, pt.size, pt.size);
    }
    ctx.restore();
  }

  // 2. Debug Hitboxes
  if (state.practice.showHitboxes) {
    for (const hb of state.debugHitboxes) {
      const sx = Math.floor(hb.x - camX);
      const sy = Math.floor(hb.y - hb.z);
      ctx.save();
      ctx.strokeStyle = hb.color;
      ctx.fillStyle = hb.color + '33';
      ctx.lineWidth = 2;
      ctx.fillRect(sx - hb.rx, sy - hb.rz, hb.rx * 2, hb.rz * 2);
      ctx.strokeRect(sx - hb.rx, sy - hb.rz, hb.rx * 2, hb.rz * 2);
      ctx.restore();
    }
  }

  // 3. High-contrast Overshoot-Pop Damage Numbers & Skill Tags!
  for (const d of state.damageNumbers) {
    if(!d.isTag)continue;
    const sx = Math.floor(d.x - camX);
    const sy = Math.floor(d.y - d.z);
    const t = d.life / d.maxLife;
    const alpha = t > 0.72 ? Math.max(0, 1 - (t - 0.72) / 0.28) : 1;
    // Elastic pop-in scale
    const pop = t < 0.14 ? 0.65 + (t / 0.14) * 0.55 : t < 0.26 ? 1.2 - ((t - 0.14) / 0.12) * 0.2 : 1.0;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${Math.round((d.isTag ? 19 : 20) * d.scale * pop)}px "Noto Sans TC", "Silkscreen", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#020617';
    ctx.lineWidth = 5;
    ctx.strokeText(d.text, sx, sy);
    ctx.fillStyle = d.color;
    ctx.fillText(d.text, sx, sy);
    ctx.restore();
  }

  // 4. Studio Pierrot 2-Frame Manga Impact Frame (high-contrast radial speed lines on heavy hits!)
  if (state.impactFrameTimer > 0 && !state.config.corePreview) {
    const fx = Math.floor(state.impactFrameX - camX);
    const fy = Math.floor(state.impactFrameY);
    const isInkPhase = state.impactFrameTimer > 0.024;
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.fillStyle = isInkPhase ? '#020617' : '#ffffff';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = isInkPhase ? '#ffffff' : '#020617';
    ctx.lineWidth = 3;
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI * 2) / 24 + state.impactFrameTimer * 8;
      ctx.beginPath();
      ctx.moveTo(fx + Math.cos(a) * 54, fy + Math.sin(a) * 54);
      ctx.lineTo(fx + Math.cos(a) * 520, fy + Math.sin(a) * 520);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4b. Screen Flash
  if (state.flashAlpha > 0) {
    ctx.save();
    ctx.globalAlpha = state.flashAlpha;
    ctx.fillStyle = state.flashColor;
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.restore();
  }

  // 5. Ultimate / Summon Cut-in Banner
  if (state.cutin) {
    renderCutinBanner(ctx, state);
  } else {
    // 6. Combo Counter (hidden cleanly while Cut-in plays so zero overlap!)
    if (state.p1.hitCount >= 2) {
      drawComboCounter(ctx, state.p1.hitCount, VIEW_WIDTH * 0.3, 148, '#fbbf24', 'center');
      ctx.font='bold 14px sans-serif';ctx.textAlign='center';ctx.fillStyle='#ffe9ac';ctx.fillText(`${state.p1.comboDamage} DAMAGE`,VIEW_WIDTH*.3,193);
    }
    if (state.p2.hitCount >= 2) {
      drawComboCounter(ctx, state.p2.hitCount, VIEW_WIDTH * 0.7, 148, '#c084fc', 'center');
      ctx.font='bold 14px sans-serif';ctx.textAlign='center';ctx.fillStyle='#e1d2ff';ctx.fillText(`${state.p2.comboDamage} DAMAGE`,VIEW_WIDTH*.7,193);
    }
  }

  // 7. Round Intro / KO Banner
  if (state.phase === 'intro') {
    const label = state.phaseTimer > 0.55 ? `ROUND ${state.roundNumber}` : '決鬥開始!';
    drawCenterBanner(ctx, label, state.phaseTimer > 0.55 ? '#f8fafc' : '#fbbf24');
  } else if (state.phase === 'round_over') {
    const label = state.roundTimer <= 0 ? 'TIME UP!' : 'K.O.!';
    drawCenterBanner(ctx, label, '#ef4444');
  }
}

function renderCutinBanner(ctx: CanvasRenderingContext2D, state: BattleState) {
  const c = state.cutin!;
  const progress = c.life / c.maxLife;
  const slideIn = Math.min(1, c.life / 0.14);
  const fadeOut = progress > 0.78 ? Math.max(0, 1 - (progress - 0.78) / 0.22) : 1;

  const bandH = c.isUltimate ? 168 : 118;
  const bandY = c.isUltimate ? 168 : 118;

  ctx.save();
  ctx.globalAlpha = fadeOut;

  if (c.isUltimate) {
    ctx.fillStyle = 'rgba(2, 6, 23, 0.65)';
    ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  }

  const offsetX = (1 - slideIn) * (c.side === 'left' ? -VIEW_WIDTH : VIEW_WIDTH);
  ctx.translate(offsetX, 0);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, bandY + 14);
  ctx.lineTo(VIEW_WIDTH, bandY - 14);
  ctx.lineTo(VIEW_WIDTH, bandY + bandH - 14);
  ctx.lineTo(0, bandY + bandH + 14);
  ctx.closePath();
  ctx.clip();

  ctx.imageSmoothingEnabled = false;
  const art = getAsset(c.assetKey as AssetKey);
  // Keep the painting's aspect ratio. The former stretch flattened faces.
  const sourceW = art.width;
  const sourceH = art.height;
  const scale = Math.max(VIEW_WIDTH / sourceW, (bandH + 48) / sourceH);
  const drawW = sourceW * scale;
  const drawH = sourceH * scale;
  ctx.drawImage(art, (VIEW_WIDTH - drawW) / 2, bandY + bandH / 2 - drawH / 2, drawW, drawH);

  const g = ctx.createLinearGradient(0, bandY, VIEW_WIDTH, bandY);
  if (c.side === 'left') {
    g.addColorStop(0, 'rgba(2, 6, 23, 0.85)');
    g.addColorStop(0.5, 'rgba(2, 6, 23, 0.2)');
    g.addColorStop(1, 'rgba(2, 6, 23, 0.45)');
  } else {
    g.addColorStop(0, 'rgba(2, 6, 23, 0.45)');
    g.addColorStop(0.5, 'rgba(2, 6, 23, 0.2)');
    g.addColorStop(1, 'rgba(2, 6, 23, 0.85)');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, bandY - 20, VIEW_WIDTH, bandH + 40);
  ctx.restore();

  ctx.strokeStyle = c.accentColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, bandY + 14);
  ctx.lineTo(VIEW_WIDTH, bandY - 14);
  ctx.moveTo(0, bandY + bandH + 14);
  ctx.lineTo(VIEW_WIDTH, bandY + bandH - 14);
  ctx.stroke();

  const tx = c.side === 'left' ? 42 : VIEW_WIDTH - 42;
  ctx.textAlign = c.side === 'left' ? 'left' : 'right';
  ctx.font = `900 ${c.isUltimate ? 34 : 26}px "Noto Sans TC", sans-serif`;
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 6;
  ctx.strokeText(c.title, tx, bandY + bandH * 0.56);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(c.title, tx, bandY + bandH * 0.56);

  ctx.font = '700 13px "Silkscreen", "Noto Sans TC", sans-serif';
  ctx.fillStyle = c.accentColor;
  ctx.fillText(c.subtitle, tx, bandY + bandH * 0.56 + 24);

  ctx.restore();
}

function drawComboCounter(
  ctx: CanvasRenderingContext2D,
  hits: number,
  x: number,
  y: number,
  color: string,
  align: CanvasTextAlign
) {
  ctx.save();
  ctx.textAlign = align;
  ctx.font = '900 40px "Silkscreen", sans-serif';
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 6;
  ctx.strokeText(`${hits}`, x, y);
  ctx.fillStyle = color;
  ctx.fillText(`${hits}`, x, y);

  ctx.font = '900 13px "Silkscreen", "Noto Sans TC", sans-serif';
  ctx.strokeText('HITS!', x, y + 18);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('HITS!', x, y + 18);
  ctx.restore();
}

function drawCenterBanner(ctx: CanvasRenderingContext2D, text: string, color: string) {
  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.55)';
  ctx.fillRect(0, VIEW_HEIGHT * 0.42 - 36, VIEW_WIDTH, 76);
  ctx.font = '900 46px "Noto Sans TC", "Silkscreen", sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = '#020617';
  ctx.lineWidth = 8;
  ctx.strokeText(text, VIEW_WIDTH / 2, VIEW_HEIGHT * 0.42 + 16);
  ctx.fillStyle = color;
  ctx.fillText(text, VIEW_WIDTH / 2, VIEW_HEIGHT * 0.42 + 16);
  ctx.restore();
}
