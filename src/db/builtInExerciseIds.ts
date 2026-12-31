/**
 * Ids of the built-in library, in its curated order. The exercises themselves are a large lazy
 * chunk: this list tells whether any are missing without downloading it.
 * Adding one to `seedExercises.ts`? Add its id here too, or existing users never get it.
 */
export const BUILT_IN_EXERCISE_IDS: readonly string[] = [
  'barbell_back_squat', 'low_bar_squat', 'front_squat', 'pause_squat', 'pin_squat', 'safety_bar_squat',
  'bench_press', 'pause_bench_press', 'close_grip_bench_press', 'spoto_press', 'incline_bench_press',
  'floor_press', 'conventional_deadlift', 'sumo_deadlift', 'deficit_deadlift', 'romanian_deadlift',
  'block_pull', 'trap_bar_deadlift', 'barbell_row', 'chest_supported_row_machine', 'incline_db_bench_row',
  'seated_cable_row', 'one_arm_db_row', 'overhead_press', 'seated_db_shoulder_press', 'machine_chest_press',
  'dumbbell_bench_press', 'dips', 'weighted_pull_up', 'lat_pulldown', 'bulgarian_split_squat',
  'walking_lunge', 'hack_squat', 'leg_press', 'pendulum_squat', 'hip_thrust', 'leg_extension',
  'lying_leg_curl', 'dead_bug', 'ab_wheel_rollout', 'pallof_press', 'copenhagen_plank', 'suitcase_carry',
  'hollow_body_hold', 'hanging_leg_raise', 'bird_dog', 'side_plank_star', 'dragon_flag_negative',
  'turkish_get_up', 'cable_woodchopper', 'stir_the_pot', 'l_sit_hold', 'decline_weighted_crunch', 'neck_curl',
  'neck_extension', 'tibialis_raise', 'seated_calf_raise', 'adductor_machine', 'face_pull',
  'cable_external_rotation', 'rear_delt_fly', 'lateral_raise', 'dumbbell_curl', 'reverse_curl', 'wrist_curl',
  'triceps_pushdown', 'farmers_carry', 'sled_push', 'kettlebell_swing', 'rowing_erg',
];
