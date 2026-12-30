import { ARENA_WIDTH, BattleState, VIEW_HEIGHT, VIEW_WIDTH } from '../engine/types';
import { getAsset } from './assets';

export function renderStage(ctx: CanvasRenderingContext2D, state: BattleState) {
  const camX = Math.floor(state.cameraX);
  const t = state.timeElapsed;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Draw the Nano Banana 16-bit Final Valley panorama
  const stageImg = getAsset('stage_final_valley');
  ctx.drawImage(stageImg, -camX, 0, ARENA_WIDTH, VIEW_HEIGHT);
  if(state.config.corePreview){
    // Local atmospheric grading: keep the original panorama, lower distant
    // statue contrast before foreground fighters are drawn.
    const haze=ctx.createLinearGradient(0,65,0,385);
    haze.addColorStop(0,'rgba(101,128,151,0.12)');
    haze.addColorStop(.7,'rgba(126,153,166,0.27)');
    haze.addColorStop(1,'rgba(126,153,166,0)');
    ctx.fillStyle=haze;ctx.fillRect(0,65,VIEW_WIDTH,320);
  }

  // Subtle fighting-game readability vignette
  const vGrad = ctx.createLinearGradient(0, 0, 0, VIEW_HEIGHT);
  vGrad.addColorStop(0, 'rgba(8, 12, 26, 0.22)');
  vGrad.addColorStop(0.55, 'rgba(8, 12, 26, 0.03)');
  vGrad.addColorStop(1, 'rgba(4, 10, 22, 0.26)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

  // Fine organic pixel waterfall spray sparkles (NO rectangular blocks!)
  const wfCenter = 550 - camX;
  for (let i = 0; i < 24; i++) {
    const px = wfCenter - 110 + ((i * 29 + Math.sin(t * 2 + i) * 8) % 230);
    const py = 190 + (((t * (95 + (i % 4) * 25) + i * 27) % 145) | 0);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(186,230,253,0.32)';
    ctx.fillRect(Math.floor(px), Math.floor(py), 2, 6);
  }

  // Fine rising mist pixel dots at waterfall base
  for (let i = 0; i < 18; i++) {
    const mx = wfCenter - 120 + i * 14 + Math.sin(t * 3 + i) * 5;
    const my = 338 - ((t * 24 + i * 11) % 22);
    ctx.fillStyle = 'rgba(224, 242, 254, 0.26)';
    ctx.fillRect(Math.floor(mx), Math.floor(my), 3, 3);
  }

  // Subtle shimmering water glints on the battleground water surface
  ctx.fillStyle = 'rgba(224, 242, 254, 0.14)';
  for (let row = 0; row < 6; row++) {
    const ry = 370 + row * 28;
    const shift = ((t * (14 + row * 3) + row * 92) % 260) - 40;
    for (let x = -camX + shift; x < VIEW_WIDTH + 60; x += 260) {
      ctx.fillRect(Math.floor(x), ry, 18 + row * 3, 2);
      ctx.fillRect(Math.floor(x + 28), ry + 2, 8, 2);
    }
  }

  // Occasional dramatic storm lightning flash
  const lightningCycle = t % 11.0;
  if (lightningCycle > 10.65 && lightningCycle < 10.8) {
    ctx.fillStyle = 'rgba(224, 231, 255, 0.18)';
    ctx.fillRect(0, 0, VIEW_WIDTH, 325);
  }

  ctx.restore();
}
