// Bone angles for the rigged villager models. The arm bones hang from the shoulders, so a negative
// rotation.z raises the right arm (character's right, -x) out to the side and a positive one the left.
// lift is how far the waving arm rises from where it hangs, in radians. Phoebe keeps both hands on
// her guitar, so she greets with a nod and a harder strum instead.
export const VILLAGER_STYLE = {
  chandler: { wave: 'right', lift: 2.6 },
  joey: { wave: 'right', lift: 2.75 },
  monica: { wave: 'right', lift: 2.35 },
  phoebe: { strum: 'right' },
  rachel: { wave: 'left', lift: 2.35, sip: 'right' },
  ross: { wave: 'right', lift: 2.45 },
};

const SIDE = { right: -1, left: 1 };
const ease = x => x * x * (3 - 2 * x);
// Rises over the first fifth of a 0..1 action and falls over the last fifth.
const envelope = x => ease(Math.max(0, Math.min(1, x / 0.2, (1 - x) / 0.2)));

// wave, sip and fall run from 0 to 1. turn is the head's yaw toward the player in radians.
export function poseVillager(rig, { t, wave = 0, sip = 0, fall = 0, turn = 0, talking = false }) {
  const style = VILLAGER_STYLE[rig.character];
  const breath = Math.sin(t * 2.1);
  const arms = { left: rig.left, right: rig.right };
  for (const [name, bone] of Object.entries(arms)) {
    bone.rotation.set(0, 0, SIDE[name] * 0.03 * breath);
  }

  const raise = envelope(wave);
  if (style.strum) {
    const bone = arms[style.strum];
    const stroke = Math.sin(t * (9.5 + 4 * raise));
    bone.rotation.x = (0.12 + 0.06 * raise) * Math.sign(stroke) * Math.abs(stroke) ** 0.6;
  }

  const sipLift = envelope(sip);
  if (style.sip && sipLift > 0) {
    const bone = arms[style.sip];
    bone.rotation.x = -0.62 * sipLift;
    bone.rotation.y = -SIDE[style.sip] * 0.5 * sipLift;
    bone.rotation.z += SIDE[style.sip] * 0.08 * sipLift;
  }

  if (style.wave && raise > 0) {
    const bone = arms[style.wave];
    const swing = 0.32 * Math.sin(t * 11) * raise;
    bone.rotation.x = 0.6 * raise;
    bone.rotation.z = SIDE[style.wave] * (style.lift * raise + swing);
  }

  if (fall > 0) {
    const flail = Math.sin(Math.PI * Math.min(fall * 2.5, 1));
    arms.left.rotation.z += 1.3 * flail;
    arms.right.rotation.z -= 1.3 * flail;
    arms.left.rotation.x -= 0.4 * flail;
    arms.right.rotation.x -= 0.4 * flail;
  }

  // Lean away from the waving arm. Without a waving arm, a bigger happy tilt and nod.
  const tilt = style.wave ? SIDE[style.wave] * 0.12 : 0.24;
  const nod = style.wave ? 0.1 : 0.12 + 0.08 * Math.sin(t * 7);
  rig.spine.rotation.set(0.026 * breath + raise * 0.05, turn * 0.35, 0.045 * Math.sin(t * 1.45) - tilt * raise * 0.4);
  rig.head.rotation.set(
    -0.035 * breath + raise * nod + sipLift * 0.18 + (talking ? 0.065 * Math.sin(t * 5) : 0),
    turn * 0.6 + 0.06 * Math.sin(t),
    0.055 * Math.sin(t * 1.7) + tilt * raise,
  );
}
