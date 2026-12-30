// Sprite Sheet Loader with automatic chroma-key transparency, despeckling & 5-frame-per-move support

export interface SpriteFrame {
  canvas: HTMLCanvasElement;
  w: number;
  h: number;
  anchorX: number;
  anchorY: number;
  // Body scale is independent of weapons, aura and the transparent atlas cell.
  bodyHeight?: number;
}

export interface CharacterSpriteSet {
  idle: SpriteFrame[];
  turn?: SpriteFrame[];
  rebuiltClips?: string[];
  move: SpriteFrame[];
  // Per-hit 5-frame normal attack sequences (1A..5A)!
  a1: SpriteFrame[];
  a2: SpriteFrame[];
  a3: SpriteFrame[];
  a4: SpriteFrame[];
  a5: SpriteFrame[];
  skill1: SpriteFrame[];
  skill2: SpriteFrame[];
  subskill: SpriteFrame[];
  ultimate: SpriteFrame[];
  hitstun: SpriteFrame[];
  launched: SpriteFrame[];
  knockdown: SpriteFrame[];
  wakeup: SpriteFrame[];
  hasBakedSmears: boolean; // True when loaded from high-tension 5-frame-per-move pack!
}

const spriteSets: Partial<Record<'naruto' | 'sasuke', CharacterSpriteSet>> = {};

/** Shared by fighters, reflections and clones: never scale by effect bounds. */
export function drawAnchoredFrame(
  ctx: CanvasRenderingContext2D, frame: SpriteFrame, height = 104, offsetY = 0
) {
  const scale = height / Math.max(1, frame.bodyHeight ?? frame.h);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(frame.canvas, -Math.round(frame.anchorX * scale),
    offsetY - Math.round(frame.anchorY * scale),
    Math.round(frame.w * scale), Math.round(frame.h * scale));
}

async function loadPolishedSprites(charId: 'naruto' | 'sasuke'): Promise<CharacterSpriteSet | null> {
  try {
    const response = await fetch(`./assets/polished/${charId}_atlas.json`);
    if (!response.ok) return null;
    const meta = await response.json() as {
      version: number; cellWidth: number; cellHeight: number;
      anchorX: number; anchorY: number; bodyHeight: number;
      clips: Record<string, number>;
    };
    if (meta.version !== 1 || meta.cellWidth <= 0 || meta.cellHeight <= 0) return null;
    const sheet = await loadImage(`./assets/polished/${charId}_atlas.png`);
    if (!sheet) return null;
    const names = ['idle', 'move', 'a1', 'a2', 'a3', 'a4', 'a5', 'skill1', 'skill2',
      'subskill', 'ultimate', 'hitstun', 'launched', 'knockdown', 'wakeup'] as const;
    const result = { hasBakedSmears: true } as CharacterSpriteSet;
    for (const name of names) {
      const row = meta.clips[name];
      if (!Number.isInteger(row) || row < 0 || (row + 1) * meta.cellHeight > sheet.height ||
        sheet.width < meta.cellWidth * 5) return null;
      result[name] = Array.from({ length: 5 }, (_, col) => {
        const canvas = document.createElement('canvas');
        canvas.width = meta.cellWidth;
        canvas.height = meta.cellHeight;
        canvas.getContext('2d')!.drawImage(sheet, col * canvas.width, row * canvas.height,
          canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
        return { canvas, w: canvas.width, h: canvas.height,
          anchorX: meta.anchorX, anchorY: meta.anchorY, bodyHeight: meta.bodyHeight };
      });
    }
    return result;
  } catch {
    return null; // Original supplied sheets remain a functional fallback.
  }
}

async function applyRebuiltSprites(charId: 'naruto'|'sasuke', fallback: CharacterSpriteSet): Promise<CharacterSpriteSet> {
  try {
    const response=await fetch(`./assets/rebuild-v2/${charId}-atlas.json?v=5.1`);
    if(!response.ok)return fallback;
    const meta=await response.json() as {reviewApproved?:boolean;version:number;cellWidth:number;cellHeight:number;anchorX:number;anchorY:number;bodyHeight:number;clips:Record<string,{row:number;count:number}>};
    // Extraction candidates must pass visual review; a saved PNG is not approval.
    if(meta.reviewApproved!==true||meta.version!==2||meta.cellWidth!==256||meta.cellHeight!==192||meta.bodyHeight!==112)return fallback;
    const image=await loadImage(`./assets/rebuild-v2/${charId}-atlas.png?v=5.1`);if(!image)return fallback;
    const next={...fallback,rebuiltClips:[] as string[]};
    const allowed=['idle','move','turn','a1','a2','a3','a4','a5','hitstun','launched','knockdown','wakeup'];
    for(const [name,clip] of Object.entries(meta.clips)){
      if(!allowed.includes(name)||!Number.isInteger(clip.row)||clip.row<0||!Number.isInteger(clip.count)||clip.count<1||clip.count>8||
        (clip.row+1)*meta.cellHeight>image.height||clip.count*meta.cellWidth>image.width)continue;
      const frames=Array.from({length:clip.count},(_,col)=>{
        const canvas=document.createElement('canvas');canvas.width=meta.cellWidth;canvas.height=meta.cellHeight;
        canvas.getContext('2d')!.drawImage(image,col*canvas.width,clip.row*canvas.height,canvas.width,canvas.height,0,0,canvas.width,canvas.height);
        return {canvas,w:canvas.width,h:canvas.height,anchorX:meta.anchorX,anchorY:meta.anchorY,bodyHeight:meta.bodyHeight};
      });
      (next as unknown as Record<string,unknown>)[name]=frames;next.rebuiltClips.push(name);
    }
    return next;
  } catch {return fallback;}
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function loadFirstAvailable(paths: string[]): Promise<HTMLImageElement | null> {
  for (const p of paths) {
    const img = await loadImage(p);
    if (img) return img;
  }
  return null;
}

function sliceAndKeySheet(
  img: HTMLImageElement,
  cols: number,
  rows: number
): SpriteFrame[][] {
  const cellW = Math.floor(img.width / cols);
  const cellH = Math.floor(img.height / rows);

  const sampleCanvas = document.createElement('canvas');
  sampleCanvas.width = img.width;
  sampleCanvas.height = img.height;
  const sctx = sampleCanvas.getContext('2d', { willReadFrequently: true })!;
  sctx.drawImage(img, 0, 0);
  const cornerData = sctx.getImageData(2, 2, 1, 1).data;
  const bgR = cornerData[0];
  const bgG = cornerData[1];
  const bgB = cornerData[2];

  const isMagentaBg = bgR > 180 && bgG < 90 && bgB > 180;
  const isGreenBg = bgG > 180 && bgR < 90 && bgB < 90;

  const isBgPixel = (r: number, g: number, b: number): boolean => {
    if (isMagentaBg) {
      return r > 185 && b > 180 && g < 115 && r - g > 95 && b - g > 90;
    }
    if (isGreenBg) {
      return g > 165 && r < g - 60 && b < g - 60;
    }
    const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
    return dist < 48;
  };

  const resultRows: SpriteFrame[][] = [];

  for (let r = 0; r < rows; r++) {
    const rowFrames: SpriteFrame[] = [];
    for (let c = 0; c < cols; c++) {
      const sx = c * cellW;
      const sy = r * cellH;
      const imgData = sctx.getImageData(sx, sy, cellW, cellH);
      const data = imgData.data;

      const visited = new Uint8Array(cellW * cellH);
      const queue = new Int32Array(cellW * cellH);
      let head = 0;
      let tail = 0;

      const enqueue = (x: number, y: number) => {
        const idx = y * cellW + x;
        if (visited[idx]) return;
        const p = idx * 4;
        if (isBgPixel(data[p], data[p + 1], data[p + 2])) {
          visited[idx] = 1;
          queue[tail++] = idx;
        }
      };

      for (let x = 0; x < cellW; x++) {
        enqueue(x, 0);
        enqueue(x, cellH - 1);
      }
      for (let y = 0; y < cellH; y++) {
        enqueue(0, y);
        enqueue(cellW - 1, y);
      }

      while (head < tail) {
        const idx = queue[head++];
        const x = idx % cellW;
        const y = (idx - x) / cellW;
        data[idx * 4 + 3] = 0;

        if (x > 0) enqueue(x - 1, y);
        if (x < cellW - 1) enqueue(x + 1, y);
        if (y > 0) enqueue(x, y - 1);
        if (y < cellH - 1) enqueue(x, y + 1);
      }

      if (isMagentaBg || isGreenBg) {
        for (let i = 0; i < cellW * cellH; i++) {
          const p = i * 4;
          if (data[p + 3] > 0 && isBgPixel(data[p], data[p + 1], data[p + 2])) {
            data[p + 3] = 0;
          }
        }
      }

      // Remove 1px magenta halo & isolated single-pixel specks
      if (isMagentaBg) {
        const alphaCopy = new Uint8Array(cellW * cellH);
        for (let i = 0; i < cellW * cellH; i++) alphaCopy[i] = data[i * 4 + 3];
        for (let y = 1; y < cellH - 1; y++) {
          for (let x = 1; x < cellW - 1; x++) {
            const idx = y * cellW + x;
            if (alphaCopy[idx] === 0) continue;
            let opaqueNeighbors = 0;
            if (alphaCopy[idx - 1] > 0) opaqueNeighbors++;
            if (alphaCopy[idx + 1] > 0) opaqueNeighbors++;
            if (alphaCopy[idx - cellW] > 0) opaqueNeighbors++;
            if (alphaCopy[idx + cellW] > 0) opaqueNeighbors++;
            if (opaqueNeighbors <= 1) {
              data[idx * 4 + 3] = 0;
              continue;
            }
            if (opaqueNeighbors < 4) {
              const p = idx * 4;
              const rr = data[p];
              const gg = data[p + 1];
              const bb = data[p + 2];
              if (rr > 135 && bb > 135 && gg < Math.min(rr, bb) - 35) {
                data[p + 3] = 0;
              }
            }
          }
        }
      }

      let minX = cellW;
      let maxX = 0;
      let minY = cellH;
      let maxY = 0;
      let found = false;

      for (let y = 0; y < cellH; y++) {
        for (let x = 0; x < cellW; x++) {
          const a = data[(y * cellW + x) * 4 + 3];
          if (a > 20) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
            found = true;
          }
        }
      }

      const frameCanvas = document.createElement('canvas');
      frameCanvas.width = cellW;
      frameCanvas.height = cellH;
      const fctx = frameCanvas.getContext('2d')!;
      fctx.putImageData(imgData, 0, 0);

      if (found && maxX > minX + 4 && maxY > minY + 4) {
        const pad = 2;
        const cx = Math.max(0, minX - pad);
        const cy = Math.max(0, minY - pad);
        const cw = Math.min(cellW - cx, maxX - minX + 1 + pad * 2);
        const ch = Math.min(cellH - cy, maxY - minY + 1 + pad * 2);

        const crop = document.createElement('canvas');
        crop.width = cw;
        crop.height = ch;
        const cctx = crop.getContext('2d')!;
        cctx.imageSmoothingEnabled = false;
        cctx.drawImage(frameCanvas, cx, cy, cw, ch, 0, 0, cw, ch);

        rowFrames.push({
          canvas: crop,
          w: cw,
          h: ch,
          anchorX: cw * 0.5,
          anchorY: ch,
        });
      } else {
        rowFrames.push({
          canvas: frameCanvas,
          w: cellW,
          h: cellH,
          anchorX: cellW * 0.5,
          anchorY: cellH * 0.9,
        });
      }
    }
    resultRows.push(rowFrames);
  }

  return resultRows;
}

async function loadCharacterSprites(charId: 'naruto' | 'sasuke'): Promise<CharacterSpriteSet | null> {
  const polished = await loadPolishedSprites(charId);
  if (polished) return applyRebuiltSprites(charId,polished);
  // Load base sheets + high-tension 5-frame-per-move pack from ./assets/frames/
  const [
    idleRunImg,
    baseAttackImg,
    baseSkillsImg,
    fA1A2,
    fA3A4,
    fA5S1,
    fS2Sub,
    fUltHit,
  ] = await Promise.all([
    loadFirstAvailable([`./assets/${charId}_sheet_idle_run.png`, `./assets/${charId}_sheet_idle_run.jpg`]),
    loadFirstAvailable([`./assets/${charId}_sheet_attack.png`, `./assets/${charId}_sheet_attack.jpg`]),
    loadFirstAvailable([`./assets/${charId}_sheet_skills.png`, `./assets/${charId}_sheet_skills.jpg`]),
    loadFirstAvailable([`./assets/frames/${charId}_a1_a2.png`, `./assets/frames/${charId}_a1_a2.jpg`]),
    loadFirstAvailable([`./assets/frames/${charId}_a3_a4.png`, `./assets/frames/${charId}_a3_a4.jpg`]),
    loadFirstAvailable([`./assets/frames/${charId}_a5_s1.png`, `./assets/frames/${charId}_a5_s1.jpg`]),
    loadFirstAvailable([`./assets/frames/${charId}_s2_sub.png`, `./assets/frames/${charId}_s2_sub.jpg`]),
    loadFirstAvailable([`./assets/frames/${charId}_ult_hit.png`, `./assets/frames/${charId}_ult_hit.jpg`]),
  ]);

  if (!idleRunImg && !baseAttackImg && !fA1A2) return null;

  const idleRunRows = idleRunImg ? sliceAndKeySheet(idleRunImg, 5, 2) : null;
  const baseAttackRows = baseAttackImg ? sliceAndKeySheet(baseAttackImg, 5, 2) : null;
  const baseSkillsRows = baseSkillsImg ? sliceAndKeySheet(baseSkillsImg, 5, 2) : null;

  const rA1A2 = fA1A2 ? sliceAndKeySheet(fA1A2, 5, 2) : null;
  const rA3A4 = fA3A4 ? sliceAndKeySheet(fA3A4, 5, 2) : null;
  const rA5S1 = fA5S1 ? sliceAndKeySheet(fA5S1, 5, 2) : null;
  const rS2Sub = fS2Sub ? sliceAndKeySheet(fS2Sub, 5, 2) : null;
  const rUltHit = fUltHit ? sliceAndKeySheet(fUltHit, 5, 2) : null;

  const idle = idleRunRows?.[0] ?? baseAttackRows?.[0] ?? [];
  const move = idleRunRows?.[1] ?? idle;

  // Per-hit 5-frame normal attacks (uses high-tension 5-frame pack when present, falls back cleanly!)
  const a1 = rA1A2?.[0] ?? (baseAttackRows ? [baseAttackRows[0][0]] : idle);
  const a2 = rA1A2?.[1] ?? (baseAttackRows ? [baseAttackRows[0][1]] : idle);
  const a3 = rA3A4?.[0] ?? (baseAttackRows ? [baseAttackRows[0][2]] : idle);
  const a4 = rA3A4?.[1] ?? (baseAttackRows ? [baseAttackRows[0][3]] : idle);
  const a5 = rA5S1?.[0] ?? (baseAttackRows ? [baseAttackRows[0][4]] : idle);

  const skill1 =
    rA5S1?.[1] ??
    baseSkillsRows?.[0] ??
    (baseAttackRows ? [baseAttackRows[0][1], baseAttackRows[1][0], baseAttackRows[0][2]] : a1);
  const skill2 =
    rS2Sub?.[0] ??
    (baseSkillsRows?.[1] ? [baseSkillsRows[1][0], baseSkillsRows[1][1], baseSkillsRows[1][2]] : null) ??
    (baseAttackRows ? [baseAttackRows[1][1], baseAttackRows[0][3]] : skill1);
  const subskill = rS2Sub?.[1] ?? skill2;
  const ultimate =
    rUltHit?.[0] ??
    (baseSkillsRows?.[1] ? [baseSkillsRows[1][0], baseSkillsRows[1][3], baseSkillsRows[1][4]] : null) ??
    (baseAttackRows ? [baseAttackRows[1][1], baseAttackRows[1][2], baseAttackRows[0][4]] : skill1);

  const hitRow = rUltHit?.[1];
  const hitstun = hitRow ? [hitRow[0]] : baseAttackRows?.[1]?.[3] ? [baseAttackRows[1][3]] : idle;
  const launched = hitRow ? [hitRow[1], hitRow[2]] : hitstun;
  const knockdown = hitRow ? [hitRow[3]] : baseAttackRows?.[1]?.[4] ? [baseAttackRows[1][4]] : launched;
  const wakeup = hitRow ? [hitRow[4]] : [idle[0]];

  return {
    idle,
    move,
    a1,
    a2,
    a3,
    a4,
    a5,
    skill1,
    skill2,
    subskill,
    ultimate,
    hitstun,
    launched,
    knockdown,
    wakeup,
    hasBakedSmears: Boolean(rA1A2 || rA3A4 || rA5S1 || rS2Sub || rUltHit),
  };
}

export async function preloadAllSpriteSheets(): Promise<void> {
  const [narutoSet, sasukeSet] = await Promise.all([
    loadCharacterSprites('naruto'),
    loadCharacterSprites('sasuke'),
  ]);
  if (narutoSet) spriteSets.naruto = narutoSet;
  if (sasukeSet) spriteSets.sasuke = sasukeSet;
}

export function getCharacterSprites(charId: 'naruto' | 'sasuke'): CharacterSpriteSet | null {
  return spriteSets[charId] ?? null;
}
