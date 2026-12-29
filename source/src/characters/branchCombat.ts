import { audio } from '../engine/audio';
import { applyHit, getOpponent, spawnTagPopup } from '../engine/combat';
import type { BattleState, Fighter, Projectile } from '../engine/types';
export type Branch = 'tap' | 'hold' | 'slide' | 'combo';
export const BRANCH_NAMES: Record<string, string[]> = {
  naruto: ['影分身・螺旋丸', '大玉螺旋丸', '查克拉手臂', '熔遁・螺旋手裏劍', '磁遁・螺旋丸', '沸遁・怪力無雙', '影分身・尾獸螺旋連擊', '六道・超大玉螺旋手裏劍'],
  sasuke: ['草薙劍・千鳥', '千鳥銳槍', '千鳥流', '炎遁・加具土命', '須佐能乎・炎遁之箭', '天手力・追斬', '天手力・炎遁千鳥', '因陀羅之矢'],
};
export function moveIndex(f: Fighter) { return Number(f.currentMoveId.split('_').at(-1)) || 0; }
export function castBranch(s: BattleState, f: Fighter, skill: number, branch: Branch): boolean {
  const combo = branch === 'combo' && skill !== 3;
  if (skill === 3 ? f.orbs < 4 : combo ? f.skill1Cd > 0 || f.skill2Cd > 0 || f.orbs < 2 : skill === 1 ? f.skill1Cd > 0 : f.skill2Cd > 0) return false;
  const i = skill === 3 ? 7 : combo ? 6 : (skill - 1) * 3 + (branch === 'hold' ? 1 : branch === 'slide' ? 2 : 0);
  if (f.charId === 'naruto' && i === 4 && f.orbs < 1) return false;
  if (i === 7) f.orbs -= 4;
  else if (combo) { f.orbs -= 2; f.skill1Cd = f.skill2Cd = 18; }
  else { if (skill === 1) f.skill1Cd = 10; else f.skill2Cd = 12; if (f.charId === 'naruto' && i === 4) f.orbs--; }
  f.skill1MaxCd = combo ? 18 : 10; f.skill2MaxCd = combo ? 18 : 12;
  f.state = i === 7 ? 'ultimate' : skill === 2 ? 'skill2' : 'skill1';
  f.currentMoveId = `v2_${f.charId}_${i}`;
  f.stateTimer = 0; f.stateDuration = i === 7 ? 2.15 : combo ? 1.2 : .7;
  f.moveSubFlags = {}; f.moveHitApplied = false; f.queuedAttack = false;
  f.vx = f.vy = 0;
  const opp = getOpponent(s, f.id); f.facing = opp.x >= f.x ? 1 : -1;
  if (i === 7) {
    f.superArmorTimer = 1.9;
    s.cutin = { assetKey: `${f.charId}_ult_cutin`, title: BRANCH_NAMES[f.charId][i], subtitle: '奧義', accentColor: f.charId === 'naruto' ? '#fbbf24' : '#c084fc', side: f.isPlayer ? 'left' : 'right', life: 0, maxLife: .75, isUltimate: true };
    s.ultimateFreezeTimer = .25;
  }
  spawnTagPopup(s, f.x, f.y, 140, BRANCH_NAMES[f.charId][i], f.charId === 'naruto' ? '#fde68a' : '#ddd6fe', .9);
  audio.playSfx(f.charId === 'naruto' ? 'rasengan' : 'chidori');
  return true;
}
function projectile(s: BattleState, f: Fighter, kind: Projectile['kind'], damage: number, ultimate = false) {
  s.projectiles.push({ id: `${f.currentMoveId}_${s.timeElapsed}`, ownerId: f.id, kind,
    x: f.x + f.facing * 65, y: f.y, z: 60, vx: f.facing * (ultimate ? 790 : 650), vy: 0, vz: 0,
    facing: f.facing, radiusX: ultimate ? 100 : 48, radiusY: ultimate ? 75 : 38, radiusZ: ultimate ? 130 : 60,
    life: 0, maxLife: 1.5, damage, hitInterval: .2, hitTimer: 0, hitsRemaining: ultimate ? 3 : 1,
    knockX: f.facing * 220, knockZ: ultimate ? 230 : 100, protectionAdd: ultimate ? 28 : 15,
    orbOnHit: !ultimate, orbGranted: false, sweepGround: ultimate, clashPower: ultimate ? 5 : 2,
    color: f.charId === 'naruto' ? '#fb923c' : '#c084fc', secondaryColor: '#e0f2fe', scale: ultimate ? 1.5 : 1, rotation: 0, isUltimate: ultimate,
    applyBurn: kind === 'black_flame' ? 2 : undefined });
}
export function updateBranch(s: BattleState, f: Fighter) {
  const i = moveIndex(f), n = f.charId === 'naruto', t = f.stateTimer;
  const once = (key: string, at: number, fn: () => void) => { if (t >= at && !f.moveSubFlags[key]) { f.moveSubFlags[key] = true; fn(); } };
  const hit = (damage: number, range = 90, final = false) => applyHit(s, {
    ownerId: f.id, moveId: f.currentMoveId, x: f.x + f.facing * (range * .55), y: f.y, z: 42,
    rx: range, ry: 42, rz: 105, damage, hitstun: .35, knockX: f.facing * (final ? 230 : 35), knockZ: final ? 160 : 0,
    protectionAdd: final ? 18 : 6, orbGain: i < 6 ? 1 : 0, hitstop: final ? .065 : .035, trauma: final ? .3 : .13,
    applySubSeal: n && i === 4 ? 1 : undefined, applyParalyze: !n && i === 2 ? .3 : undefined,
    vfxColor: n ? '#7dd3fc' : '#c4b5fd', isFinisher: final });
  if (i === 7) {
    once('release', .9, () => {
      projectile(s, f, n ? 'giant_rasenshuriken' : 'indras_arrow', 100, true);
      if (n) { projectile(s, f, 'super_bijuu_shuriken', 100, true); s.projectiles.at(-1)!.z = 110; }
      s.trauma = .65; s.flashAlpha = .35;
    });
    return;
  }
  if (i === 6) {
    once('enter', .13, () => { f.vx = f.facing * 540; });
    once('confirm', .26, () => {
      if (hit(30, 105)) {
        f.moveSubFlags.confirmed = true;
        s.cutin = { assetKey: `${f.charId}_combo_cutin`, title: BRANCH_NAMES[f.charId][6], subtitle: '雙技能組合', accentColor: n ? '#fbbf24' : '#c084fc', side: f.isPlayer ? 'left' : 'right', life: 0, maxLife: .22, isUltimate: false };
        s.hitstopTimer = .08;
      }
      f.vx = 0;
    });
    [.48, .7, .94].forEach((at, j) => once(`hit${j}`, at, () => {
      if (!f.moveSubFlags.confirmed) return;
      // Recheck collision on every strike, so substitution escapes follow-ups.
      hit(j === 2 ? 78 : 32, j === 2 ? 120 : 100, j === 2);
    })); return;
  }
  const ranged = n ? i === 3 : i === 3 || i === 4;
  if (ranged) once('release', .29, () => projectile(s, f, n ? 'lava_shuriken' : i === 4 ? 'susanoo_arrow' : 'black_flame', i === 4 ? 130 : 100));
  else {
    once('dash', .12, () => {
      if (!n && i === 5) { const o = getOpponent(s, f.id); f.x = Math.max(35, Math.min(1245, o.x - f.facing * 90)); f.y = o.y; f.invincibleTimer = .08; }
      f.vx = f.facing * (i === 2 && !n ? 0 : 430);
    });
    once('hit', .3, () => { hit(i === 1 ? 135 : 95, !n && i === 1 ? 220 : n && i === 2 ? 145 : 90, true); f.vx = 0; });
  }
}
