import { audio } from '../engine/audio';
import { addTrauma, applyHit, getOpponent, spawnHitParticles, spawnTagPopup } from '../engine/combat';
import { ARENA_WIDTH, BattleState, Fighter } from '../engine/types';

export function getSasukeSkillLabels(f: Fighter) {
  return {
    s1Base: '千鳥銳槍',
    s1Sub: '千鳥流',
    s2Base: '須佐防反',
    s2Sub: '炎遁之箭',
    subskill: f.kunaiMarker ? '苦無換位' : '天手力',
    ult: '因陀羅矢',
  };
}

export function startSasukeNormalAttack(state: BattleState, f: Fighter) {
  const nextStep = f.comboWindow > 0 && f.comboStep < 5 ? f.comboStep + 1 : 1;
  f.state = 'attack';
  f.comboStep = nextStep;
  f.stateTimer = 0;
  f.moveHitApplied = false;
  f.moveSubFlags = {};
  f.queuedAttack = false;
  f.currentMoveId = `sasuke_a${nextStep}`;

  const durations = [0, 0.22, 0.24, 0.28, 0.34, 0.44];
  f.stateDuration = durations[nextStep];
  f.comboWindow = f.stateDuration + 0.28;

  const opp = getOpponent(state, f.id);
  const dx = opp.x - f.x;
  if (Math.abs(dx) < 175 && Math.abs(opp.y - f.y) < 52) {
    f.facing = dx >= 0 ? 1 : -1;
    f.y += (opp.y - f.y) * 0.22;
  }

  const dashes = [0, 145, 160, 195, 165, 105];
  f.vx = f.facing * dashes[nextStep];
  f.vy = 0;
  f.squashX = 1.14;
  f.squashY = 0.88;

  if (nextStep === 3) {
    // 3A plants an Amenotejikara Kunai Marker!
    f.kunaiMarker = {
      x: Math.max(70, Math.min(ARENA_WIDTH - 160, f.x + f.facing * 95)),
      y: f.y,
      timer: 0,
      maxTimer: 7.0,
    };
  }

  if (nextStep === 5) {
    if (Math.abs(opp.x - f.x) < 230) {
      f.afterimages.push({
        x: f.x,
        y: f.y,
        z: f.z,
        facing: f.facing,
        alpha: 0.9,
        color: '#a855f7',
        state: 'attack',
      });
      const behindX = opp.x + f.facing * 56;
      f.x = Math.max(65, Math.min(ARENA_WIDTH - 155, behindX));
      f.facing = opp.x >= f.x ? 1 : -1;
      audio.playSfx('swap');
    } else {
      audio.playSfx('slash');
    }
  } else if (nextStep === 2) {
    audio.playSfx('chidori');
  } else {
    audio.playSfx('slash');
  }
}

export function updateSasukeNormalAttack(state: BattleState, f: Fighter) {
  const t = f.stateTimer;
  const step = f.comboStep;
  const formBonus = f.susanooFormTimer > 0 ? 32 : 0; // Half-Susanoo giant katana reach!

  if (!f.moveHitApplied && t >= 0.075) {
    f.moveHitApplied = true;
    const isSusanoo = f.susanooFormTimer > 0;

    if (step === 1) {
      applyHit(state, {
        ownerId: f.id,
        moveId: f.currentMoveId,
        x: f.x + f.facing * (50 + formBonus * 0.5),
        y: f.y,
        z: f.z + 28,
        rx: 56 + formBonus,
        ry: 36,
        rz: 52,
        damage: 26,
        hitstun: 0.36,
        knockX: f.facing * 65,
        knockZ: 0,
        protectionAdd: 5,
        hitstop: 0.036,
        trauma: 0.14,
        sfx: 'slash',
        vfxColor: isSusanoo ? '#a855f7' : '#c084fc',
      });
    } else if (step === 2) {
      applyHit(state, {
        ownerId: f.id,
        moveId: f.currentMoveId,
        x: f.x + f.facing * (56 + formBonus * 0.5),
        y: f.y,
        z: f.z + 28,
        rx: 62 + formBonus,
        ry: 38,
        rz: 54,
        damage: 30,
        hitstun: 0.38,
        knockX: f.facing * 80,
        knockZ: 0,
        protectionAdd: 6,
        hitstop: 0.04,
        trauma: 0.18,
        sfx: 'chidori',
        vfxColor: '#60a5fa',
      });
    } else if (step === 3) {
      applyHit(state, {
        ownerId: f.id,
        moveId: f.currentMoveId,
        x: f.x + f.facing * (66 + formBonus * 0.6),
        y: f.y,
        z: f.z + 28,
        rx: 72 + formBonus,
        ry: 40,
        rz: 54,
        damage: 36,
        hitstun: 0.42,
        knockX: f.facing * 115,
        knockZ: 175,
        protectionAdd: 8,
        hitstop: 0.05,
        trauma: 0.26,
        sfx: 'slash',
        vfxColor: '#a855f7',
      });
    } else if (step === 4) {
      applyHit(state, {
        ownerId: f.id,
        moveId: f.currentMoveId,
        x: f.x + f.facing * (60 + formBonus * 0.6),
        y: f.y,
        z: f.z + 34,
        rx: 68 + formBonus,
        ry: 44,
        rz: 68,
        damage: 44,
        hitstun: 0.48,
        knockX: f.facing * 95,
        knockZ: 365,
        applyBurn: 1.8,
        protectionAdd: 10,
        hitstop: 0.06,
        trauma: 0.34,
        sfx: 'heavyHit',
        vfxColor: '#9333ea',
      });
    } else if (step === 5) {
      applyHit(state, {
        ownerId: f.id,
        moveId: f.currentMoveId,
        x: f.x + f.facing * (58 + formBonus * 0.6),
        y: f.y,
        z: f.z + 24,
        rx: 78 + formBonus,
        ry: 48,
        rz: 76,
        damage: 58,
        hitstun: 0.52,
        knockX: f.facing * 155,
        knockZ: 405,
        sweepGround: true,
        protectionAdd: 13,
        hitstop: 0.075,
        trauma: 0.46,
        sfx: 'chidori',
        vfxColor: '#c084fc',
      });
    }
  }
}

/** Dedicated Sub-skill (E): Tap = Amenotejikara Swap (Kunai or Opponent!) | Hold = Bansho Ten'in + Amaterasu Spikes */
export function castSasukeSubskill(state: BattleState, f: Fighter, held: boolean): boolean {
  const opp = getOpponent(state, f.id);

  if (held) {
    // Hold E (40 Eye Power): Bansho Ten'in (Universal Pull) + Kagutsuchi Blaze Spikes!
    if (f.eyePower < 40 || f.subskillCd > 0) return false;
    f.eyePower -= 40;
    f.subskillCd = state.config.mode === 'practice' && state.practice.noSkillCd ? 0.5 : 6.0;
    f.state = 'subskill';
    f.stateTimer = 0;
    f.stateDuration = 0.44;
    f.currentMoveId = 'sasuke_bansho_tenin';
    f.moveHitApplied = false;
    f.vx = 0;
    f.facing = opp.x >= f.x ? 1 : -1;

    audio.playSfx('swap');
    addTrauma(state, 0.38);
    spawnTagPopup(state, f.x, f.y, 88, '萬象天引 · 炎遁千本!', '#d8b4fe', 1.2);

    // Pull opponent violently toward Sasuke if within 420px!
    if (opp.state !== 'ultimate' && opp.invincibleTimer <= 0 && Math.abs(opp.x - f.x) <= 440) {
      opp.x = Math.max(65, Math.min(ARENA_WIDTH - 155, f.x + f.facing * 64));
      opp.y = f.y;
      spawnHitParticles(state, opp.x, opp.y, 28, '#9333ea', 16);
      applyHit(state, {
        ownerId: f.id,
        moveId: 'sasuke_bansho_spikes',
        x: opp.x,
        y: opp.y,
        z: 28,
        rx: 88,
        ry: 55,
        rz: 75,
        damage: 76,
        hitstun: 0.52,
        knockX: f.facing * 75,
        knockZ: 345,
        sweepGround: true,
        applyBurn: 2.8,
        protectionAdd: 12,
        orbGain: 1,
        hitstop: 0.075,
        trauma: 0.48,
        sfx: 'heavyHit',
        vfxColor: '#a855f7',
      });
    }
    return true;
  }

  // Tap E (30 Eye Power): Amenotejikara! Instant swap with Kunai Marker (or Opponent if no Kunai)
  if (f.eyePower < 30 || f.subskillCd > 0) return false;
  f.eyePower -= 30;
  f.subskillCd = state.config.mode === 'practice' && state.practice.noSkillCd ? 0.5 : 4.0;
  f.invincibleTimer = Math.max(f.invincibleTimer, 0.32);

  const oldX = f.x;
  const oldY = f.y;
  f.afterimages.push({
    x: oldX,
    y: oldY,
    z: f.z,
    facing: f.facing,
    alpha: 1,
    color: '#a855f7',
    state: f.state,
  });
  spawnHitParticles(state, oldX, oldY, 26, '#c084fc', 14);

  if (f.kunaiMarker) {
    // Swap with Kunai Marker! Leave new marker at old position for mindgames!
    f.x = f.kunaiMarker.x;
    f.y = f.kunaiMarker.y;
    f.kunaiMarker = { x: oldX, y: oldY, timer: 0, maxTimer: 5.0 };
    spawnTagPopup(state, f.x, f.y, 82, '天手力·苦無換位!', '#d8b4fe', 1.18);
  } else {
    // Direct swap with opponent for backstab!
    const targetX = opp.x;
    const targetY = opp.y;
    if (opp.state !== 'ultimate' && opp.invincibleTimer <= 0) {
      opp.x = oldX;
      opp.y = oldY;
    }
    f.x = targetX;
    f.y = targetY;
    spawnTagPopup(state, f.x, f.y, 82, '天手力!', '#d8b4fe', 1.18);
  }

  f.facing = opp.x >= f.x ? 1 : -1;
  f.state = 'idle'; // Cancels recovery immediately!
  f.stateTimer = 0;
  spawnHitParticles(state, f.x, f.y, 26, '#a855f7', 14);
  audio.playSfx('swap');
  return true;
}

export function castSasukeSkill1(state: BattleState, f: Fighter, held: boolean): boolean {
  // Hold K (35 Eye Power): Six Paths Black Chidori Blink Strike!
  if (held && f.skill1Cd <= 0 && f.eyePower >= 35) {
    f.eyePower -= 35;
    f.state = 'skill1';
    f.stateTimer = 0;
    f.stateDuration = 0.42;
    f.currentMoveId = 'sasuke_s1_hold_black_chidori';
    f.moveHitApplied = false;
    f.skill1Phase = 0;
    f.skill1Window = 0;
    f.skill1Cd = state.config.mode === 'practice' && state.practice.noSkillCd ? 0.4 : f.skill1MaxCd;
    f.invincibleTimer = Math.max(f.invincibleTimer, 0.25);

    const opp = getOpponent(state, f.id);
    f.afterimages.push({
      x: f.x,
      y: f.y,
      z: f.z,
      facing: f.facing,
      alpha: 0.95,
      color: '#1e1b4b',
      state: 'skill1',
    });
    const behindX = Math.max(65, Math.min(ARENA_WIDTH - 155, opp.x - opp.facing * 75));
    f.x = behindX;
    f.y = opp.y;
    f.facing = opp.x >= f.x ? 1 : -1;
    f.vx = f.facing * 260;

    audio.playSfx('chidori');
    spawnTagPopup(state, f.x, f.y, 86, '六道·黑千鳥瞬殺!', '#a855f7', 1.2);
    return true;
  }

  const isPhase2 = f.skill1Phase === 1 && f.skill1Window > 0;
  if (!isPhase2 && f.skill1Cd > 0) return false;

  f.state = 'skill1';
  f.stateTimer = 0;
  f.moveHitApplied = false;
  f.moveSubFlags = {};

  if (!isPhase2) {
    // Phase 1: Chidori Sharp Spear + plants Amenotejikara Kunai Marker!
    f.currentMoveId = 'sasuke_s1_p1';
    f.stateDuration = 0.36;
    f.skill1Phase = 1;
    f.skill1Window = 4.2;
    f.vx = f.facing * 60;
    audio.playSfx('chidori');
  } else {
    // Phase 2: Chidori Stream (360° paralyze burst!)
    f.currentMoveId = 'sasuke_s1_p2';
    f.stateDuration = 0.38;
    f.skill1Phase = 0;
    f.skill1Window = 0;
    f.skill1Cd = state.config.mode === 'practice' && state.practice.noSkillCd ? 0.4 : f.skill1MaxCd;
    f.vx = 0;
    audio.playSfx('chidori');
  }
  return true;
}

export function updateSasukeSkill1(state: BattleState, f: Fighter) {
  if (f.currentMoveId === 'sasuke_s1_p1' && !f.moveHitApplied && f.stateTimer >= 0.09) {
    f.moveHitApplied = true;
    const tipX = Math.max(68, Math.min(ARENA_WIDTH - 158, f.x + f.facing * 220));
    f.kunaiMarker = { x: tipX, y: f.y, timer: 0, maxTimer: 7.0 };

    state.projectiles.push({
      id: `s_spear_${f.id}_${state.timeElapsed}`,
      ownerId: f.id,
      kind: 'chidori_spear',
      x: f.x + f.facing * 135,
      y: f.y,
      z: f.z + 30,
      vx: f.facing * 120,
      vy: 0,
      vz: 0,
      facing: f.facing,
      radiusX: 132,
      radiusY: 38,
      radiusZ: 48,
      life: 0,
      maxLife: 0.28,
      damage: 64,
      hitInterval: 0.25,
      hitTimer: 0,
      hitsRemaining: 1,
      knockX: f.facing * 125,
      knockZ: 245,
      protectionAdd: 11,
      orbOnHit: true,
      orbGranted: false,
      sweepGround: true,
      clashPower: 1,
      color: '#60a5fa',
      secondaryColor: '#e0f2fe',
      scale: 1.15,
      rotation: 0,
    });
  } else if (f.currentMoveId === 'sasuke_s1_p2' && !f.moveHitApplied && f.stateTimer >= 0.1) {
    f.moveHitApplied = true;
    state.projectiles.push({
      id: `s_stream_${f.id}_${state.timeElapsed}`,
      ownerId: f.id,
      kind: 'chidori_stream',
      x: f.x,
      y: f.y,
      z: 28,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: f.facing,
      radiusX: 125,
      radiusY: 72,
      radiusZ: 80,
      life: 0,
      maxLife: 0.34,
      damage: 58,
      hitInterval: 0.3,
      hitTimer: 0,
      hitsRemaining: 1,
      knockX: f.facing * 90,
      knockZ: 210,
      protectionAdd: 10,
      orbOnHit: true,
      orbGranted: false,
      sweepGround: true,
      applyParalyze: 0.85,
      color: '#38bdf8',
      secondaryColor: '#ffffff',
      scale: 1.3,
      rotation: 0,
    });
  } else if (f.currentMoveId === 'sasuke_s1_hold_black_chidori' && !f.moveHitApplied && f.stateTimer >= 0.11) {
    f.moveHitApplied = true;
    spawnHitParticles(state, f.x + f.facing * 52, f.y, 28, '#1e1b4b', 18);
    applyHit(state, {
      ownerId: f.id,
      moveId: 'sasuke_black_chidori',
      x: f.x + f.facing * 58,
      y: f.y,
      z: 30,
      rx: 84,
      ry: 50,
      rz: 66,
      damage: 94,
      hitstun: 0.56,
      knockX: f.facing * 200,
      knockZ: 375,
      sweepGround: true,
      breakArmor: true,
      protectionAdd: 14,
      orbGain: 1,
      hitstop: 0.085,
      trauma: 0.54,
      sfx: 'chidori',
      vfxColor: '#a855f7',
    });
  }
}

export function castSasukeSkill2(state: BattleState, f: Fighter, held: boolean): boolean {
  const isPhase2 = f.skill2Phase === 1 && f.skill2Window > 0;
  if (!isPhase2 && f.skill2Cd > 0) return false;

  // Combo Skill (K -> L, 50 Eye Power): Rinnegan Chibaku Tensei (Planetary Devastation)!
  if (!isPhase2 && f.skill1Phase === 1 && f.skill1Window > 0 && f.eyePower >= 50) {
    f.eyePower -= 50;
    f.state = 'skill2';
    f.stateTimer = 0;
    f.stateDuration = 0.56;
    f.currentMoveId = 'sasuke_combo_chibaku';
    f.moveHitApplied = false;
    f.skill1Phase = 0;
    f.skill1Window = 0;
    f.skill1Cd = state.config.mode === 'practice' && state.practice.noSkillCd ? 0.4 : f.skill1MaxCd;
    f.skill2Cd = state.config.mode === 'practice' && state.practice.noSkillCd ? 0.4 : f.skill2MaxCd;
    f.superArmorTimer = Math.max(f.superArmorTimer, 0.56);
    audio.playSfx('ultimate');
    spawnTagPopup(state, f.x, f.y, 92, '組合技·輪迴眼地爆天星!', '#c084fc', 1.28);
    return true;
  }

  // Hold L (50 Eye Power): Half-Susanoo Armored Form (4.5s Super Armor + Huge Katana Normals!)
  if (held && !isPhase2 && f.eyePower >= 50) {
    f.eyePower -= 50;
    f.state = 'skill2';
    f.stateTimer = 0;
    f.stateDuration = 0.4;
    f.currentMoveId = 'sasuke_s2_hold_susanoo';
    f.moveHitApplied = true;
    f.skill2Cd = state.config.mode === 'practice' && state.practice.noSkillCd ? 0.5 : f.skill2MaxCd;
    f.susanooFormTimer = 4.5;
    f.superArmorTimer = Math.max(f.superArmorTimer, 4.5);
    audio.playSfx('susanoo');
    addTrauma(state, 0.45);
    spawnHitParticles(state, f.x, f.y, 28, '#a855f7', 22);
    spawnTagPopup(state, f.x, f.y, 88, '須佐能乎·半身武裝!', '#d8b4fe', 1.22);
    return true;
  }

  f.state = 'skill2';
  f.stateTimer = 0;
  f.moveHitApplied = false;
  f.moveSubFlags = {};

  if (!isPhase2) {
    // Phase 1: Susanoo Ribcage Counter + Preta Path Projectile Absorb!
    f.currentMoveId = 'sasuke_s2_p1';
    f.stateDuration = 0.58;
    f.skill2Phase = 1;
    f.skill2Window = 4.4;
    f.counterTimer = 0.58;
    f.superArmorTimer = Math.max(f.superArmorTimer, 0.58);
    f.vx = 0;
    audio.playSfx('susanoo');
  } else {
    // Phase 2: Susanoo Blaze Release Arrow + Black Flame patch (for 蹭豆!)
    f.currentMoveId = 'sasuke_s2_p2';
    f.stateDuration = 0.44;
    f.skill2Phase = 0;
    f.skill2Window = 0;
    f.skill2Cd = state.config.mode === 'practice' && state.practice.noSkillCd ? 0.4 : f.skill2MaxCd;
    f.vx = -f.facing * 50;
    audio.playSfx('susanoo');
  }
  return true;
}

export function updateSasukeSkill2(state: BattleState, f: Fighter) {
  if (f.currentMoveId === 'sasuke_s2_p1' && !f.moveHitApplied && f.stateTimer >= 0.14) {
    f.moveHitApplied = true;
    spawnHitParticles(state, f.x, f.y, 20, '#a855f7', 16);
    applyHit(state, {
      ownerId: f.id,
      moveId: 'sasuke_s2_ribcage',
      x: f.x,
      y: f.y,
      z: 30,
      rx: 94,
      ry: 54,
      rz: 74,
      damage: 48,
      hitstun: 0.42,
      knockX: f.facing * 170,
      knockZ: 280,
      sweepGround: true,
      protectionAdd: 10,
      orbGain: 1,
      hitstop: 0.055,
      trauma: 0.34,
      sfx: 'susanoo',
      vfxColor: '#a855f7',
    });
  } else if (f.currentMoveId === 'sasuke_s2_p2' && !f.moveHitApplied && f.stateTimer >= 0.15) {
    f.moveHitApplied = true;
    state.projectiles.push({
      id: `s_arrow_${f.id}_${state.timeElapsed}`,
      ownerId: f.id,
      kind: 'susanoo_arrow',
      x: f.x + f.facing * 58,
      y: f.y,
      z: 36,
      vx: f.facing * 650,
      vy: 0,
      vz: 0,
      facing: f.facing,
      radiusX: 58,
      radiusY: 40,
      radiusZ: 54,
      life: 0,
      maxLife: 0.85,
      damage: 54,
      hitInterval: 0.3,
      hitTimer: 0,
      hitsRemaining: 1,
      knockX: f.facing * 160,
      knockZ: 280,
      protectionAdd: 10,
      orbOnHit: true,
      orbGranted: false,
      sweepGround: true,
      applyBurn: 3.0,
      clashPower: 2,
      color: '#a855f7',
      secondaryColor: '#111827',
      scale: 1.25,
      rotation: 0,
    });
    state.projectiles.push({
      id: `s_flame_${f.id}_${state.timeElapsed}`,
      ownerId: f.id,
      kind: 'black_flame',
      x: f.x + f.facing * 165,
      y: f.y,
      z: 18,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: f.facing,
      radiusX: 70,
      radiusY: 48,
      radiusZ: 58,
      life: 0,
      maxLife: 2.2,
      damage: 16,
      hitInterval: 0.28,
      hitTimer: 0,
      hitsRemaining: 6,
      knockX: 0,
      knockZ: 120,
      protectionAdd: 3,
      orbOnHit: true,
      orbGranted: false,
      sweepGround: true,
      applyBurn: 2.5,
      color: '#1e1b4b',
      secondaryColor: '#c084fc',
      scale: 1.25,
      rotation: 0,
    });
  } else if (f.currentMoveId === 'sasuke_combo_chibaku' && !f.moveHitApplied && f.stateTimer >= 0.2) {
    f.moveHitApplied = true;
    const opp = getOpponent(state, f.id);
    const cx = Math.abs(opp.x - f.x) < 380 ? opp.x : f.x + f.facing * 200;
    const cy = Math.abs(opp.x - f.x) < 380 ? opp.y : f.y;
    state.projectiles.push({
      id: `s_chibaku_${f.id}_${state.timeElapsed}`,
      ownerId: f.id,
      kind: 'chibaku_tensei',
      x: cx,
      y: cy,
      z: 68,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: f.facing,
      radiusX: 135,
      radiusY: 95,
      radiusZ: 125,
      life: 0,
      maxLife: 1.55,
      damage: 34,
      hitInterval: 0.22,
      hitTimer: 0,
      hitsRemaining: 6,
      knockX: 0,
      knockZ: 280,
      protectionAdd: 4,
      orbOnHit: true,
      orbGranted: false,
      sweepGround: true,
      pullStrength: 0.34,
      breakArmor: true,
      clashPower: 4,
      color: '#09090b',
      secondaryColor: '#c084fc',
      scale: 1.65,
      rotation: 0,
    });
  }
}

export function castSasukeUltimate(state: BattleState, f: Fighter): boolean {
  if (f.orbs < f.maxOrbs) return false;
  f.orbs = 0;
  f.state = 'ultimate';
  f.stateTimer = 0;
  f.stateDuration = 1.65;
  f.currentMoveId = 'sasuke_ult';
  f.moveHitApplied = false;
  f.moveSubFlags = {};
  f.vx = 0;
  f.vy = 0;
  f.invincibleTimer = Math.max(f.invincibleTimer, 1.55);

  audio.playSfx('ultimate');
  state.ultimateFreezeTimer = 0.55;
  addTrauma(state, 0.72);
  state.flashAlpha = 0.42;
  state.flashColor = '#a855f7';

  state.cutin = {
    assetKey: 'sasuke_ult_cutin',
    title: '須佐能乎·因陀羅之矢',
    subtitle: 'COMPLETE SUSANOO · INDRA\'S ARROW',
    accentColor: '#c084fc',
    side: f.id === 'p1' ? 'left' : 'right',
    life: 0,
    maxLife: 1.55,
    isUltimate: true,
  };

  return true;
}

export function updateSasukeUltimate(state: BattleState, f: Fighter) {
  if (!f.moveSubFlags['arrow'] && f.stateTimer >= 0.44) {
    f.moveSubFlags['arrow'] = true;
    audio.playSfx('chidori');
    addTrauma(state, 0.68);

    state.projectiles.push({
      id: `s_ult_indra_${f.id}_${state.timeElapsed}`,
      ownerId: f.id,
      kind: 'indras_arrow',
      x: f.x + f.facing * 85,
      y: f.y,
      z: 48,
      vx: f.facing * 690,
      vy: 0,
      vz: 0,
      facing: f.facing,
      radiusX: 148,
      radiusY: 118,
      radiusZ: 122,
      life: 0,
      maxLife: 1.15,
      damage: 48,
      hitInterval: 0.12,
      hitTimer: 0,
      hitsRemaining: 6,
      knockX: f.facing * 150,
      knockZ: 310,
      protectionAdd: 3,
      orbOnHit: false,
      orbGranted: true,
      sweepGround: true,
      breakArmor: true,
      clashPower: 5,
      color: '#a855f7',
      secondaryColor: '#38bdf8',
      scale: 2.1,
      rotation: 0,
      isUltimate: true,
    });
  }

  if (!f.moveSubFlags['burst'] && f.stateTimer >= 1.05) {
    f.moveSubFlags['burst'] = true;
    state.flashAlpha = 0.5;
    state.flashColor = '#e9d5ff';
    addTrauma(state, 0.88);
    audio.playSfx('ko');
    applyHit(state, {
      ownerId: f.id,
      moveId: 'sasuke_ult_finisher',
      x: f.x + f.facing * 255,
      y: f.y,
      z: 48,
      rx: 272,
      ry: 138,
      rz: 148,
      damage: 125,
      hitstun: 0.74,
      knockX: f.facing * 130,
      knockZ: 440,
      sweepGround: true,
      breakArmor: true,
      protectionAdd: 12,
      hitstop: 0.1,
      trauma: 0.85,
      sfx: 'chidori',
      vfxColor: '#c084fc',
      isFinisher: true,
    });
  }
}
