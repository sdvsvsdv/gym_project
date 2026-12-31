import type { HiddenIntakeLog } from '../../db/types.ts';

export interface IntakePreset {
  id: string;
  labelAr: string;
  category: HiddenIntakeLog['category'];
  /** Rough values of one serving, from common labels. For awareness, not for counting a diet. */
  kcal: number;
  sugarG: number;
  caffeineMg: number;
}

type Row = [id: string, labelAr: string, category: IntakePreset['category'], kcal: number, sugarG: number, caffeineMg: number];

const rows = (list: readonly Row[]): IntakePreset[] =>
  list.map(([id, labelAr, category, kcal, sugarG, caffeineMg]) => ({ id, labelAr, category, kcal, sugarG, caffeineMg }));

export const PRESET_SECTIONS: readonly { titleAr: string; presets: readonly IntakePreset[] }[] = [
  {
    titleAr: 'سكر وصوصات',
    presets: rows([
      ['sugar_spoon', 'ملعقة سكر', 'sweets', 20, 5, 0],
      ['chocolate', 'قطعة شوكولاتة صغيرة', 'sweets', 105, 11, 5],
      ['biscuits', 'بسكوتتين', 'sweets', 100, 7, 0],
      ['mayo', 'ملعقة مايونيز', 'sauce', 95, 0, 0],
      ['ketchup', 'ملعقة كاتشب', 'sauce', 17, 4, 0],
      ['ranch', 'ملعقة رانش', 'sauce', 70, 1, 0],
      ['tahini', 'ملعقة طحينة أو تومية', 'sauce', 90, 0, 0],
      ['oil', 'ملعقة زيت أو سمنة زيادة', 'sauce', 120, 0, 0],
    ]),
  },
  {
    titleAr: 'أجبان وسناكس',
    presets: rows([
      ['cheese_slice', 'شريحة رومي أو شيدر', 'cheese', 100, 0, 0],
      ['cheese_triangle', 'مثلث جبنة', 'cheese', 45, 1, 0],
      ['nuts', 'حفنة مكسرات (30g)', 'snack', 180, 1, 0],
      ['chips', 'كيس شيبسي صغير', 'snack', 160, 1, 0],
    ]),
  },
  {
    titleAr: 'قهوة ومشروبات طاقة',
    presets: rows([
      ['turkish_coffee', 'فنجان قهوة تركي', 'coffee_addon', 5, 0, 65],
      ['instant_coffee', 'نسكافيه سادة', 'coffee_addon', 5, 0, 65],
      ['iced_coffee', 'آيس كوفي بلبن وسكر', 'coffee_addon', 180, 22, 90],
      ['tea', 'كوباية شاي سادة', 'coffee_addon', 2, 0, 40],
      ['energy_small', 'مشروب طاقة صغير (250ml)', 'energy_drink', 110, 27, 80],
      ['energy_large', 'مشروب طاقة كبير (500ml)', 'energy_drink', 220, 54, 160],
      ['cola', 'علبة كولا (330ml)', 'sugar_drink', 140, 35, 32],
    ]),
  },
];
