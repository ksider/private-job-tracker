import type Database from 'better-sqlite3';
import type { FastifyInstance } from 'fastify';
import { VisaEditSchema, type VisaRule } from '@job-tracker/shared';
import { visaView } from './highlights.js';
import { seedVisaDifficulty } from './difficulty.js';
import { visaSeed } from './seed.js';

type Row = Omit<VisaRule, 'sources'> & { sources: string };
const decode = (row: Row): VisaRule => ({ ...row, sources: JSON.parse(row.sources) });

export function registerVisaRoutes(app: FastifyInstance, db: Database.Database) {
  db.exec(`CREATE TABLE IF NOT EXISTS visa_rules (
    country_code TEXT NOT NULL, revision INTEGER NOT NULL, country TEXT NOT NULL,
    checked_on TEXT NOT NULL, requirements TEXT NOT NULL, timing TEXT NOT NULL,
    sources TEXT NOT NULL, difficulty TEXT CHECK(difficulty IN ('low','medium','high')),
    reason TEXT NOT NULL, PRIMARY KEY (country_code, revision)
  )`);
  const seed = db.prepare(`INSERT INTO visa_rules
    (country_code, revision, country, checked_on, requirements, timing, sources, reason)
    VALUES (@country_code, 1, @country, '2026-12-23', @requirements, @timing, @sources, '')
    ON CONFLICT(country_code, revision) DO NOTHING`);
  db.transaction(() => {
    for (const row of visaSeed) seed.run({ ...row, sources: JSON.stringify(row.sources) });
    seedVisaDifficulty(db);
  })();

  const latest = db.prepare<[string], Row>('SELECT * FROM visa_rules WHERE country_code = ? ORDER BY revision DESC LIMIT 1');
  const all = db.prepare<[], Row>(`SELECT * FROM visa_rules WHERE (country_code, revision) IN
    (SELECT country_code, MAX(revision) FROM visa_rules GROUP BY country_code)`);
  const history = db.prepare<[string], Row>('SELECT * FROM visa_rules WHERE country_code = ? ORDER BY revision DESC');
  // Only append if the submitted revision is still current, even across processes.
  const append = db.prepare(`INSERT INTO visa_rules
    (country_code, revision, country, checked_on, requirements, timing, sources, difficulty, reason)
    SELECT country_code, revision + 1, country, @checked_on, @requirements, @timing, @sources, @difficulty, @reason
    FROM visa_rules WHERE country_code = @code AND revision = @revision
      AND revision = (SELECT MAX(revision) FROM visa_rules WHERE country_code = @code)`);

  type Route = { Params: { code: string } };
  app.get('/api/visas', async () => all.all().map(row => visaView(decode(row))));
  app.get<Route>('/api/visas/:code', async ({ params }, reply) => {
    const row = latest.get(params.code.toUpperCase());
    return row ? decode(row) : reply.code(404).send({ error: 'Страна отсутствует в справочнике' });
  });
  app.get<Route>('/api/visas/:code/history', async ({ params }) => history.all(params.code.toUpperCase()).map(decode));
  app.put<Route>('/api/visas/:code', async ({ params, body }, reply) => {
    const code = params.code.toUpperCase();
    const parsed = VisaEditSchema.safeParse(body);
    if (!parsed.success) return reply.code(400).send({ error: 'Проверьте дату, поля правила, обоснование и ссылки HTTPS.' });
    if (!latest.get(code)) return reply.code(404).send({ error: 'Страна отсутствует в справочнике' });
    const result = append.run({ code, ...parsed.data, sources: JSON.stringify(parsed.data.sources) });
    if (!result.changes) return reply.code(409).send({ error: 'Правило уже изменилось. Скопируйте правки и обновите страницу.' });
    return visaView(decode(latest.get(code)!));
  });
}
