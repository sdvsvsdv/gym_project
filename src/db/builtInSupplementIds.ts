/**
 * Ids of the built-in supplements, in the order they were written. The catalog is a lazy chunk:
 * this list tells whether any are missing without downloading it.
 * Adding one to `seedSupplements.ts`? Add its id here too, or existing users never get it.
 */
export const BUILT_IN_SUPPLEMENT_IDS: readonly string[] = [
  'creatine', 'whey', 'caffeine', 'electrolytes', 'omega_3', 'vitamin_d3', 'magnesium', 'multivitamin',
  'zinc', 'pre_workout', 'citrulline', 'beta_alanine', 'bcaa_eaa', 'mass_gainer', 'collagen', 'nac',
];
