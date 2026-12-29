import { audio } from '../engine/audio';
import { addTrauma, applyHit, getOpponent, spawnHitParticles, spawnTagPopup } from '../engine/combat';
import { BattleState, BeastStyle, Fighter } from '../engine/types';

export const BEAST_STYLE_INFO: Record<BeastStyle, { name: string; short: string; color: string }> = {
  lava: { name: '四尾·熔遁', short: '熔遁', color: '#f97316' },
  magnet: { name: '一尾·磁遁', short: '磁遁', color: '#facc15' },
  boil: { name: '五尾·沸遁', short: '沸遁', color: '#38bdf8' },
};

const BEAST_ORDER: BeastStyle[] = ['lava', 'magnet', 'boil'];

export function getNarutoSkillLabels(f: Fighter) {
  const beast = BEAST_STYLE_INFO[f.beastStyle];
  return {
    s1Base: f.beastStyle === 'lava' ? '求道黑棒' : f.beastStyle === 'magnet' ? '磁遁黑棒' : '沸遁黑棒',
    s1Sub: f.beastStyle === 'lava' ? '熔遁手裏劍' : f.beastStyle === 'magnet' ? '磁遁螺旋丸' : '沸遁怪力',
    s2Base: '影分身連丸',
    s2Sub: '大玉多連丸',
    subskill: `${beast.short}切換`,
    ult: '超大玉手裏劍',
  };
}

export function startNarutoNormalAttack(state: BattleState, f: Fighter) {
  const nextStep = f.comboWindow > 0 && f.comboStep < 5 ? f.comboStep + 1 : 1;
  f.state = 'attack';
  f.comboStep = nextStep;
  f.stateTimer = 0;
  f.moveHitApplied = false;
  f.moveSubFlags = {};
  f.queuedAttack = false;
  f.currentMoveId = `naruto_a${nextStep}`;

  const durations = [0, 0.23, 0.25, 0.29, 0.34, 0.44];
  f.stateDuration = durations[nextStep];
  f.comboWindow = f.stateDuration + 0.28;

  // Micro-magnetism toward close opponent so 5A combos stick reliably!
  const opp = getOpponent(state, f.id);
  const dx = opp.x - f.x;
  if (Math.abs(dx) < 175 && Math.abs(opp.y - f.y) < 52) {
    f.facing = dx >= 0 ? 1 : -1;
    f.y += (opp.y - f.y) * 0.22;
  }

  const dashes = [0, 145, 160, 180, 235, 165];
  f.vx = f.facing * dashes[nextStep];
  f.vy = 0;
  f.squashX = 1.14;
  f.squashY = 0.88;

  if (nextStep === 4) audio.playSfx('rasengan');
  else audio.playSfx('slash');
}

export function updateNarutoNormalAttack(state: BattleState, f: Fighter) {
  const t = f.stateTimer;
  const step = f.comboStep;
  const formBonus = f.kuramaFormTimer > 0 ? 22 : 0; // Expanded Kurama claw range!

  if (!f.moveHitApplied && t >= 0.075) {
    f.moveHitApplied = true;
    const isBoil = f.boilBuffTimer > 0;

    if (step === 1) {
      applyHit(state, {
        ownerId: f.id,
        moveId: f.currentMoveId,
        x: f.x + f.facing * (46 + formBonus * 0.5),
        y: f.y,
        z: f.z + 28,
        rx: 52 + formBonus,
        ry: 36,
        rz: 50,
        damage: 26,
        hitstun: 0.36,
        knockX: f.facing * 65,
        knockZ: 0,
        protectionAdd: 5,
        breakArmor: isBoil,
        hitstop: 0.036,
        trauma: 0.14,
        vfxColor: f.kuramaFormTimer > 0 ? '#f97316' : '#fbbf24',
      });
    } else if (step === 2) {
      applyHit(state, {
        ownerId: f.id,
        moveId: f.currentMoveId,
        x: f.x + f.facing * (52 + formBonus * 0.5),
        y: f.y,
        z: f.z + 28,
        rx: 56 + formBonus,
        ry: 38,
        rz: 52,
        damage: 30,
        hitstun: 0.38,
        knockX: f.facing * 75,
        knockZ: 0,
        protectionAdd: 6,
        breakArmor: isBoil,
        hitstop: 0.04,
        trauma: 0.18,
        vfxColor: '#fbbf24',
      });
    } else if (step === 3) {
      applyHit(state, {
        ownerId: f.id,
        moveId: f.currentMoveId,
        x: f.x + f.facing * (60 + formBonus * 0.6),
        y: f.y,
        z: f.z + 30,
        rx: 68 + formBonus,
        ry: 42,
        rz: 58,
        damage: 36,
        hitstun: 0.42,
        knockX: f.facing * 105,
        knockZ: 185,
        protectionAdd: 8,
        breakArmor: isBoil,
        hitstop: 0.05,
        trauma: 0.25,
        vfxColor: '#f59e0b',
      });
    } else if (step === 4) {
      f.afterimages.push({
        x: f.x,
        y: f.y,
        z: f.z,
        facing: f.facing,
        alpha: 0.8,
        color: '#fbbf24',
        state: 'attack',
      });
      applyHit(state, {
        ownerId: f.id,
        moveId: f.currentMoveId,
        x: f.x + f.facing * (62 + formBonus * 0.6),
        y: f.y,
        z: f.z + 34,
        rx: 66 + formBonus,
        ry: 44,
        rz: 66,
        damage: 44,
        hitstun: 0.48,
        knockX: f.facing * 105,
        knockZ: 365,
        protectionAdd: 10,
        hitstop: 0.06,
        trauma: 0.34,
        sfx: 'rasengan',
        vfxColor: '#38bdf8',
      });
    } else if (step === 5) {
      // 5A Ground Slam + restores 1 Truth-Seeking Orb!
      const hit = applyHit(state, {
        ownerId: f.id,
        moveId: f.currentMoveId,
        x: f.x + f.facing * (66 + formBonus * 0.6),
        y: f.y,
        z: f.z + 24,
        rx: 80 + formBonus,
        ry: 50,
        rz: 76,
        damage: 58,
        hitstun: 0.52,
        knockX: f.facing * 165,
        knockZ: 405,
        sweepGround: true,
        protectionAdd: 13,
        hitstop: 0.075,
        trauma: 0.46,
        sfx: 'heavyHit',
        vfxColor: '#f97316',
      });
      if (hit && f.truthOrbs < 6) {
        f.truthOrbs = Math.min(6, f.truthOrbs + 1);
      }
    }
  }
}

/** Dedicated Sub-skill (E): Tap = Tailed-Beast Chakra Wheel | Hold = Truth-Seeking Shield Counter (2 Orbs) */
export function castNarutoSubskill(state: BattleState, f: Fighter, held: boolean): boolean {
  if (held) {
    // Hold E: Truth-Seeking Orb Shield (costs 2 Truth Orbs, cancels attack recovery!)
    if (f.truthOrbs < 2 || f.subskillCd > 0) return false;
    f.truthOrbs -= 2;
    f.subskillCd = state.config.mode === 'practice' && state.practice.noSkillCd ? 0.5 : 4.5;
    f.state = 'subskill';
    f.stateTimer = 0;
    f.stateDuration = 0.5;
    f.currentMoveId = 'naruto_truth_shield';
    f.shieldTimer = 0.52;
    f.superArmorTimer = Math.max(f.superArmorTimer, 0.52);
    f.vx = 0;
    audio.playSfx('scroll');
    spawnHitParticles(state, f.x, f.y, 24, '#fbbf24', 16);
    spawnTagPopup(state, f.x, f.y, 82, '求道玉·陰陽護盾!', '#fde047', 1.15);
    return true;
  }

  // Tap E: Cycle Tailed-Beast Chakra Style (Lava -> Magnet -> Boil)!
  if (f.subskillCd > 0) return false;
  const idx = BEAST_ORDER.indexOf(f.beastStyle);
  f.beastStyle = BEAST_ORDER[(idx + 1) % BEAST_ORDER.length];
  f.subskillCd = 0.45;
  const info = BEAST_STYLE_INFO[f.beastStyle];
  audio.playSfx('orbGain');
  spawnHitParticles(state, f.x, f.y, 28, info.color, 10);
  spawnTagPopup(state, f.x, f.y, 82, `切換·${info.name}!`, info.color, 1.15);

  // Switching to Boil Release immediately bursts Unrivaled Strength steam!
  if (f.beastStyle === 'boil' && f.boilBuffTimer <= 0) {
    f.boilBuffTimer = 4.0;
    addTrauma(state, 0.25);
    spawnTagPopup(state, f.x, f.y, 102, '沸遁·怪力無雙!', '#38bdf8', 1.2);
  }
  return true;
}

export function castNarutoSkill1(state: BattleState, f: Fighter, held: boolean): boolean {
  // Hold K (3 Truth Orbs): Instant Magnet Release Giant Seal Rasengan (seals enemy Substitution 2s!)
  if (held && f.skill1Cd <= 0 && f.truthOrbs >= 3) {
    f.truthOrbs -= 3;
    f.state = 'skill1';
    f.stateTimer = 0;
    f.stateDuration = 0.48;
    f.currentMoveId = 'naruto_s1_hold_magnet';
    f.moveHitApplied = false;
    f.skill1Phase = 0;
    f.skill1Window = 0;
    f.skill1Cd = state.config.mode === 'practice' && state.practice.noSkillCd ? 0.4 : f.skill1MaxCd;
    f.vx = f.facing * 260;
    f.superArmorTimer = Math.max(f.superArmorTimer, 0.35);
    audio.playSfx('rasengan');
    spawnTagPopup(state, f.x, f.y, 84, '仙法·磁遁螺旋丸!', '#facc15', 1.2);
    return true;
  }

  const isPhase2 = f.skill1Phase === 1 && f.skill1Window > 0;
  if (!isPhase2 && f.skill1Cd > 0) return false;

  f.state = 'skill1';
  f.stateTimer = 0;
  f.moveHitApplied = false;
  f.moveSubFlags = {};

  if (!isPhase2) {
    f.currentMoveId = 'naruto_s1_p1';
    f.stateDuration = 0.34;
    f.skill1Phase = 1;
    f.skill1Window = 4.5;
    f.vx = f.facing * 125;
    audio.playSfx('slash');
  } else {
    f.currentMoveId = `naruto_s1_p2_${f.beastStyle}`;
    f.stateDuration = 0.46;
    f.skill1Phase = 0;
    f.skill1Window = 0;
    f.skill1Cd = state.config.mode === 'practice' && state.practice.noSkillCd ? 0.4 : f.skill1MaxCd;
    f.vx = f.beastStyle === 'boil' ? f.facing * 420 : -f.facing * 50;
    audio.playSfx('rasengan');
  }
  return true;
}

export function updateNarutoSkill1(state: BattleState, f: Fighter) {
  if (f.currentMoveId === 'naruto_s1_p1' && !f.moveHitApplied && f.stateTimer >= 0.1) {
    f.moveHitApplied = true;
    state.projectiles.push({
      id: `n_rod_${f.id}_${state.timeElapsed}`,
      ownerId: f.id,
      kind: 'truth_rod',
      x: f.x + f.facing * 42,
      y: f.y,
      z: f.z + 30,
      vx: f.facing * 710,
      vy: 0,
      vz: 0,
      facing: f.facing,
      radiusX: 44,
      radiusY: 34,
      radiusZ: 46,
      life: 0,
      maxLife: 0.72,
      damage: 58,
      hitInterval: 0.4,
      hitTimer: 0,
      hitsRemaining: 1,
      knockX: f.facing * 150,
      knockZ: 220,
      protectionAdd: 11,
      orbOnHit: true,
      orbGranted: false,
      sweepGround: true,
      clashPower: 1,
      color: '#1e293b',
      secondaryColor: '#fbbf24',
      scale: 1.0,
      rotation: 0,
    });
  } else if (f.currentMoveId === 'naruto_s1_hold_magnet' && !f.moveHitApplied && f.stateTimer >= 0.16) {
    f.moveHitApplied = true;
    state.projectiles.push({
      id: `n_mag_${f.id}_${state.timeElapsed}`,
      ownerId: f.id,
      kind: 'magnet_rasengan',
      x: f.x + f.facing * 58,
      y: f.y,
      z: 32,
      vx: f.facing * 420,
      vy: 0,
      vz: 0,
      facing: f.facing,
      radiusX: 72,
      radiusY: 54,
      radiusZ: 70,
      life: 0,
      maxLife: 1.05,
      damage: 34,
      hitInterval: 0.18,
      hitTimer: 0,
      hitsRemaining: 4,
      knockX: f.facing * 45,
      knockZ: 230,
      protectionAdd: 5,
      orbOnHit: true,
      orbGranted: false,
      sweepGround: true,
      pullStrength: 0.24,
      applySubSeal: 2.0,
      clashPower: 2,
      color: '#facc15',
      secondaryColor: '#0f172a',
      scale: 1.35,
      rotation: 0,
    });
  } else if (f.currentMoveId === 'naruto_s1_p2_lava' && !f.moveHitApplied && f.stateTimer >= 0.15) {
    f.moveHitApplied = true;
    state.projectiles.push({
      id: `n_lava_${f.id}_${state.timeElapsed}`,
      ownerId: f.id,
      kind: 'lava_shuriken',
      x: f.x + f.facing * 54,
      y: f.y,
      z: 34,
      vx: f.facing * 440,
      vy: 0,
      vz: 0,
      facing: f.facing,
      radiusX: 78,
      radiusY: 56,
      radiusZ: 76,
      life: 0,
      maxLife: 1.5,
      damage: 25,
      hitInterval: 0.16,
      hitTimer: 0,
      hitsRemaining: 6,
      knockX: f.facing * 40,
      knockZ: 215,
      protectionAdd: 4,
      orbOnHit: true,
      orbGranted: false,
      sweepGround: true,
      pullStrength: 0.22,
      applyBurn: 2.8,
      clashPower: 2,
      color: '#f97316',
      secondaryColor: '#fde047',
      scale: 1.4,
      rotation: 0,
    });
  } else if (f.currentMoveId === 'naruto_s1_p2_magnet' && !f.moveHitApplied && f.stateTimer >= 0.15) {
    f.moveHitApplied = true;
    state.projectiles.push({
      id: `n_mag2_${f.id}_${state.timeElapsed}`,
      ownerId: f.id,
      kind: 'magnet_rasengan',
      x: f.x + f.facing * 54,
      y: f.y,
      z: 32,
      vx: f.facing * 460,
      vy: 0,
      vz: 0,
      facing: f.facing,
      radiusX: 68,
      radiusY: 50,
      radiusZ: 68,
      life: 0,
      maxLife: 1.1,
      damage: 28,
      hitInterval: 0.18,
      hitTimer: 0,
      hitsRemaining: 4,
      knockX: f.facing * 40,
      knockZ: 220,
      protectionAdd: 5,
      orbOnHit: true,
      orbGranted: false,
      sweepGround: true,
      applySubSeal: 2.0,
      clashPower: 2,
      color: '#facc15',
      secondaryColor: '#111827',
      scale: 1.3,
      rotation: 0,
    });
  } else if (f.currentMoveId === 'naruto_s1_p2_boil' && !f.moveHitApplied && f.stateTimer >= 0.12) {
    f.moveHitApplied = true;
    f.boilBuffTimer = 4.0;
    addTrauma(state, 0.45);
    spawnHitParticles(state, f.x + f.facing * 55, f.y, 24, '#38bdf8', 18);
    applyHit(state, {
      ownerId: f.id,
      moveId: 'naruto_boil_punch',
      x: f.x + f.facing * 68,
      y: f.y,
      z: 30,
      rx: 88,
      ry: 55,
      rz: 72,
      damage: 92,
      hitstun: 0.55,
      knockX: f.facing * 280,
      knockZ: 380,
      sweepGround: true,
      breakArmor: true,
      protectionAdd: 14,
      orbGain: 1,
      hitstop: 0.085,
      trauma: 0.55,
      sfx: 'heavyHit',
      vfxColor: '#38bdf8',
    });
  }
}

export function castNarutoSkill2(state: BattleState, f: Fighter, held: boolean): boolean {
  const isPhase2 = f.skill2Phase === 1 && f.skill2Window > 0;
  if (!isPhase2 && f.skill2Cd > 0) return false;

  // Combo Skill (K -> L): Super Tailed-Beast Rasenshuriken Barrage (4 Truth Orbs!)
  if (!isPhase2 && f.skill1Phase === 1 && f.skill1Window > 0 && f.truthOrbs >= 4) {
    f.truthOrbs -= 4;
    f.state = 'skill2';
    f.stateTimer = 0;
    f.stateDuration = 0.58;
    f.currentMoveId = 'naruto_combo_super_bijuu';
    f.moveHitApplied = false;
    f.skill1Phase = 0;
    f.skill1Window = 0;
    f.skill1Cd = state.config.mode === 'practice' && state.practice.noSkillCd ? 0.4 : f.skill1MaxCd;
    f.skill2Cd = state.config.mode === 'practice' && state.practice.noSkillCd ? 0.4 : f.skill2MaxCd;
    f.superArmorTimer = Math.max(f.superArmorTimer, 0.58);
    audio.playSfx('ultimate');
    spawnTagPopup(state, f.x, f.y, 90, '組合技·超尾獸螺旋手裏劍!', '#fde047', 1.28);
    return true;
  }

  // Hold L (3 Truth Orbs): Kurama Cloak Form + Interruptible Nature-Energy Meditation Clone!
  if (held && !isPhase2 && f.truthOrbs >= 3) {
    f.truthOrbs -= 3;
    f.state = 'skill2';
    f.stateTimer = 0;
    f.stateDuration = 0.4;
    f.currentMoveId = 'naruto_s2_hold_kurama';
    f.moveHitApplied = true;
    f.skill2Cd = state.config.mode === 'practice' && state.practice.noSkillCd ? 0.5 : f.skill2MaxCd;
    f.kuramaFormTimer = 5.5;
    f.superArmorTimer = Math.max(f.superArmorTimer, 1.0);
    f.meditationClone = {
      x: f.x - f.facing * 52,
      y: f.y,
      hp: 80,
      maxHp: 80,
      timer: 0,
      maxTimer: 3.0,
      facing: f.facing,
    };
    audio.playSfx('scroll');
    addTrauma(state, 0.38);
    spawnHitParticles(state, f.x, f.y, 26, '#f97316', 20);
    spawnTagPopup(state, f.x, f.y, 88, '九尾武裝 · 分身聚自然能量!', '#fbbf24', 1.2);
    return true;
  }

  f.state = 'skill2';
  f.stateTimer = 0;
  f.moveHitApplied = false;
  f.moveSubFlags = {};

  if (!isPhase2) {
    // Phase 1: Multiple Shadow Clone Rasengan Rush!
    f.currentMoveId = 'naruto_s2_p1';
    f.stateDuration = 0.38;
    f.skill2Phase = 1;
    f.skill2Window = 3.8;
    f.vx = f.facing * 490;
    f.invincibleTimer = Math.max(f.invincibleTimer, 0.22);
    audio.playSfx('rasengan');
  } else {
    // Phase 2: Sage Art Giant Rasengan Barrage Slam
    f.currentMoveId = 'naruto_s2_p2';
    f.stateDuration = 0.44;
    f.skill2Phase = 0;
    f.skill2Window = 0;
    f.skill2Cd = state.config.mode === 'practice' && state.practice.noSkillCd ? 0.4 : f.skill2MaxCd;
    f.vx = f.facing * 240;
    audio.playSfx('heavyHit');
  }
  return true;
}

export function updateNarutoSkill2(state: BattleState, f: Fighter) {
  if (f.currentMoveId === 'naruto_s2_p1') {
    if (!f.moveSubFlags['clone'] && f.stateTimer >= 0.06) {
      f.moveSubFlags['clone'] = true;
      // Spawn flanking Shadow Clone projectile!
      state.projectiles.push({
        id: `n_clone_${f.id}_${state.timeElapsed}`,
        ownerId: f.id,
        kind: 'shadow_clone_dash',
        x: f.x - f.facing * 26,
        y: f.y + (Math.random() < 0.5 ? -22 : 22),
        z: 24,
        vx: f.facing * 560,
        vy: 0,
        vz: 0,
        facing: f.facing,
        radiusX: 46,
        radiusY: 42,
        radiusZ: 54,
        life: 0,
        maxLife: 0.48,
        damage: 42,
        hitInterval: 0.35,
        hitTimer: 0,
        hitsRemaining: 1,
        knockX: f.facing * 120,
        knockZ: 280,
        protectionAdd: 8,
        orbOnHit: true,
        orbGranted: false,
        sweepGround: true,
        color: '#facc15',
        secondaryColor: '#38bdf8',
        scale: 1.0,
        rotation: 0,
      });
    }
    if (Math.floor(f.stateTimer * 30) % 2 === 0) {
      f.afterimages.push({
        x: f.x,
        y: f.y,
        z: f.z,
        facing: f.facing,
        alpha: 0.72,
        color: '#facc15',
        state: 'skill2',
      });
    }
    if (!f.moveHitApplied && f.stateTimer >= 0.09 && f.stateTimer <= 0.28) {
      const hit = applyHit(state, {
        ownerId: f.id,
        moveId: 'naruto_s2_p1',
        x: f.x + f.facing * 50,
        y: f.y,
        z: f.z + 28,
        rx: 64,
        ry: 42,
        rz: 58,
        damage: 56,
        hitstun: 0.46,
        knockX: f.facing * 135,
        knockZ: 310,
        protectionAdd: 11,
        orbGain: 1,
        hitstop: 0.065,
        trauma: 0.36,
        sfx: 'heavyHit',
        vfxColor: '#fbbf24',
      });
      if (hit) {
        f.moveHitApplied = true;
        f.vx *= 0.25;
      }
    }
  } else if (f.currentMoveId === 'naruto_s2_p2' && !f.moveHitApplied && f.stateTimer >= 0.14) {
    f.moveHitApplied = true;
    spawnHitParticles(state, f.x + f.facing * 65, f.y, 14, '#38bdf8', 18);
    applyHit(state, {
      ownerId: f.id,
      moveId: 'naruto_s2_p2',
      x: f.x + f.facing * 70,
      y: f.y,
      z: 24,
      rx: 92,
      ry: 58,
      rz: 78,
      damage: 80,
      hitstun: 0.55,
      knockX: f.facing * 180,
      knockZ: 440,
      sweepGround: true,
      protectionAdd: 14,
      orbGain: 1,
      hitstop: 0.08,
      trauma: 0.5,
      sfx: 'rasengan',
      vfxColor: '#38bdf8',
    });
  } else if (f.currentMoveId === 'naruto_combo_super_bijuu' && !f.moveHitApplied && f.stateTimer >= 0.2) {
    f.moveHitApplied = true;
    // Fires 3 distinct elemental Tailed-Beast Rasenshurikens!
    const configs = [
      { dy: -26, color: '#f97316', sec: '#fde047', delayVx: 480 },
      { dy: 0, color: '#38bdf8', sec: '#ffffff', delayVx: 560 },
      { dy: 26, color: '#facc15', sec: '#7c3aed', delayVx: 440 },
    ];
    configs.forEach((cfg, idx) => {
      state.projectiles.push({
        id: `n_super_${idx}_${f.id}_${state.timeElapsed}`,
        ownerId: f.id,
        kind: 'super_bijuu_shuriken',
        x: f.x + f.facing * (55 + idx * 14),
        y: f.y + cfg.dy,
        z: 36,
        vx: f.facing * cfg.delayVx,
        vy: 0,
        vz: 0,
        facing: f.facing,
        radiusX: 74,
        radiusY: 48,
        radiusZ: 74,
        life: 0,
        maxLife: 1.25,
        damage: 28,
        hitInterval: 0.16,
        hitTimer: 0,
        hitsRemaining: 4,
        knockX: f.facing * 140,
        knockZ: 310,
        protectionAdd: 5,
        orbOnHit: idx === 1,
        orbGranted: false,
        sweepGround: true,
        breakArmor: true,
        clashPower: 3,
        color: cfg.color,
        secondaryColor: cfg.sec,
        scale: 1.35,
        rotation: idx * 1.1,
      });
    });
  }
}

export function castNarutoUltimate(state: BattleState, f: Fighter): boolean {
  if (f.orbs < f.maxOrbs) return false;
  f.orbs = 0;
  f.state = 'ultimate';
  f.stateTimer = 0;
  f.stateDuration = 1.65;
  f.currentMoveId = 'naruto_ult';
  f.moveHitApplied = false;
  f.moveSubFlags = {};
  f.vx = 0;
  f.vy = 0;
  f.invincibleTimer = Math.max(f.invincibleTimer, 1.55);

  audio.playSfx('ultimate');
  state.ultimateFreezeTimer = 0.55;
  addTrauma(state, 0.72);
  state.flashAlpha = 0.42;
  state.flashColor = '#fbbf24';

  state.cutin = {
    assetKey: 'naruto_ult_cutin',
    title: '六道·超大玉螺旋手裏劍',
    subtitle: 'ASURA MODE · ULTRA-BIG BALL RASENSHURIKEN',
    accentColor: '#fbbf24',
    side: f.id === 'p1' ? 'left' : 'right',
    life: 0,
    maxLife: 1.55,
    isUltimate: true,
  };

  return true;
}

export function updateNarutoUltimate(state: BattleState, f: Fighter) {
  if (!f.moveSubFlags['wave1'] && f.stateTimer >= 0.42) {
    f.moveSubFlags['wave1'] = true;
    audio.playSfx('rasengan');
    addTrauma(state, 0.65);

    state.projectiles.push({
      id: `n_ult_1_${f.id}_${state.timeElapsed}`,
      ownerId: f.id,
      kind: 'giant_rasenshuriken',
      x: f.x + f.facing * 75,
      y: f.y - 12,
      z: 48,
      vx: f.facing * 500,
      vy: 0,
      vz: 0,
      facing: f.facing,
      radiusX: 132,
      radiusY: 112,
      radiusZ: 122,
      life: 0,
      maxLife: 1.25,
      damage: 44,
      hitInterval: 0.13,
      hitTimer: 0,
      hitsRemaining: 7,
      knockX: f.facing * 120,
      knockZ: 320,
      protectionAdd: 3,
      orbOnHit: false,
      orbGranted: true,
      sweepGround: true,
      pullStrength: 0.25,
      breakArmor: true,
      clashPower: 5,
      color: '#fbbf24',
      secondaryColor: '#38bdf8',
      scale: 2.0,
      rotation: 0,
      isUltimate: true,
    });
  }

  if (!f.moveSubFlags['burst'] && f.stateTimer >= 1.05) {
    f.moveSubFlags['burst'] = true;
    state.flashAlpha = 0.5;
    state.flashColor = '#fef08a';
    addTrauma(state, 0.88);
    audio.playSfx('ko');
    applyHit(state, {
      ownerId: f.id,
      moveId: 'naruto_ult_finisher',
      x: f.x + f.facing * 240,
      y: f.y,
      z: 45,
      rx: 265,
      ry: 135,
      rz: 145,
      damage: 120,
      hitstun: 0.72,
      knockX: f.facing * 140,
      knockZ: 435,
      sweepGround: true,
      breakArmor: true,
      protectionAdd: 12,
      hitstop: 0.1,
      trauma: 0.85,
      sfx: 'heavyHit',
      vfxColor: '#fde047',
      isFinisher: true,
    });
  }
}
