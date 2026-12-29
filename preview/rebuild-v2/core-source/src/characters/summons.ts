import { audio } from '../engine/audio';
import { addTrauma, spawnHitParticles } from '../engine/combat';
import { BattleState, Fighter, SummonId } from '../engine/types';

export interface SummonMeta {
  id: SummonId;
  name: string;
  assetKey: string;
  color: string;
  desc: string;
}

export const SUMMON_META: Record<SummonId, SummonMeta> = {
  gamakichi: {
    id: 'gamakichi',
    name: '通靈·蛤蟆吉',
    assetKey: 'summon_gamakichi',
    color: '#38bdf8',
    desc: '水鐵炮高浮空起手，並賦予攻擊力提升10秒',
  },
  enma: {
    id: 'enma',
    name: '通靈·猿魔',
    assetKey: 'summon_enma',
    color: '#f97316',
    desc: '金剛如意棒大範圍連續橫掃擊飛',
  },
  panda: {
    id: 'panda',
    name: '通靈·熊貓',
    assetKey: 'summon_panda',
    color: '#eab308',
    desc: '從天砸地重創周圍敵人，並獲得4秒霸體護盾',
  },
};

export function castSummon(state: BattleState, fighter: Fighter): boolean {
  if (fighter.summonCd > 0) return false;
  if (fighter.summonIndex >= fighter.summons.length) return false;
  if (
    fighter.state === 'hitstun' ||
    fighter.state === 'launched' ||
    fighter.state === 'knockdown' ||
    fighter.state === 'dead' ||
    fighter.state === 'ultimate'
  ) {
    return false;
  }

  const summonId = fighter.summons[fighter.summonIndex];
  const meta = SUMMON_META[summonId];

  // In practice mode with noSkillCd, cycle summons infinitely!
  if (state.config.mode === 'practice' && state.practice.noSkillCd) {
    fighter.summonIndex = (fighter.summonIndex + 1) % fighter.summons.length;
    fighter.summonCd = 1.0;
  } else {
    fighter.summonIndex += 1;
    fighter.summonCd = fighter.summonMaxCd;
  }

  audio.playSfx('summon');
  addTrauma(state, 0.52);

  // Trigger Naruto Mobile style diagonal summon Cut-in banner!
  state.cutin = {
    assetKey: meta.assetKey,
    title: meta.name,
    subtitle: meta.desc,
    accentColor: meta.color,
    side: fighter.id === 'p1' ? 'left' : 'right',
    life: 0,
    maxLife: 1.15,
    isUltimate: false,
  };

  spawnHitParticles(state, fighter.x + fighter.facing * 45, fighter.y, 12, '#f8fafc', 18);

  if (summonId === 'gamakichi') {
    fighter.atkBuffTimer = Math.max(fighter.atkBuffTimer, 10.0);
    state.projectiles.push({
      id: `gamakichi_${fighter.id}_${state.timeElapsed}`,
      ownerId: fighter.id,
      kind: 'gamakichi_water',
      x: fighter.x + fighter.facing * 50,
      y: fighter.y,
      z: 28,
      vx: fighter.facing * 520,
      vy: 0,
      vz: 0,
      facing: fighter.facing,
      radiusX: 72,
      radiusY: 55,
      radiusZ: 85,
      life: 0,
      maxLife: 0.95,
      damage: 42,
      hitInterval: 0.18,
      hitTimer: 0,
      hitsRemaining: 3,
      knockX: fighter.facing * 120,
      knockZ: 460,
      protectionAdd: 8,
      orbOnHit: false,
      orbGranted: false,
      sweepGround: true,
      color: '#38bdf8',
      secondaryColor: '#f97316',
      scale: 1.35,
      rotation: 0,
    });
  } else if (summonId === 'enma') {
    state.projectiles.push({
      id: `enma_${fighter.id}_${state.timeElapsed}`,
      ownerId: fighter.id,
      kind: 'enma_sweep',
      x: fighter.x + fighter.facing * 85,
      y: fighter.y,
      z: 30,
      vx: fighter.facing * 190,
      vy: 0,
      vz: 0,
      facing: fighter.facing,
      radiusX: 125,
      radiusY: 75,
      radiusZ: 90,
      life: 0,
      maxLife: 1.1,
      damage: 36,
      hitInterval: 0.22,
      hitTimer: 0,
      hitsRemaining: 4,
      knockX: fighter.facing * 230,
      knockZ: 340,
      protectionAdd: 8,
      orbOnHit: false,
      orbGranted: false,
      sweepGround: true,
      color: '#fb923c',
      secondaryColor: '#fde047',
      scale: 1.4,
      rotation: 0,
    });
  } else if (summonId === 'panda') {
    fighter.superArmorTimer = Math.max(fighter.superArmorTimer, 4.0);
    state.projectiles.push({
      id: `panda_${fighter.id}_${state.timeElapsed}`,
      ownerId: fighter.id,
      kind: 'panda_smash',
      x: fighter.x + fighter.facing * 60,
      y: fighter.y,
      z: 24,
      vx: 0,
      vy: 0,
      vz: 0,
      facing: fighter.facing,
      radiusX: 145,
      radiusY: 85,
      radiusZ: 105,
      life: 0,
      maxLife: 0.7,
      damage: 110,
      hitInterval: 0.5,
      hitTimer: 0,
      hitsRemaining: 1,
      knockX: fighter.facing * 210,
      knockZ: 450,
      protectionAdd: 16,
      orbOnHit: false,
      orbGranted: false,
      sweepGround: true,
      breakArmor: true,
      color: '#facc15',
      secondaryColor: '#ffffff',
      scale: 1.5,
      rotation: 0,
    });
  }

  return true;
}
