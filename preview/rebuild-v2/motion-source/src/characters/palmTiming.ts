/** Existing-pose timing study; these timings do not supply missing in-between drawings. */
export const PALM_TIMING = { plant: .055, drive: .13, contact: .25, brake: .30, compression: .43, recover: .50 } as const;

export function palmPoseAt(t: number): { name: string; index: number } {
  if (t < PALM_TIMING.plant) return { name: 'kick', index: 3 };
  if (t < .11) return { name: 'dash_palm', index: 0 };
  if (t < PALM_TIMING.contact) return { name: 'dash_palm', index: 1 };
  if (t < PALM_TIMING.recover) return { name: 'dash_palm', index: 2 };
  return { name: 'dash_palm', index: 3 };
}
