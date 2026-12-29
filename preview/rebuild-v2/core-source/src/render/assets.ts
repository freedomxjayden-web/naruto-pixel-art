// Asset loader for Nano Banana 16-bit pixel art + crisp procedural 16-bit pixel fallbacks

export type AssetKey =
  | 'naruto_combo_cutin'
  | 'sasuke_combo_cutin'
  | 'title_bg'
  | 'stage_final_valley'
  | 'naruto_portrait'
  | 'sasuke_portrait'
  | 'naruto_ult_cutin'
  | 'sasuke_ult_cutin'
  | 'summon_gamakichi'
  | 'summon_enma'
  | 'summon_panda';

const ASSET_FILES: Record<AssetKey, string[]> = {
  naruto_combo_cutin: ['./assets/final/naruto_combo_cutin.png'],
  sasuke_combo_cutin: ['./assets/final/sasuke_combo_cutin.png'],
  title_bg: ['./assets/title_bg.png', './assets/title_bg.jpg'],
  stage_final_valley: ['./assets/stage_final_valley.png', './assets/stage_final_valley.jpg'],
  naruto_portrait: ['./assets/final/naruto_portrait.png','./assets/polished/naruto_portrait.png', './assets/naruto_portrait.jpg'],
  sasuke_portrait: ['./assets/final/sasuke_portrait.png','./assets/polished/sasuke_portrait.png', './assets/sasuke_portrait.jpg'],
  naruto_ult_cutin: ['./assets/final/naruto_ult_cutin.png','./assets/polished/naruto_ult_cutin.png', './assets/naruto_ult_cutin.jpg'],
  sasuke_ult_cutin: ['./assets/final/sasuke_ult_cutin.png','./assets/polished/sasuke_ult_cutin.png', './assets/sasuke_ult_cutin.jpg'],
  summon_gamakichi: ['./assets/summon_gamakichi.png', './assets/summon_gamakichi.jpg'],
  summon_enma: ['./assets/summon_enma.png', './assets/summon_enma.jpg'],
  summon_panda: ['./assets/summon_panda.png', './assets/summon_panda.jpg'],
};

const loadedAssets: Partial<Record<AssetKey, HTMLImageElement | HTMLCanvasElement>> = {};
const assetDataUrls: Partial<Record<AssetKey, string>> = {};

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function makePixelCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function buildFallbackPixelArt(key: AssetKey): HTMLCanvasElement {
  switch (key) {
    case 'naruto_combo_cutin':
    case 'sasuke_combo_cutin':
    case 'naruto_portrait': {
      const [c, ctx] = makePixelCanvas(64, 64);
      // Golden Six Paths aura background
      const grad = ctx.createLinearGradient(0, 0, 64, 64);
      grad.addColorStop(0, '#451a03');
      grad.addColorStop(0.5, '#b45309');
      grad.addColorStop(1, '#fbbf24');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      // Aura pixels
      ctx.fillStyle = '#fde047';
      for (let i = 0; i < 18; i++) {
        ctx.fillRect((i * 11) % 60, (i * 17) % 58, 3, 3);
      }
      // Shoulders / Six Paths cloak
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(10, 46, 44, 18);
      ctx.fillStyle = '#111827';
      ctx.fillRect(18, 46, 28, 18);
      // Collar magatama dots
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(22, 49, 4, 4);
      ctx.fillRect(30, 50, 4, 4);
      ctx.fillRect(38, 49, 4, 4);
      // Face
      ctx.fillStyle = '#fde68a';
      ctx.fillRect(20, 20, 24, 24);
      // Spiky golden hair
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(16, 12, 32, 12);
      ctx.fillRect(12, 16, 8, 8);
      ctx.fillRect(44, 16, 8, 8);
      ctx.fillRect(20, 6, 6, 8);
      ctx.fillRect(30, 4, 6, 10);
      ctx.fillRect(40, 8, 6, 8);
      // Forehead protector
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(19, 19, 26, 6);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(24, 20, 16, 4);
      // Six Paths cross eyes
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(23, 28, 6, 4);
      ctx.fillRect(35, 28, 6, 4);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(25, 28, 3, 4);
      ctx.fillRect(37, 28, 3, 4);
      ctx.fillStyle = '#111827';
      ctx.fillRect(26, 29, 1, 2);
      ctx.fillRect(38, 29, 1, 2);
      // Whiskers
      ctx.fillStyle = '#92400e';
      ctx.fillRect(20, 34, 5, 1);
      ctx.fillRect(20, 36, 5, 1);
      ctx.fillRect(39, 34, 5, 1);
      ctx.fillRect(39, 36, 5, 1);
      // Confident smirk
      ctx.fillStyle = '#78350f';
      ctx.fillRect(28, 39, 9, 2);
      return c;
    }

    case 'sasuke_portrait': {
      const [c, ctx] = makePixelCanvas(64, 64);
      const grad = ctx.createLinearGradient(0, 0, 64, 64);
      grad.addColorStop(0, '#0f0728');
      grad.addColorStop(0.55, '#4c1d95');
      grad.addColorStop(1, '#a855f7');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      // Violet lightning sparks
      ctx.fillStyle = '#e9d5ff';
      ctx.fillRect(6, 10, 2, 12);
      ctx.fillRect(8, 20, 4, 2);
      ctx.fillRect(54, 14, 2, 14);
      // High collar dark cloak
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(10, 44, 44, 20);
      ctx.fillStyle = '#312e81';
      ctx.fillRect(14, 42, 8, 10);
      ctx.fillRect(42, 42, 8, 10);
      // Face
      ctx.fillStyle = '#f1e4d8';
      ctx.fillRect(20, 20, 24, 24);
      // Spiky raven hair
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(15, 10, 34, 14);
      ctx.fillRect(11, 14, 8, 14);
      ctx.fillRect(45, 14, 8, 14);
      ctx.fillRect(18, 6, 8, 8);
      ctx.fillRect(36, 6, 10, 8);
      // Bangs over forehead
      ctx.fillRect(22, 20, 4, 9);
      ctx.fillRect(38, 20, 4, 8);
      // Left eye: Rinnegan (purple) | Right eye: Sharingan (crimson)
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(23, 29, 6, 4);
      ctx.fillRect(35, 29, 6, 4);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(25, 29, 3, 4);
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(36, 29, 4, 4);
      ctx.fillStyle = '#111827';
      ctx.fillRect(26, 30, 1, 2);
      ctx.fillRect(37, 30, 2, 2);
      // Serious mouth
      ctx.fillStyle = '#475569';
      ctx.fillRect(28, 39, 8, 2);
      return c;
    }

    case 'naruto_ult_cutin': {
      const [c, ctx] = makePixelCanvas(240, 96);
      const grad = ctx.createLinearGradient(0, 0, 240, 0);
      grad.addColorStop(0, '#451a03');
      grad.addColorStop(0.5, '#ea580c');
      grad.addColorStop(1, '#facc15');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 240, 96);
      // Speed lines
      ctx.fillStyle = 'rgba(255,255,255,0.28)';
      for (let y = 4; y < 96; y += 8) {
        ctx.fillRect((y * 7) % 80, y, 160, 2);
      }
      // Twin massive Rasenshuriken orbs
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(178, 48, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(178, 48, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(62, 52, 28, 0, Math.PI * 2);
      ctx.fill();
      // Truth-seeking orbs arc
      ctx.fillStyle = '#0f172a';
      for (let i = 0; i < 6; i++) {
        const a = -0.8 + i * 0.32;
        ctx.fillRect(118 + Math.cos(a) * 38, 46 + Math.sin(a) * 34, 6, 6);
      }
      // Golden Six Paths Naruto torso
      ctx.fillStyle = '#fde047';
      ctx.fillRect(98, 26, 36, 70);
      ctx.fillStyle = '#111827';
      ctx.fillRect(108, 46, 16, 50);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(100, 12, 32, 18);
      return c;
    }

    case 'sasuke_ult_cutin': {
      const [c, ctx] = makePixelCanvas(240, 96);
      const grad = ctx.createLinearGradient(0, 0, 240, 0);
      grad.addColorStop(0, '#090418');
      grad.addColorStop(0.5, '#581c87');
      grad.addColorStop(1, '#3b82f6');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 240, 96);
      // Lightning speed lines
      ctx.fillStyle = 'rgba(216, 180, 254, 0.35)';
      for (let y = 6; y < 96; y += 9) {
        ctx.fillRect((y * 5) % 60, y, 180, 2);
      }
      // Spectral Susanoo wings & bow
      ctx.fillStyle = 'rgba(168, 85, 247, 0.7)';
      ctx.fillRect(72, 12, 92, 76);
      // Blazing Indra's Arrow
      ctx.fillStyle = '#93c5fd';
      ctx.fillRect(18, 44, 206, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(24, 46, 194, 4);
      // Rinnegan close-up eye glow
      ctx.fillStyle = '#c084fc';
      ctx.beginPath();
      ctx.arc(120, 46, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e1b4b';
      ctx.lineWidth = 2;
      for (const r of [6, 12, 18]) {
        ctx.beginPath();
        ctx.arc(120, 46, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      return c;
    }

    case 'summon_gamakichi': {
      // Detailed 16-bit pixel art Gamakichi warrior toad cut-in
      const [c, ctx] = makePixelCanvas(240, 96);
      const grad = ctx.createLinearGradient(0, 0, 240, 0);
      grad.addColorStop(0, '#082f49');
      grad.addColorStop(0.5, '#0284c7');
      grad.addColorStop(1, '#38bdf8');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 240, 96);
      // Dynamic anime water speed lines
      ctx.fillStyle = 'rgba(224,242,254,0.35)';
      for (let y = 4; y < 96; y += 7) ctx.fillRect((y * 9) % 70, y, 165, 2);
      // Giant Water Jet blast to the right
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(130, 38, 110, 24);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(134, 44, 106, 10);
      // Gamakichi warrior toad body (orange-red with purple face markings & dark blue vest)
      ctx.fillStyle = '#c2410c';
      ctx.fillRect(66, 20, 74, 62);
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(70, 14, 66, 42);
      // Purple markings
      ctx.fillStyle = '#7e22ce';
      ctx.fillRect(72, 28, 12, 18);
      ctx.fillRect(120, 28, 12, 18);
      // Fierce golden toad eyes
      ctx.fillStyle = '#fde047';
      ctx.fillRect(82, 20, 16, 12);
      ctx.fillRect(108, 20, 16, 12);
      ctx.fillStyle = '#09090b';
      ctx.fillRect(84, 24, 12, 4);
      ctx.fillRect(110, 24, 12, 4);
      // Dark blue shinobi vest
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(68, 56, 70, 36);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(88, 56, 28, 36);
      return c;
    }

    case 'summon_enma': {
      const [c, ctx] = makePixelCanvas(220, 84);
      ctx.fillStyle = '#450a0a';
      ctx.fillRect(0, 0, 220, 84);
      ctx.fillStyle = '#f97316';
      for (let i = 0; i < 10; i++) ctx.fillRect(i * 22, 8 + (i % 4) * 18, 60, 3);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(84, 14, 52, 56);
      ctx.fillStyle = '#111827';
      ctx.fillRect(16, 38, 188, 10);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(16, 38, 18, 10);
      ctx.fillRect(186, 38, 18, 10);
      return c;
    }

    case 'summon_panda': {
      const [c, ctx] = makePixelCanvas(220, 84);
      ctx.fillStyle = '#422006';
      ctx.fillRect(0, 0, 220, 84);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(110, 44, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(84, 16, 52, 52);
      ctx.fillStyle = '#111827';
      ctx.fillRect(80, 12, 14, 14);
      ctx.fillRect(126, 12, 14, 14);
      ctx.fillRect(92, 30, 10, 10);
      ctx.fillRect(118, 30, 10, 10);
      return c;
    }

    case 'title_bg':
    case 'stage_final_valley': {
      // Rich 16-bit Final Valley pixel panorama
      const [c, ctx] = makePixelCanvas(320, 180);
      const sky = ctx.createLinearGradient(0, 0, 0, 115);
      sky.addColorStop(0, '#0f172a');
      sky.addColorStop(0.55, '#1e293b');
      sky.addColorStop(1, '#334155');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, 320, 115);

      // Storm clouds
      ctx.fillStyle = '#1e1b4b';
      ctx.fillRect(0, 10, 120, 20);
      ctx.fillRect(180, 14, 140, 24);
      ctx.fillStyle = '#475569';
      ctx.fillRect(28, 22, 95, 10);
      ctx.fillRect(195, 26, 105, 10);

      // Distant canyon cliffs
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, 56, 115, 65);
      ctx.fillRect(205, 56, 115, 65);

      // Waterfall in center
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(115, 56, 90, 66);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(126, 56, 14, 66);
      ctx.fillRect(154, 56, 18, 66);
      ctx.fillRect(184, 56, 10, 66);

      // Left Statue (Hashirama)
      ctx.fillStyle = '#475569';
      ctx.fillRect(36, 26, 46, 92);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(42, 30, 34, 24);
      ctx.fillRect(40, 58, 38, 42);
      ctx.fillStyle = '#334155';
      ctx.fillRect(72, 48, 18, 14); // hand seal

      // Right Statue (Madara)
      ctx.fillStyle = '#475569';
      ctx.fillRect(238, 26, 46, 92);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(244, 30, 34, 24);
      ctx.fillRect(242, 58, 38, 42);
      ctx.fillStyle = '#334155';
      ctx.fillRect(230, 48, 18, 14);

      // Shallow reflective water battle arena floor
      const water = ctx.createLinearGradient(0, 115, 0, 180);
      water.addColorStop(0, '#0c4a6e');
      water.addColorStop(0.5, '#0e7490');
      water.addColorStop(1, '#164e63');
      ctx.fillStyle = water;
      ctx.fillRect(0, 115, 320, 65);

      // Waterfall mist & shoreline highlights
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(108, 114, 104, 5);
      ctx.fillStyle = 'rgba(224,242,254,0.35)';
      ctx.fillRect(20, 134, 90, 2);
      ctx.fillRect(200, 148, 95, 2);
      ctx.fillRect(110, 162, 110, 2);

      if (key === 'title_bg') {
        // Golden vs Violet dramatic glow on title cover
        const g1 = ctx.createRadialGradient(75, 115, 8, 75, 115, 95);
        g1.addColorStop(0, 'rgba(251,191,36,0.55)');
        g1.addColorStop(1, 'rgba(251,191,36,0)');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, 170, 180);

        const g2 = ctx.createRadialGradient(245, 115, 8, 245, 115, 95);
        g2.addColorStop(0, 'rgba(168,85,247,0.55)');
        g2.addColorStop(1, 'rgba(168,85,247,0)');
        ctx.fillStyle = g2;
        ctx.fillRect(150, 0, 170, 180);
      }

      return c;
    }
  }
}

export async function preloadAllAssets(): Promise<void> {
  const keys = Object.keys(ASSET_FILES) as AssetKey[];
  await Promise.all(
    keys.map(async (key) => {
      for (const path of ASSET_FILES[key]) {
        const img = await loadImage(path);
        if (img) {
          loadedAssets[key] = img;
          assetDataUrls[key] = path;
          return;
        }
      }
      const fallback = buildFallbackPixelArt(key);
      loadedAssets[key] = fallback;
      assetDataUrls[key] = fallback.toDataURL();
    })
  );
}

export function getAsset(key: AssetKey): HTMLImageElement | HTMLCanvasElement {
  if (!loadedAssets[key]) {
    loadedAssets[key] = buildFallbackPixelArt(key);
  }
  return loadedAssets[key]!;
}

export function getAssetUrl(key: AssetKey): string {
  if (!assetDataUrls[key]) {
    const fallback = buildFallbackPixelArt(key);
    loadedAssets[key] = fallback;
    assetDataUrls[key] = fallback.toDataURL();
  }
  return assetDataUrls[key]!;
}
