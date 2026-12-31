/**
 * Ids of the built-in equipment guides, in the order they are listed. The guides are a lazy chunk:
 * this list tells whether any are missing without downloading it.
 * Adding one to `seedEquipmentGuides.ts`? Add its id here too, or existing users never get it.
 */
export const BUILT_IN_GUIDE_IDS: readonly string[] = [
  'belt', 'straps', 'wrist_wraps', 'knee_sleeves', 'shoes', 'chalk',
];
