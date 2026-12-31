/** 経過ミリ秒を 1:05 / 1:02:03 形式にする(タイマー表示用) */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = String(total % 60).padStart(2, '0');
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

/** 経過ミリ秒を「1時間5分」「3分20秒」形式にする(レシピ表示用) */
export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return m > 0 ? `${h}時間${m}分` : `${h}時間`;
  if (m > 0) return s > 0 ? `${m}分${s}秒` : `${m}分`;
  return `${s}秒`;
}

export function formatDate(time: number): string {
  const d = new Date(time);
  return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`;
}

/** 全角数字も受け付ける。空欄は0、数値でなければ null */
export function parseCount(text: string): number | null {
  const normalized = text.trim().normalize('NFKC');
  if (normalized === '') return 0;
  return /^\d+$/.test(normalized) ? Number(normalized) : null;
}

const PREFIX_UNITS = ['大さじ', '小さじ', 'カップ'];
const WHOLE_UNITS = ['少々', '適量'];
export const UNITS = ['g', 'ml', '個', '本', '枚', ...PREFIX_UNITS, ...WHOLE_UNITS];

/** 入力済みの数字に単位を付ける。「大さじ2」は前、「200g」は後ろに付く */
export function applyUnit(amount: string, unit: string): string {
  if (WHOLE_UNITS.includes(unit)) return unit;
  const number = amount.normalize('NFKC').match(/\d+(?:[./⁄]\d+)?/)?.[0]?.replace('⁄', '/') ?? '';
  return PREFIX_UNITS.includes(unit) ? unit + number : number + unit;
}
