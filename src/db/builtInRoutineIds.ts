/**
 * Ids of the built-in warm-ups and stretches, in the order they are listed. The routines are a lazy
 * chunk: this list tells whether any are missing without downloading it.
 * Adding one to `seedStretchRoutines.ts`? Add its id here too, or existing users never get it.
 */
export const BUILT_IN_ROUTINE_IDS: readonly string[] = [
  'dynamic_leg', 'dynamic_push', 'dynamic_pull', 'dynamic_upper', 'dynamic_full_body',
  'static_leg', 'static_push', 'static_pull', 'static_upper', 'static_full_body',
  'snack_desk_back', 'snack_squat_depth', 'snack_grip_forearm',
];
