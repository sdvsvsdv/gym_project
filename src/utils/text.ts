/**
 * Folds spelling differences so Arabic, franco and English text can be compared:
 * case, tashkeel, أ/إ/آ, ى/ي, ة/ه, Arabic digits, hashtags and punctuation.
 */
export function normalizeText(input: string): string {
  return input
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .replace(/['’]/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

/** Common spellings of the same gym word. */
const SPELLINGS: Record<string, string> = {
  دامبل: 'دمبل',
  دامبلز: 'دمبل',
  دمبلز: 'دمبل',
  دمبلس: 'دمبل',
  dumbell: 'dumbbell',
  سكواد: 'سكوات',
  سكوت: 'سكوات',
  ديدلفت: 'ديدليفت',
  عقلا: 'عقله',
  ظهر: 'ضهر',
};

/** Drops "ال" (also after و/ف/ب/ك/ل) and a plural "s", so "بالكابل" meets "كابل" and "rows" meets "row". */
export function stemWord(word: string): string {
  const arabic = /^[وف]?(?:[بكف]?ال|لل)(\p{Script=Arabic}{2,})$/u.exec(word);
  const stem = arabic ? arabic[1]! : /^[a-z0-9]{3,}[^s]s$/.test(word) ? word.slice(0, -1) : word;
  return SPELLINGS[stem] ?? stem;
}

const FRANCO_ARTICLES = new Set(['el', 'al', 'il']);

/** Comparable words of a text, in order. */
export function toWords(input: string): string[] {
  return normalizeText(input)
    .split(' ')
    .filter((word) => word !== '' && !FRANCO_ARTICLES.has(word))
    .map(stemWord);
}

/** Keeps numbers and English inside Arabic text in their own order, so `3×5` never reads as `5×3`. */
export const isolateLatin = (text: string) =>
  text.replace(/[-\u200e]*[A-Za-z0-9](?:[A-Za-z0-9 ×–/.:+%·-]*[A-Za-z0-9+%])?°?/g, '\u2066$&\u2069');
