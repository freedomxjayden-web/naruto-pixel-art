// Renderer contract checks without a browser. This validates asset loading,
// contact-frame scheduling and finite geometry, not actual browser pixels.
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { preloadAllSpriteSheets, getCharacterSprites, drawAnchoredFrame } from '../src/render/spriteSheet';
import { preloadMoveArt, representativePose } from '../src/render/moveArt';
import { pickSpriteFrame, renderFighter } from '../src/render/pixelArt';
import { renderProjectile, renderParticlesAndOverlay } from '../src/render/vfx';
import { createBattleState } from '../src/engine/gameLoop';
import { preloadAllAssets } from '../src/render/assets';
import { updateNarutoSkill1, updateNarutoNormalAttack } from '../src/characters/narutoSixPaths';
import { startNormal, updateNormal, NORMAL_MOVES } from '../src/characters/normalMoves';
import type { FighterState, Projectile } from '../src/engine/types';
import { preloadCoreArt, coreArtFrame } from '../src/render/coreSprites';
import { CORE_NORMALS } from '../src/characters/normalMoves';
import { coreReleaseAt, CORE_BODY_SCALE } from '../src/characters/narutoCore';
import { haloLag } from '../src/render/corePreview';
import { preloadCoreEffects, drawCoreEffect } from '../src/render/coreEffects';

const root = process.cwd();
const drawing: { name: string; args: any[] }[] = [];
let depth = 0;
const gradient = { addColorStop() {} };
const ctx = new Proxy({}, {
  get(_target, name: string) {
    if (name === 'createLinearGradient' || name === 'createRadialGradient') return () => gradient;
    if (name === 'measureText') return (text: string) => ({ width: text.length * 10 });
    return (...args: any[]) => {
      for (const arg of args) if (typeof arg === 'number') assert(Number.isFinite(arg), `${name}: nonfinite`);
      if (name === 'save') depth++;
      if (name === 'restore') assert(--depth >= 0, 'unbalanced canvas restore');
      if (name === 'drawImage') {
        assert(args[args.length-1] > 0 && args[args.length-2] > 0, 'nonpositive image size');
        drawing.push({ name, args });
      }
    };
  },
  set() { return true; },
}) as CanvasRenderingContext2D;

class LocalImage {
  width = 0; height = 0; onload: (() => void) | null = null; onerror: (() => void) | null = null;
  set src(url: string) {
    const path = resolve(root, 'public', url.split('?')[0].replace(/^\.\//, ''));
    queueMicrotask(() => {
      if (!existsSync(path)) { this.onerror?.(); return; }
      const buffer = readFileSync(path);
      // All newly selected character images are lossless PNGs.
      if (buffer.toString('ascii', 1, 4) === 'PNG') {
        this.width = buffer.readUInt32BE(16); this.height = buffer.readUInt32BE(20);
      } else { this.width = 1344; this.height = 756; }
      this.onload?.();
    });
  }
}
Object.assign(globalThis, {
  Image: LocalImage,
  document: { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, toDataURL: () => 'data:image/png;base64,' }) },
  window: {},
  fetch: async (url: string) => {
    const path = resolve(root, 'public', url.split('?')[0].replace(/^\.\//, ''));
    return { ok: existsSync(path), json: async () => JSON.parse(readFileSync(path, 'utf8')) };
  },
});

async function main() {
  await Promise.all([preloadAllSpriteSheets(), preloadMoveArt(), preloadAllAssets()]);
  const state = createBattleState({ mode: 'practice', playerChar: 'naruto', enemyChar: 'sasuke',
    playerScroll: 'bati', enemyScroll: 'bati', difficulty: 'chunin' });
  let statesChecked = 0;
  for (const f of [state.p1, state.p2]) {
    const set = getCharacterSprites(f.charId)!;
    assert(set && [5,8].includes(set.a1.length) && [4,5].includes(set.wakeup.length));
    for (const [name,frames] of Object.entries(set)) if (Array.isArray(frames) && name!=='rebuiltClips') {
      for (const frame of frames) assert.deepEqual([frame.anchorX, frame.anchorY, frame.bodyHeight],set.rebuiltClips?.includes(name)?[96,176,112]:[80,148,104]);
    }
    for (const facing of [-1, 1] as const) for (const name of [
      'idle','move','attack','skill1','skill2','subskill','ultimate','hitstun','launched','knockdown','wakeup','dead',
    ] as FighterState[]) for (const t of [0,.0749,.075,.16,.3,.7,1.05,1.6]) {
      f.facing = facing; f.state = name; f.stateTimer = t;
      f.stateDuration = name === 'ultimate' ? 1.65 : name === 'attack' ? .44 : .48;
      f.animTime = t; f.comboStep = 1;
      f.currentMoveId = f.charId === 'naruto' ? 'naruto_s1_hold_magnet' : 'sasuke_s1_p1';
      assert(pickSpriteFrame(set, f));
      renderFighter(ctx, f, 0);
      assert.equal(depth, 0);
      statesChecked++;
    }
    // Wider effects never change the body scale or the floor position.
    drawing.length = 0;
    drawAnchoredFrame(ctx, set.idle[0]);
    const idle = drawing.at(-1)!.args.slice(1);
    drawing.length = 0;
    drawAnchoredFrame(ctx, set.ultimate[3]);
    const ult=drawing.at(-1)!.args.slice(1);
    assert(Math.abs(idle[1]+set.idle[0].anchorY*(104/set.idle[0].bodyHeight!))<1,'idle world floor stays anchored');
    assert(Math.abs(ult[1]+set.ultimate[3].anchorY*(104/set.ultimate[3].bodyHeight!))<1,'world floor stays anchored across mixed atlases');
  }

  // Check the real unchanged hit/spawn code against the authored release pose.
  const n = state.p1, s = state.p2;
  n.x = 100; s.x = 1100;
  for (const f of [n,s]) {
    f.state='idle';f.comboStep=0;f.comboWindow=0;startNormal(state,f);
    const contact=NORMAL_MOVES[f.charId][0].hits[0].at;
    f.stateTimer=contact-.001;updateNormal(state,f);assert.equal(f.moveHitApplied,false);
    f.stateTimer=contact;updateNormal(state,f);assert.equal(f.moveHitApplied,true);
    assert.equal(pickSpriteFrame(getCharacterSprites(f.charId)!,f),getCharacterSprites(f.charId)!.a1[getCharacterSprites(f.charId)!.a1.length>=8?4:2]);
  }
  n.state = 'skill1'; n.currentMoveId = 'naruto_s1_hold_magnet'; n.stateDuration = .48;
  n.moveHitApplied = false; n.stateTimer = .1599;
  state.projectiles = []; updateNarutoSkill1(state,n); assert.equal(state.projectiles.length,0);
  n.stateTimer = .16; updateNarutoSkill1(state,n);
  assert.equal(state.projectiles.length,1); assert.equal(representativePose(n,.16)?.index,4);
  assert.equal(state.projectiles[0].damage,34); assert.equal(state.projectiles[0].radiusX,72);
  for (const facing of [-1,1] as const) for (const life of [0,.06,.13,.4]) {
    for (const kind of ['magnet_rasengan','lava_shuriken','giant_rasenshuriken','super_bijuu_shuriken','truth_rod'] as Projectile['kind'][]) {
      renderProjectile(ctx,{...state.projectiles[0],kind,facing,life},0); assert.equal(depth,0);
    }
  }
  state.particles = [{ x:200,y:400,z:60,vx:0,vy:0,vz:0,size:18,color:'#38bdf8',alpha:1,life:.08,maxLife:.18,kind:'ring' }];
  renderParticlesAndOverlay(ctx,state); assert.equal(depth,0);
  await preloadCoreArt();
  await preloadCoreEffects();
  for(const name of ['rasengan','bijuu','lava','magnet','impact','steam','orb','arm'] as const){
    drawing.length=0;assert(drawCoreEffect(ctx,name,2,100,100,80));assert.equal(drawing.length,1,'FX must draw the generated image atlas');assert.equal(depth,0);
  }
  const core=createBattleState({mode:'practice',playerChar:'naruto',enemyChar:'sasuke',playerScroll:'bati',enemyScroll:'bati',difficulty:'genin',corePreview:true});
  {
    const f=core.p1;f.state='skill2';f.core!.beast=0;f.core!.charged=true;f.core!.mode='charge';
    f.stateTimer=.6;const charging=coreArtFrame(f)!;assert.equal(charging.index,1);
    f.core!.mode='beast';f.stateDuration=.82;f.stateTimer=0;assert.equal(coreArtFrame(f)!.index,1,'release never rewinds to guard');
    f.stateTimer=coreReleaseAt(f);assert.equal(coreArtFrame(f)!.index,2,'open-palm image shares release event');
    f.stateTimer=.45;assert.equal(coreArtFrame(f)!.name,'throw');assert.equal(coreArtFrame(f)!.index,3,'follow-through stays extended');
    f.state='idle';f.core!.mode='none';f.animTime=1;haloLag(f);f.x+=8;f.animTime+=1/60;
    assert(haloLag(f)[0]<0,'halo follows root with a bounded delay');f.x+=300;f.animTime+=1/60;assert.equal(haloLag(f)[0],0,'teleport resets lag');
    drawing.length=0;renderFighter(ctx,f,0);
    assert(drawing.length>=11,'body reflection, nine-image halo and actual character are drawn');
    assert.equal(CORE_BODY_SCALE*112,104,'Naruto display stature matches shared fighter basis');
  }
  let coreCases=0;
  for(const route of ['upper','middle','lower'] as const)for(let step=0;step<CORE_NORMALS[route].length;step++){
    const f=core.p1,m=CORE_NORMALS[route][step];f.core!.route=route;f.comboStep=step+1;f.state='attack';f.currentMoveId=m.id;f.stateDuration=m.duration;
    for(const time of [0,m.hits[0].at-.001,m.hits[0].at,m.duration-.01])for(const facing of [-1,1] as const){
      f.stateTimer=time;f.facing=facing;const art=coreArtFrame(f);assert(art,`loaded core clip ${route}/${step}`);
      assert.equal(art.frame.bodyHeight,112);assert(art.hand.every(Number.isFinite));
      if(time===m.hits[0].at)assert.equal(art.index,route==='middle'?(step===3?7:3):route==='upper'?(step===0?3:step===2?1:2):2,'generated contact image shares damage event');
      drawing.length=0;renderFighter(ctx,f,0);assert(drawing.some(x=>x.args[0]===art.frame.canvas),'new image is actually drawn');assert.equal(depth,0);coreCases++;
    }
  }
  // Every recovered GIF frame is available, with authored hand anchors, in both directions.
  {
    const times=[0,.035,.07,.10,.13,.17,.21,.25,.30,.37,.45,.52];
    const f=core.p1;f.core!.route='middle';f.state='attack';f.comboStep=4;
    for(const facing of [-1,1] as const)for(let index=0;index<times.length;index++){
      f.facing=facing;f.stateTimer=times[index];const art=coreArtFrame(f)!;
      assert.equal(art.name,'middle_palm');assert.equal(art.index,index);assert(art.hand.every(Number.isFinite));
    }
  }
  for(const mode of ['guard','dash','grapple','charge','beast'] as const)for(const t of [0,.18,.43,.76]){
    const f=core.p1;f.state=mode==='charge'||mode==='beast'?'skill2':'skill1';f.core!.mode=mode;f.core!.charged=true;f.stateTimer=t;
    assert(coreArtFrame(f));renderFighter(ctx,f,0);assert.equal(depth,0);coreCases++;
  }
  console.log(`Passed: ${coreCases} generated-core clip/contact cases; actual loaded PNG frame drawn in both directions.`);
  console.log(`Passed: ${statesChecked} fighter state/time/direction cases; anchored scale; real hit/release sync; projectile/impact geometry. Browser rendering not covered.`);
}
main().catch(error => { console.error(error); process.exitCode = 1; });
