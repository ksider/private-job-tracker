import type Database from 'better-sqlite3';
import { visaSeed } from './seed.js';

// One route per country. Never combine a cheaper route with a faster alternative.
// Fixed ECB comparison rates, 31 Dec 2025, OJ C/2026/44. Not application rates.
const DKK = 7.4689, RON = 5.0968, SEK = 10.8215;
type Basis = [annualEuro: number | 'no-fixed' | null, days: number, note: string];
const basis: Record<string, Basis> = {
  AT: [3465 * 14, 56, 'RWR · 8 недель до этапа визы D'],
  BE: [50278, 112, 'Фландрия · Single Permit, до 16 недель только на федеральном этапе'],
  BG: [2120 * 12, 90, 'Blue Card · до 3 месяцев, этап D уточнить'],
  CY: [2500 * 12, 30, 'Компания с иностранным участием · до месяца'],
  DE: ['no-fixed', 28, '§18b · обычно 3–4 недели в Белграде, оплату проверяют'],
  DK: [462000 / DKK, 60, 'Supplementary · обычно 2 месяца'],
  ES: [41356.36, 42, 'PAC · 20 + 10 рабочих дней с визой'],
  FI: [3937 * 12, 14, 'Specialist · 2 недели по Fast track, этап D уточнить'],
  FR: [59373, 90, 'Blue Card · до 90 дней на решение без записи'],
  GR: [null, 90, 'Blue Card · 1,6 средней, до 90 дней без ускорения'],
  HR: [3024 * 12, 60, 'Blue Card · 30–60 дней, этап D уточнить'],
  HU: [null, 70, 'National Card · до 70 дней на решение'],
  IE: [41953.6, 56, 'Critical Skills · 40 ч/нед., около 8 недель только на визу'],
  IT: [36300, 30, 'Blue Card · 30 дней только на nulla osta'],
  LU: [65652, 90, 'Blue Card · до 3 месяцев до этапа D'],
  MT: [30000, 77, 'Specialist · 15 рабочих дней и до 8 недель на D'],
  NL: [6168 * 12, 14, 'HSM 30+ · цель 2 недели у признанного спонсора, без MVV'],
  PT: [1611.39 * 12, 30, 'D3 · 3 × IAS при 12 выплатах, виза до 30 дней без ВНЖ'],
  RO: [9192 * 12 / RON, 60, 'D/AM1 · до 30 + 30 дней без регистрации работодателя'],
  SE: [34470 * 12 / SEK, 30, 'Work permit · 75% полных заявлений за месяц'],
  SI: [2536.03 * 12, 60, 'Blue Card · до 60 дней с доппроверкой'],
  SK: [1944 * 12, 30, 'Blue Card · до 30 дней после подтверждения службы занятости']
};

export function rateVisa([annual, days, note]: Basis) {
  const salary = annual === null ? 1 : annual === 'no-fixed' || annual <= 35000 ? 0 : annual <= 50000 ? 1 : 2;
  const time = days <= 30 ? 0 : days <= 60 ? 1 : 2;
  const total = salary + time;
  const difficulty = total <= 1 ? 'low' : total === 2 ? 'medium' : 'high';
  const amount = annual === null ? 'Сумма неизвестна' : annual === 'no-fixed' ? 'Нет фиксированного порога' :
    `≈ €${Math.round(annual).toLocaleString('ru-RU')}/год`;
  return { difficulty, reason: `${amount}. ${note}.` };
}

// Append once, leaving all edits (including deliberately cleared ratings) intact.
export function seedVisaDifficulty(db: Database.Database) {
  const insert = db.prepare(`INSERT INTO visa_rules
    (country_code, revision, country, checked_on, requirements, timing, sources, difficulty, reason)
    SELECT country_code, 2, country, checked_on, requirements, timing, sources, @difficulty, @reason
    FROM visa_rules AS original
    WHERE country_code = @country_code AND revision = 1 AND difficulty IS NULL AND reason = ''
      AND checked_on = '2026-12-23' AND requirements = @requirements AND timing = @timing
      AND NOT EXISTS (SELECT 1 FROM visa_rules WHERE country_code = original.country_code AND revision > 1)`);
  return db.transaction(() => {
    let count = 0;
    for (const { country_code, requirements, timing } of visaSeed) {
      if (!basis[country_code]) continue;
      count += insert.run({ country_code, requirements, timing, ...rateVisa(basis[country_code]) }).changes;
    }
    return count;
  })();
}
