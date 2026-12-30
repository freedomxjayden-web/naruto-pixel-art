import {
  ARENA_MAX_Y,
  ARENA_MIN_Y,
  ARENA_WIDTH,
  BattleState,
  Fighter,
  VIEW_WIDTH,
} from './types';

const GRAVITY = 1560;

export function updateFighterPhysics(f: Fighter, dt: number, state: BattleState) {
  // Smoothly spring Squash & Stretch back to (1, 1)
  f.squashX += (1 - f.squashX) * Math.min(1, dt * 16);
  f.squashY += (1 - f.squashY) * Math.min(1, dt * 16);

  // Horizontal & Depth movement
  f.x += f.vx * dt;
  f.y += f.vy * dt;

  // Vertical Z-axis (air juggle / knockup / bounce)
  if (f.z > 0 || f.vz !== 0) {
    const gravMult = f.protection >= 55 ? 1.5 : 1.0;
    f.vz -= GRAVITY * gravMult * dt;
    f.z += f.vz * dt;

    if (f.z <= 0) {
      f.z = 0;
      // Subtle landing squash!
      f.squashX = 1.18;
      f.squashY = 0.84;
      if (f.state === 'launched') {
        if (f.protection >= 100) {
          f.vz = 0;
          f.vx *= 0.25;
          enterKnockdown(f, true);
        } else if (Math.abs(f.vz) > 250 && f.protection < 82) {
          f.vz = Math.abs(f.vz) * 0.44;
          f.vx *= 0.65;
          spawnGroundDust(state, f.x, f.y);
        } else {
          f.vz = 0;
          f.vx *= 0.3;
          enterKnockdown(f, false);
        }
      } else {
        f.vz = 0;
      }
    }
  }

  // Friction on ground
  if (f.z === 0) {
    if (f.state === 'hitstun' || f.state === 'knockdown' || f.state === 'dead') {
      f.vx *= Math.pow(0.025, dt);
      f.vy *= Math.pow(0.025, dt);
    } else if (f.state !== 'move') {
      f.vx *= Math.pow(0.008, dt);
      f.vy *= Math.pow(0.008, dt);
    }
  } else {
    f.vx *= Math.pow(0.48, dt);
  }

  // Arena bounds clamping (generous right margin so opponent never gets trapped under skill wheel)
  const leftMargin = 58;
  const rightMargin = 148;
  if (f.x < leftMargin) {
    f.x = leftMargin;
    if (f.state === 'launched' && f.vx < -140) {
      f.vx = -f.vx * 0.45;
    } else if (f.vx < 0) {
      f.vx = 0;
    }
  } else if (f.x > ARENA_WIDTH - rightMargin) {
    f.x = ARENA_WIDTH - rightMargin;
    if (f.state === 'launched' && f.vx > 140) {
      f.vx = -f.vx * 0.45;
    } else if (f.vx > 0) {
      f.vx = 0;
    }
  }

  if (f.y < ARENA_MIN_Y) {
    f.y = ARENA_MIN_Y;
    f.vy = 0;
  } else if (f.y > ARENA_MAX_Y) {
    f.y = ARENA_MAX_Y;
    f.vy = 0;
  }
}

export function enterKnockdown(f: Fighter, redProtected: boolean) {
  f.state = 'knockdown';
  f.stateTimer = 0;
  f.stateDuration = redProtected ? 0.44 : 0.6;
  if (redProtected) {
    f.invincibleTimer = Math.max(f.invincibleTimer, 1.35);
    f.protection = 100;
  }
}

export function updateCamera(state: BattleState, dt: number) {
  const midX = (state.p1.x + state.p2.x) * 0.5;
  // Slight rightward lead so both fighters stay clear of the bottom-right skill wheel
  const target = Math.max(0, Math.min(ARENA_WIDTH - VIEW_WIDTH, midX - VIEW_WIDTH * 0.46));
  state.cameraX += (target - state.cameraX) * Math.min(1, dt * 8.5);
  state.cameraZoom += (1 - state.cameraZoom) * Math.min(1, dt * 6);
}

export function spawnGroundDust(state: BattleState, x: number, y: number) {
  if(state.config.corePreview){state.particles.push({x,y,z:14,vx:0,vy:0,vz:0,size:84,color:'#ffffff',alpha:.8,life:0,maxLife:.25,kind:'core_steam'});return;}
  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI * 2 * i) / 8;
    state.particles.push({
      x: x + Math.cos(angle) * 10,
      y,
      z: 4,
      vx: Math.cos(angle) * (45 + Math.random() * 65),
      vy: Math.sin(angle) * 14,
      vz: 32 + Math.random() * 52,
      size: 6 + Math.random() * 4,
      color: '#bae6fd',
      alpha: 0.78,
      life: 0,
      maxLife: 0.32 + Math.random() * 0.14,
      gravity: 240,
      kind: 'smoke',
    });
  }
}
