const LB_IN_KG = 0.45359237;

export type WeightUnit = 'kg' | 'lb';

function round(value: number, digits: number): number {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

/**
 * Weights are always stored in kg. Three decimals keep a typed lb value intact:
 * 405 lb is saved as 183.705 kg and shown as 405 again.
 */
export function toKg(value: number, unit: WeightUnit): number {
  return round(unit === 'lb' ? value * LB_IN_KG : value, 3);
}

export function fromKg(kg: number, unit: WeightUnit): number {
  return round(unit === 'lb' ? kg / LB_IN_KG : kg, 2);
}

/**
 * Reads a number typed by hand, including Arabic digits (`٧٥٫٥`) and `1,500` style
 * grouping. Returns `undefined` for anything that is not a plain non-negative number.
 */
export function parseNumber(input: string): number | undefined {
  let text = input
    .trim()
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0))
    .replace(/[٬،]/g, ',')
    .replace(/٫/g, '.');
  if (/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(text)) text = text.replaceAll(',', '');
  text = text.replace(',', '.');
  return /^(\d+\.?\d*|\.\d+)$/.test(text) ? Number(text) : undefined;
}
