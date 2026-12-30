import { audio } from './audio';
import { coreGuardHit } from '../characters/narutoCore';
import { enterKnockdown } from './physics';
import {
  ARENA_MAX_Y,
  ARENA_MIN_Y,
  ARENA_WIDTH,
  BattleState,
  Fighter,
  HitSpec,
} from './types';

export function getOpponent(state: BattleState, id: 'p1' | 'p2'): Fighter {
  return id === 'p1' ? state.p2 : state.p1;
}

export function addTrauma(state: BattleState, amount: number) {
  state.trauma = Math.min(1, state.trauma + amount);
}

export function gainOrb(fighter: Fighter, amount = 1) {
  if (fighter.orbs < fighter.maxOrbs) {
    fighter.orbs = Math.min(fighter.maxOrbs, fighter.orbs + amount);
    audio.playSfx('orbGain');
  }
}

export function gainEyePower(fighter: Fighter, amount: number) {
  if (fighter.charId === 'sasuke') {
    fighter.eyePower = Math.min(100, fighter.eyePower + amount);
  }
}

export function spawnHitParticles(
  state: BattleState,
  x: number,
  y: number,
  z: number,
  color: string,
  count = 12
) {
  if(state.config.corePreview){
    state.particles.push({x,y,z:z+34,vx:0,vy:0,vz:0,size:count>=16?112:78,color,alpha:1,life:0,maxLife:.22,kind:'core_impact'});
    return;
  }
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 100 + Math.random() * 240;
    state.particles.push({
      x,
      y,
      z: z + 30,
      vx: Math.cos(angle) * speed,
      vy: (Math.random() - 0.5) * 44,
      vz: Math.sin(angle) * speed * 0.75 + 55,
      size: 4 + Math.random() * 5,
      color: i % 3 === 0 ? '#ffffff' : color,
      alpha: 1,
      life: 0,
      maxLife: 0.22 + Math.random() * 0.18,
      gravity: 500,
      kind: 'spark',
    });
  }
  // Directional slash flash + impact shockwave ring
  state.particles.push({
    x,
    y,
    z: z + 32,
    vx: 0,
    vy: 0,
    vz: 0,
    size: 18,
    color,
    alpha: 0.95,
    life: 0,
    maxLife: 0.18,
    kind: 'ring',
  });
  state.particles.push({
    x,
    y,
    z: z + 32,
    vx: 0,
    vy: 0,
    vz: 0,
    size: 44,
    color: '#ffffff',
    alpha: 0.95,
    life: 0,
    maxLife: 0.14,
    kind: 'slash',
    angle: (Math.random() - 0.5) * 1.6,
  });
}

export function spawnTagPopup(
  state: BattleState,
  x: number,
  y: number,
  z: number,
  text: string,
  color: string,
  scale = 1.15
) {
  state.damageNumbers.push({
    x,
    y,
    z,
    text,
    color,
    life: 0,
    maxLife: 0.95,
    scale,
    isTag: true,
  });
}

export function endCombo(f: Fighter, now: number) {
  if(f.hitCount>0){f.lastComboHits=f.hitCount;f.lastComboDamage=f.comboDamage;f.lastComboDuration=now-f.comboStartedAt;}
  f.hitCount=0;f.comboDamage=0;f.hitCounterTimer=0;
}

export function applyHit(state: BattleState, spec: HitSpec): boolean {
  const attacker = spec.ownerId === 'p1' ? state.p1 : state.p2;
  const target = getOpponent(state, spec.ownerId);

  if (state.practice.showHitboxes) {
    state.debugHitboxes.push({
      x: spec.x,
      y: spec.y,
      z: spec.z,
      rx: spec.rx,
      ry: spec.ry,
      rz: spec.rz,
      color: spec.ownerId === 'p1' ? '#ff9d2e' : '#a855f7',
      life: 0.14,
    });
  }

  // Check if attack hits Naruto's Nature-Energy Meditation Clone!
  if (target.meditationClone) {
    const mc = target.meditationClone;
    if (Math.abs(mc.x - spec.x) <= spec.rx + 26 && Math.abs(mc.y - spec.y) <= spec.ry + 24) {
      mc.hp -= spec.damage;
      spawnHitParticles(state, mc.x, mc.y, 24, '#fbbf24', 10);
      audio.playSfx('substitution');
      if (mc.hp <= 0) {
        target.meditationClone = null;
        spawnTagPopup(state, mc.x, mc.y, 70, '聚氣被打斷!', '#ef4444', 1.2);
      }
    }
  }

  if (target.state === 'dead' || target.invincibleTimer > 0) return false;
  if (target.state === 'knockdown' && !spec.sweepGround) return false;

  // 2.5D hit check
  const dx = Math.abs(target.x - spec.x);
  const dy = Math.abs(target.y - spec.y);
  const targetCenterZ = target.z + 30;
  const dz = Math.abs(targetCenterZ - spec.z);

  if (dx > spec.rx + 26 || dy > spec.ry + 20 || dz > spec.rz + 36) {
    return false;
  }
  if(coreGuardHit(state,target,spec.x,!!spec.breakArmor||!!spec.isGrab,!!spec.isUltimate))return false;

  // Practice mode Guard AI
  if (
    state.config.mode === 'practice' &&
    target.id === 'p2' &&
    state.practice.aiMode === 'guard' &&
    (target.state === 'idle' || target.state === 'move')
  ) {
    spawnTagPopup(state, target.x, target.y, target.z + 68, '格擋', '#93c5fd', 0.95);
    audio.playSfx('slash');
    target.vx = attacker.facing * 90;
    return false;
  }

  // Naruto Truth-Seeking Shield Counter (E Hold)!
  if (target.shieldTimer > 0 && !spec.breakArmor) {
    target.shieldTimer = 0;
    target.invincibleTimer = 0.55;
    audio.playSfx('heavyHit');
    addTrauma(state, 0.45);
    state.hitstopTimer = Math.max(state.hitstopTimer, 0.08);
    spawnHitParticles(state, target.x, target.y, target.z + 18, '#fbbf24', 16);
    spawnTagPopup(state, target.x, target.y, target.z + 82, '求道玉反震!', '#fde047', 1.25);
    applyHit(state, {
      ownerId: target.id,
      moveId: 'truth_shield_counter',
      x: target.x + (attacker.x >= target.x ? 1 : -1) * 40,
      y: target.y,
      z: target.z + 28,
      rx: 115,
      ry: 55,
      rz: 75,
      damage: 65,
      hitstun: 0.52,
      knockX: (attacker.x >= target.x ? 1 : -1) * 260,
      knockZ: 340,
      protectionAdd: 12,
      orbGain: 1,
      hitstop: 0.07,
      trauma: 0.45,
      vfxColor: '#fbbf24',
    });
    return false;
  }

  // Sasuke Susanoo Ribcage Counter + Preta Path Chakra Absorb!
  if (target.counterTimer > 0 && !spec.breakArmor) {
    target.counterTimer = 0;
    target.invincibleTimer = 0.68;
    target.facing = attacker.x >= target.x ? 1 : -1;
    gainEyePower(target, 50);
    audio.playSfx('susanoo');
    state.hitstopTimer = Math.max(state.hitstopTimer, 0.1);
    addTrauma(state, 0.6);
    spawnTagPopup(state, target.x, target.y, target.z + 82, '須佐防反 · 瞳力+50!', '#d8b4fe', 1.25);
    spawnHitParticles(state, target.x, target.y, target.z + 14, '#a855f7', 20);
    applyHit(state, {
      ownerId: target.id,
      moveId: 'susanoo_counter_slam',
      x: target.x + target.facing * 50,
      y: target.y,
      z: target.z + 28,
      rx: 128,
      ry: 58,
      rz: 84,
      damage: 88,
      hitstun: 0.62,
      knockX: target.facing * 270,
      knockZ: 430,
      protectionAdd: 16,
      orbGain: 1,
      hitstop: 0.08,
      trauma: 0.55,
      sfx: 'heavyHit',
      vfxColor: '#c084fc',
    });
    return false;
  }

  // Damage calculation (atkBuff + Boil Release + Kurama/Susanoo Form + combo scaling)
  let atkMult = attacker.atkBuffTimer > 0 ? 1.22 : 1.0;
  if (attacker.boilBuffTimer > 0) atkMult += 0.35;
  if (attacker.kuramaFormTimer > 0 || attacker.susanooFormTimer > 0) atkMult += 0.18;
  const comboScale = Math.max(0.55, 1 - attacker.hitCount * 0.022);
  const protectionScale=spec.isUltimate?1:target.protection>=100?.7:target.protection>=55?.9:1;
  const finalDamage = Math.max(1, Math.round(spec.damage * atkMult * comboScale * protectionScale));

  target.hp = Math.max(0, target.hp - finalDamage);
  target.hitFlashTimer = 0.12;
  target.hitShakeTimer = 0.14;
  target.portraitShakeTimer = 0.28;
  target.squashX = 0.82;
  target.squashY = 1.18;

  target.reaction=spec.reaction??'body';
  target.moveSubFlags.corePalmReaction=spec.moveId==='normal_core_middle_4';
  target.queuedAttack=false;target.comboWindow=0;
  if(attacker.hitCount===0)attacker.comboStartedAt=state.timeElapsed;
  attacker.comboDamage+=finalDamage;
  attacker.hitCount += 1;
  attacker.hitCounterTimer = 2.6;
  gainEyePower(attacker, 7);

  // Orb gain (works during ultimate -> 蹭豆!)
  if (spec.orbGain && spec.orbGain > 0) {
    gainOrb(attacker, spec.orbGain);
  }

  // Status effects
  if (spec.applyBurn && spec.applyBurn > 0) {
    target.burnTimer = Math.max(target.burnTimer, spec.applyBurn);
  }
  if (spec.applySlow && spec.applySlow > 0) {
    target.slowTimer = Math.max(target.slowTimer, spec.applySlow);
  }
  if (spec.applySubSeal && spec.applySubSeal > 0) {
    target.subSealTimer = Math.max(target.subSealTimer, spec.applySubSeal);
    spawnTagPopup(state, target.x, target.y, target.z + 94, '封印替身!', '#fbbf24', 1.18);
  }
  if (spec.applyParalyze && spec.applyParalyze > 0) {
    target.paralyzeTimer = Math.max(target.paralyzeTimer, spec.applyParalyze);
    spawnTagPopup(state, target.x, target.y, target.z + 94, '雷遁麻痺!', '#38bdf8', 1.15);
  }
  if (spec.breakArmor && target.superArmorTimer > 0) {
    target.superArmorTimer = 0;
    spawnTagPopup(state, target.x, target.y, target.z + 86, '破霸體!', '#fde047', 1.2);
  }

  // High-contrast Damage Number (crisp gold/orange/white — never dark gray!)
  state.damageNumbers.push({
    x: target.x + (Math.random() - 0.5) * 22,
    y: target.y,
    z: target.z + 60 + Math.random() * 14,
    text: `-${finalDamage}`,
    color: finalDamage >= 75 ? '#fde047' : finalDamage >= 45 ? '#fed7aa' : '#ffffff',
    life: 0,
    maxLife: 0.78,
    scale: finalDamage >= 75 ? 1.38 : finalDamage >= 45 ? 1.15 : 1.0,
  });

  // Tiered Hitstop + Trauma² Smooth Shake + Anime Impact Frame & Micro-Zoom on Heavy Hits!
  if (state.hitstopTimer <= 0.01) {
    state.hitstopTimer = Math.max(state.hitstopTimer, spec.hitstop ?? (finalDamage >= 55 ? 0.065 : 0.038));
  }
  addTrauma(state, spec.trauma ?? (finalDamage >= 70 ? 0.56 : finalDamage >= 40 ? 0.3 : 0.16));

  // Trigger 2-frame Studio Pierrot Manga Impact Frame + micro-zoom on heavy/finisher hits!
  if (finalDamage >= 72 || spec.isFinisher || spec.breakArmor) {
    state.impactFrameTimer = 0.048; // ~3 frames at 60fps
    state.impactFrameX = target.x;
    state.impactFrameY = target.y - target.z - 42;
    state.cameraZoom = Math.max(state.cameraZoom, spec.isFinisher ? 1.14 : 1.06);
  } else if (finalDamage >= 45) {
    state.cameraZoom = Math.max(state.cameraZoom, 1.03);
  }

  // Ultimate Low-HP (<22%) Finisher Slow-Motion!
  if (spec.isFinisher && target.hp <= target.maxHp * 0.22 && state.config.mode !== 'practice') {
    state.slowMoTimer = 0.65;
    state.cameraZoom = 1.12;
    spawnTagPopup(
      state,
      target.x,
      target.y,
      target.z + 106,
      attacker.charId === 'naruto' ? '阿修羅·六道終結!' : '雷神須佐·終結!',
      attacker.charId === 'naruto' ? '#fde047' : '#d8b4fe',
      1.35
    );
  }

  audio.playSfx(spec.sfx ?? (finalDamage >= 55 ? 'heavyHit' : 'lightHit'));
  if(!(state.config.corePreview&&spec.moveId.startsWith('core_projectile_')))spawnHitParticles(
    state,
    target.x,
    target.y,
    target.z,
    spec.vfxColor ?? (attacker.charId === 'naruto' ? '#fbbf24' : '#c084fc'),
    finalDamage >= 55 ? 16 : 9
  );

  // Check KO
  if (target.hp <= 0) {
    if (state.config.mode === 'practice') {
      target.hp = target.maxHp;
      target.displayHp = target.maxHp;
    } else {
      target.state = 'dead';
      target.stateTimer = 0;
      target.vx = (spec.knockX >= 0 ? 1 : -1) * 290;
      target.vz = 380;
      state.hitstopTimer = 0.18;
      state.slowMoTimer = 0.75;
      addTrauma(state, 0.95);
      audio.playSfx('ko');
      return true;
    }
  }

  // Super Armor resists hitstun unless broken
  if (target.superArmorTimer > 0 && !spec.breakArmor && !spec.isGrab) {
    return true;
  }

  if (spec.pullToX !== undefined) {
    target.x += (spec.pullToX - target.x) * 0.3;
  }
  if (spec.pullToY !== undefined) {
    target.y += (spec.pullToY - target.y) * 0.3;
  }

  // Protection system (Yellow >= 55, Red >= 100)
  target.protection = Math.min(100, target.protection + spec.protectionAdd);
  target.protectionDecayTimer = 1.75;

  if (target.protection >= 100 && !spec.isGrab) {
    target.vx = spec.knockX * 0.8;
    if (target.z > 6) {
      target.state = 'launched';
      target.vz = Math.min(target.vz, -220);
    } else {
      enterKnockdown(target, true);
    }
    spawnTagPopup(state, target.x, target.y, target.z + 92, '紅保護!', '#f87171', 1.15);
    return true;
  }

  if(spec.isGrab){target.state='hitstun';target.stateTimer=0;target.stateDuration=spec.hitstun;target.vx=target.vy=target.vz=0;return true;}

  const knockZ = target.protection >= 55 ? spec.knockZ * 0.65 : spec.knockZ;
  if (knockZ > 30 || target.z > 4) {
    target.state = 'launched';
    target.stateTimer = 0;
    target.stateDuration = 1.2;
    target.vx = spec.knockX;
    target.vz = knockZ<0&&target.z>4?knockZ:Math.max(knockZ, 200);
    if (target.z === 0) target.z = 2;
  } else {
    target.state = 'hitstun';
    target.stateTimer = 0;
    target.stateDuration = spec.hitstun + (spec.applyParalyze ? 0.35 : 0);
    target.vx = spec.knockX;
  }

  return true;
}

export function trySubstitution(state: BattleState, fighter: Fighter): boolean {
  const canSubState =
    fighter.state === 'hitstun' ||
    fighter.state === 'launched' ||
    fighter.state === 'knockdown';

  if (!canSubState || fighter.orbs<1 || fighter.grabbedUntil>state.timeElapsed) return false;
  if (fighter.subCd > 0) return false;
  if (fighter.subSealTimer > 0) {
    spawnTagPopup(state, fighter.x, fighter.y, fighter.z + 75, '替身被封印!', '#f87171', 1.1);
    return false;
  }

  const opp = getOpponent(state, fighter.id);

  state.logs.push({
    x: fighter.x,
    y: fighter.y,
    z: fighter.z + 18,
    vz: 185,
    life: 0,
    maxLife: 1.35,
    rotation: 0,
  });

  for (let i = 0; i < 16; i++) {
    const a = (Math.PI * 2 * i) / 16;
    state.particles.push({
      x: fighter.x + Math.cos(a) * 14,
      y: fighter.y,
      z: fighter.z + 24 + Math.sin(a) * 14,
      vx: Math.cos(a) * (75 + Math.random() * 55),
      vy: (Math.random() - 0.5) * 20,
      vz: 40 + Math.random() * 60,
      size: 10 + Math.random() * 8,
      color: '#f1f5f9',
      alpha: 0.9,
      life: 0,
      maxLife: 0.4 + Math.random() * 0.18,
      gravity: -30,
      kind: 'smoke',
    });
  }

  const behindDir = opp.facing === 1 ? -1 : 1;
  const close=Math.abs(opp.x-fighter.x)<=480 && Math.abs(opp.y-fighter.y)<110;
  let newX = close ? opp.x + behindDir * 115 : fighter.x;
  if (newX < 75 || newX > ARENA_WIDTH - 165) {
    newX = opp.x - behindDir * 115;
  }
  fighter.x = Math.max(65, Math.min(ARENA_WIDTH - 155, newX));
  fighter.y = Math.max(ARENA_MIN_Y, Math.min(ARENA_MAX_Y, close ? opp.y : fighter.y));
  fighter.z = 0;
  fighter.vx = 0;
  fighter.vy = 0;
  fighter.vz = 0;
  fighter.facing = opp.x >= fighter.x ? 1 : -1;

  fighter.orbs-=1;
  fighter.grabbedUntil=0;fighter.grabbedBy=null;fighter.grabMoveId='';
  endCombo(opp,state.timeElapsed);
  fighter.state = 'idle';
  fighter.stateTimer = 0;
  fighter.invincibleTimer = 1.05;
  fighter.protection = 0;
  fighter.subCd = state.config.mode === 'practice' && state.practice.noSubCd ? 0 : fighter.subMaxCd;

  audio.playSfx('substitution');
  spawnTagPopup(state, fighter.x, fighter.y, 72, '替身術!', '#e2e8f0', 1.1);

  return true;
}
