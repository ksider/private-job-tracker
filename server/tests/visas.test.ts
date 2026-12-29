import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { VisaEditSchema, type VisaRule, type VisaView } from '@job-tracker/shared';
import { buildApp } from '../src/app.js';

it('keeps the skill snapshot and saves reversible country edits across restarts', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'visa-test-'));
  const config = { databasePath: path.join(dir, 'test.db'), apiToken: 'test' };
  let app = buildApp(config);
  try {
    const rules = (await app.inject('/api/visas')).json<VisaView[]>();
    expect(new Set(rules.map(r => r.country_code)).size).toBe(22);
    expect(rules.flatMap(r => r.sources)).toHaveLength(71);
    for (const { country_code, country, salary, processing, ...edit } of rules) {
      expect(salary.length).toBeGreaterThan(0);
      expect(processing.length).toBeGreaterThan(0);
      expect(country_code).toMatch(/^[A-Z]{2}$/);
      expect(country).toBeTruthy();
      expect(edit).toMatchObject({ checked_on: '2026-12-23', revision: 2 });
      expect(edit.difficulty).toBeTruthy();
      expect(edit.reason).toBeTruthy();
      VisaEditSchema.parse(edit);
    }
    const { country_code, country, ...original } = (await app.inject('/api/visas/de')).json<VisaRule>();
    expect(original.difficulty).toBe('low');
    expect(rules.find(r => r.country_code === 'LU')?.difficulty).toBe('high');
    expect(rules.find(r => r.country_code === 'AT')?.difficulty).toBe('medium');
    expect([country_code, country]).toEqual(['DE', 'Германия']);
    expect(original.requirements).toContain('€48 108,60');
    const put = (payload: object) => app.inject({ method: 'PUT', url: '/api/visas/DE', payload });
    for (const invalid of [{ difficulty: 'high', reason: '' }, { sources: ['javascript:alert(1)'] }, { checked_on: '2026-02-30' }]) {
      expect((await put({ ...original, ...invalid })).statusCode).toBe(400);
    }
    const edit = { ...original, difficulty: 'medium', reason: 'Проверить диплом' };
    expect((await put(edit)).statusCode).toBe(200);
    expect((await put(original)).statusCode).toBe(409);
    await app.close();
    app = buildApp(config);
    expect((await app.inject('/api/visas/DE/history')).json()).toMatchObject([{ ...edit, revision: 3 }, original, { revision: 1, difficulty: null }]);
    expect((await put({ ...original, revision: 3 })).json()).toMatchObject({ ...original, revision: 4 });
    const changed = await put({ ...original, revision: 4, requirements: 'Новый порог' });
    expect(changed.json().salary).toEqual([]);
    expect(changed.json().processing[0][0]).toContain('3–4 недели');
    const restored = await put({ ...original, revision: 5 });
    expect(restored.json().salary[1][0]).toBe('€48 108,60 / год');
    const dated = await put({ ...original, revision: 6, checked_on: '2027-01-02' });
    expect(dated.json()).toMatchObject({ salary: [], processing: [] });
    expect((await app.inject('/api/visas/ZZ')).statusCode).toBe(404);
  } finally {
    await app.close();
    await rm(dir, { recursive: true, force: true });
  }
});
