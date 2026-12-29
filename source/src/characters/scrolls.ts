import { audio } from '../engine/audio';
import { applyHit, getOpponent, spawnHitParticles } from '../engine/combat';
import { BattleState, Fighter, ScrollId } from '../engine/types';

export interface ScrollMeta {
  id: ScrollId;
  name: string;
  shortName: string;
  cd: number;
  color: string;
  desc: string;
}

export const SCROLL_META: Record<ScrollId, ScrollMeta> = {
  bati: {
    id: 'bati',
    name: '禁術·陰愈傷滅',
    shortName: '霸體',
    cd: 26,
    color: '#f59e0b',
    desc: '獲得4.5秒金身霸體，免疫僵直浮空並提升移速',
  },
  qixuan: {
    id: 'qixuan',
    name: '風遁·氣旋',
    shortName: '氣旋',
    cd: 18,
    color: '#38bdf8',
    desc: '周身爆發龍捲風吸附周圍敵人並造成浮空',
  },
  san: {
    id: 'san',
    name: '封印術·散',
    shortName: '散',
    cd: 16,
    color: '#e879f9',
    desc: '大範圍驅散敵方霸體、擊退並大幅減速4秒',
  },
  leidian: {
    id: 'leidian',
    name: '雷遁·雷電擊',
    shortName: '雷電擊',
    cd: 14,
    color: '#60a5fa',
    desc: '在目標頭頂降下落雷，瞬發遠程僵直起手神器',
  },
};

export function castScroll(state: BattleState, fighter: Fighter): boolean {
  if (fighter.scrollCd > 0) return false;
  if (
    fighter.state === 'hitstun' ||
    fighter.state === 'launched' ||
    fighter.state === 'knockdown' ||
    fighter.state === 'dead' ||
    fighter.state === 'ultimate'
  ) {
    return false;
  }

  const meta = SCROLL_META[fighter.scrollId];
  fighter.scrollCd = state.config.mode === 'practice' && state.practice.noSkillCd ? 0.5 : meta.cd;
  fighter.scrollMaxCd = meta.cd;

  audio.playSfx('scroll');
  state.damageNumbers.push({
    x: fighter.x,
    y: fighter.y,
    z: fighter.z + 78,
    text: `秘卷·${meta.shortName}`,
    color: meta.color,
    life: 0,
    maxLife: 0.9,
    scale: 1.15,
  });

  const opp = getOpponent(state, fighter.id);

  switch (fighter.scrollId) {
    case 'bati': {
      fighter.superArmorTimer = Math.max(fighter.superArmorTimer, 4.5);
      spawnHitParticles(state, fighter.x, fighter.y, fighter.z, '#fbbf24', 18);
      break;
    }
    case 'qixuan': {
      state.projectiles.push({
        id: `qixuan_${fighter.id}_${state.timeElapsed}`,
        ownerId: fighter.id,
        kind: 'qixuan_vortex',
        x: fighter.x,
        y: fighter.y,
        z: 24,
        vx: 0,
        vy: 0,
        vz: 0,
        facing: fighter.facing,
        radiusX: 115,
        radiusY: 62,
        radiusZ: 95,
        life: 0,
        maxLife: 1.5,
        damage: 18,
        hitInterval: 0.22,
        hitTimer: 0,
        hitsRemaining: 7,
        knockX: 0,
        knockZ: 280,
        protectionAdd: 4,
        orbOnHit: false,
        orbGranted: false,
        sweepGround: true,
        pullStrength: 0.22,
        color: '#38bdf8',
        secondaryColor: '#e0f2fe',
        scale: 1.2,
        rotation: 0,
      });
      break;
    }
    case 'san': {
      spawnHitParticles(state, fighter.x, fighter.y, fighter.z + 10, '#e879f9', 22);
      state.particles.push({
        x: fighter.x,
        y: fighter.y,
        z: 26,
        vx: 0,
        vy: 0,
        vz: 0,
        size: 130,
        color: '#e879f9',
        alpha: 0.95,
        life: 0,
        maxLife: 0.35,
        kind: 'ring',
      });
      applyHit(state, {
        ownerId: fighter.id,
        moveId: 'scroll_san',
        x: fighter.x,
        y: fighter.y,
        z: 30,
        rx: 175,
        ry: 85,
        rz: 90,
        damage: 55,
        hitstun: 0.45,
        knockX: (opp.x >= fighter.x ? 1 : -1) * 260,
        knockZ: 220,
        protectionAdd: 10,
        breakArmor: true,
        applySlow: 4.0,
        sweepGround: true,
        hitstop: 0.08,
        trauma: 0.45,
        vfxColor: '#e879f9',
      });
      break;
    }
    case 'leidian': {
      // Locks onto opponent position if within 360px
      const targetX =
        Math.abs(opp.x - fighter.x) <= 370
          ? opp.x
          : fighter.x + fighter.facing * 240;
      const targetY = Math.abs(opp.x - fighter.x) <= 370 ? opp.y : fighter.y;
      audio.playSfx('chidori');
      state.projectiles.push({
        id: `leidian_${fighter.id}_${state.timeElapsed}`,
        ownerId: fighter.id,
        kind: 'lightning_bolt',
        x: targetX,
        y: targetY,
        z: 40,
        vx: 0,
        vy: 0,
        vz: 0,
        facing: fighter.facing,
        radiusX: 52,
        radiusY: 42,
        radiusZ: 130,
        life: 0,
        maxLife: 0.42,
        damage: 72,
        hitInterval: 0.35,
        hitTimer: 0,
        hitsRemaining: 1,
        knockX: fighter.facing * 60,
        knockZ: 240,
        protectionAdd: 12,
        orbOnHit: false,
        orbGranted: false,
        sweepGround: true,
        color: '#60a5fa',
        secondaryColor: '#ffffff',
        scale: 1.1,
        rotation: 0,
      });
      break;
    }
  }

  return true;
}
