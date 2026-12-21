import { EmailSyncService } from '../src/email/sync.js';
import { EmailClassificationSchema } from '../src/email/schemas.js';
import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import { JobDatabase } from '../src/db/database.js';
import { matchEmailToJob } from '../src/email/matching.js';
import { extractEmailText } from '../src/email/body.js';

describe('email sync foundations', () => {
  it('falls back to sanitized HTML when the plain MIME part is a placeholder', () => {
    const extracted = extractEmailText('This is a multi-part message in MIME format.', '<html><head><style>p { display: none }</style><script>alert(1)</script></head><body><img width="1" height="1" src="https://tracker.example/pixel"><p>Unfortunately, we will not continue with your application.</p></body></html>');
    expect(extracted).toEqual({ source: 'html_fallback', text: 'Unfortunately, we will not continue with your application.' });
  });
  it('marks a message with neither usable MIME body as missing', () => {
    expect(extractEmailText('', '<html><head><script>track()</script></head><body><img width="1" height="1"></body></html>')).toEqual({ source: 'missing', text: '' });
  });
  it('keeps an IMAP password encrypted and out of the settings response', async () => {
    const app = buildApp({ databasePath: ':memory:', apiToken: 'token', aiSecretsKey: '0123456789abcdef' });
    const saved = await app.inject({ method: 'PUT', url: '/api/settings/imap', payload: { host: 'imap.example.test', port: 993, tls_mode: 'tls', username: 'user@example.test', password: 'app-password', interview_mailbox: 'Jobs/Interviews', rejection_mailbox: 'Jobs/Rejections', enabled: false, allow_ai_email_text: false } });
    expect(saved.statusCode).toBe(200); expect(JSON.stringify(saved.json())).not.toContain('app-password'); expect(saved.json()).toMatchObject({ password_configured: true, host: 'imap.example.test', interview_mailbox: 'Jobs/Interviews', rejection_mailbox: 'Jobs/Rejections' });
    const loaded = await app.inject({ method: 'GET', url: '/api/settings/imap' });
    expect(JSON.stringify(loaded.json())).not.toContain('app-password'); await app.close();
  });
  it('does not make a company-only match exact when several applications exist', () => {
    const jobs = [{ id: 'a', title: 'Engineer', company: 'Example GmbH', application_id: null }, { id: 'b', title: 'Scientist', company: 'Example GmbH', application_id: null }] as never;
    const match = matchEmailToJob(jobs, { category: 'rejection', company: 'Example GmbH', jobTitle: null, applicationId: null, evidenceQuote: 'We regret to inform you', explanation: 'Employer rejection.' }, 'We regret to inform you.');
    expect(match).toMatchObject({ status: 'no_match', unresolvedReason: 'no_job_found' });
  });
  it('prefers an exact title over a longer title that merely contains it', () => {
    const jobs = [{ id: 'advanced', title: 'Advanced Materials Engineer, Global Materials Science', company: 'Amazon', application_id: null }, { id: 'exact', title: 'Materials Engineer, Global Materials Science', company: 'Amazon', application_id: null }] as never;
    const match = matchEmailToJob(jobs, { category: 'rejection', company: 'Amazon', jobTitle: 'Materials Engineer, Global Materials Science', applicationId: null, evidenceQuote: 'We regret to inform you', explanation: 'Employer rejection.' }, 'We regret to inform you.');
    expect(match).toMatchObject({ jobId: 'exact', status: 'exact' });
  });
  it('does not change a vacancy update date when an email is merely linked', () => {
    const db = new JobDatabase(':memory:'); const imported = db.import({ source: 'generic', sourceUrl: 'https://example.test/jobs/email-link', title: 'Process Engineer', company: 'Example', warnings: [], parseStatus: 'parsed', parserVersion: 'test' }, { html: '<main>Role</main>', text: 'Role', collectorVersion: 'test', capturedAt: '2026-10-22T12:00:00.000Z' });
    db.db.prepare('UPDATE jobs SET updated_at=?, last_activity_at=? WHERE id=?').run('2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', imported.jobId);
    const before = db.get(imported.jobId)!;
    const email = db.saveEmail({ uid_validity: '7', imap_uid: 40, received_at: '2026-10-22T12:00:00.000Z', body_text: 'Thank you for your application.', body_hash: 'email-link', category: 'application_confirmation', classification_json: '{}', proposed_job_id: imported.jobId, match_status: 'exact', review_status: 'pending_review', unresolved_reason: null, initial_import: 0 });
    db.confirmEmail(email.id);
    expect(db.get(imported.jobId)).toMatchObject({ updated_at: before.updated_at, last_activity_at: before.last_activity_at, last_event_at: before.last_event_at });
    db.db.close();
  });
  it('keeps a vacancy update date unchanged when only card metadata changes', () => {
    const db = new JobDatabase(':memory:'); const imported = db.import({ source: 'generic', sourceUrl: 'https://example.test/jobs/card-edit', title: 'Process Engineer', company: 'Example', warnings: [], parseStatus: 'parsed', parserVersion: 'test' }, { html: '<main>Role</main>', text: 'Role', collectorVersion: 'test', capturedAt: '2026-10-22T12:00:00.000Z' });
    db.db.prepare('UPDATE jobs SET updated_at=?, last_activity_at=? WHERE id=?').run('2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z', imported.jobId);
    db.update(imported.jobId, { notes: 'Checked the company website.' });
    expect(db.get(imported.jobId)).toMatchObject({ updated_at: '2026-01-01T00:00:00.000Z', last_activity_at: '2026-01-01T00:00:00.000Z' });
    db.db.close();
  });
  it('records and reverts a confirmed rejection as an email effect', () => {
    const db = new JobDatabase(':memory:'); const now = '2026-10-22T12:00:00.000Z';
    const imported = db.import({ source: 'generic', sourceUrl: 'https://example.test/jobs/1', title: 'Process Engineer', company: 'Example', warnings: [], parseStatus: 'parsed', parserVersion: 'test' }, { html: '<main>Role</main>', text: 'Role', collectorVersion: 'test', capturedAt: now });
    const email = db.saveEmail({ uid_validity: '7', imap_uid: 42, received_at: now, body_text: 'Unfortunately, we will not continue.', body_hash: 'hash', category: 'rejection', classification_json: '{}', proposed_job_id: imported.jobId, match_status: 'exact', review_status: 'pending_review', unresolved_reason: null, initial_import: 0 });
    db.confirmEmail(email.id); expect(db.get(imported.jobId)).toMatchObject({ status: 'archived', archive_reason: 'email_review', result_outcome: 'rejected' }); expect(db.email(email.id)).toMatchObject({ reversible_effect: 1 });
    db.revertEmailEffect(email.id); expect(db.get(imported.jobId)).toMatchObject({ status: 'saved', result_outcome: null }); expect(db.email(email.id)).toMatchObject({ review_status: 'pending_review', unresolved_reason: 'reverted_action', reversible_effect: 0 });
    db.confirmEmail(email.id); expect(db.get(imported.jobId)).toMatchObject({ status: 'archived', result_outcome: 'rejected' }); expect(db.email(email.id)).toMatchObject({ reversible_effect: 1 });
  });
  it('returns an old sent vacancy to Ghost after reverting an email decision', () => {
    const db = new JobDatabase(':memory:'); const old = '2020-01-01T00:00:00.000Z'; const now = '2026-10-22T12:00:00.000Z';
    const imported = db.import({ source: 'generic', sourceUrl: 'https://example.test/jobs/old-sent', title: 'Materials Engineer', company: 'Example', warnings: [], parseStatus: 'parsed', parserVersion: 'test' }, { html: '<main>Role</main>', text: 'Role', collectorVersion: 'test', capturedAt: old });
    db.update(imported.jobId, { status: 'sent' });
    db.db.prepare("UPDATE job_events SET occurred_at=? WHERE job_id=? AND type IN ('saved', 'applied', 'hr_screening', 'interview', 'final_interview', 'follow_up', 'result')").run(old, imported.jobId);
    db.db.prepare('UPDATE jobs SET created_at=?, captured_at=?, last_activity_at=? WHERE id=?').run(old, old, old, imported.jobId);
    const email = db.saveEmail({ uid_validity: '7', imap_uid: 48, received_at: now, body_text: 'Unfortunately, we will not continue.', body_hash: 'old-sent-rejection', category: 'rejection', classification_json: '{}', proposed_job_id: imported.jobId, match_status: 'exact', review_status: 'pending_review', unresolved_reason: null, initial_import: 0 });
    db.confirmEmail(email.id); expect(db.get(imported.jobId)).toMatchObject({ status: 'archived' });
    db.revertEmailEffect(email.id);
    expect(db.get(imported.jobId)).toMatchObject({ status: 'sent', last_activity_at: old });
    expect(db.list({})).toEqual([]);
    expect(db.list({ inactive: 'only' })).toEqual([expect.objectContaining({ id: imported.jobId, status: 'sent', is_inactive: 1 })]);
    db.db.close();
  });
  it('keeps a sent vacancy in application statistics after email rejection archives it', () => {
    const db = new JobDatabase(':memory:'); const now = '2026-10-22T12:00:00.000Z';
    const imported = db.import({ source: 'generic', sourceUrl: 'https://example.test/jobs/sent-email-rejection', title: 'Materials Engineer', company: 'Example', warnings: [], parseStatus: 'parsed', parserVersion: 'test' }, { html: '<main>Role</main>', text: 'Role', collectorVersion: 'test', capturedAt: now });
    db.update(imported.jobId, { status: 'sent' });
    const email = db.saveEmail({ uid_validity: 'sent-archive', imap_uid: 1, received_at: now, body_text: 'Unfortunately, we will not continue.', body_hash: 'sent-email-rejection', category: 'rejection', classification_json: '{}', proposed_job_id: imported.jobId, match_status: 'exact', review_status: 'pending_review', unresolved_reason: null, initial_import: 0 });
    db.confirmEmail(email.id);
    expect(db.get(imported.jobId)).toMatchObject({ status: 'archived', archive_reason: 'email_review', result_outcome: 'rejected' });
    expect(db.applicationStats().reduce((sum, day) => sum + day.count, 0)).toBe(1);
    expect(db.applicationEffectiveness()).toEqual([expect.objectContaining({ id: imported.jobId, result_outcome: 'rejected' })]);
    expect(db.applicationSankey()).toEqual([expect.objectContaining({ id: imported.jobId, result_outcome: 'rejected' })]);
    db.db.close();
  });
  it('allows cancelling an applied email match even when it did not change the vacancy', () => {
    const db = new JobDatabase(':memory:'); const now = '2026-10-22T12:00:00.000Z';
    const imported = db.import({ source: 'generic', sourceUrl: 'https://example.test/jobs/confirmation', title: 'Process Engineer', company: 'Example', warnings: [], parseStatus: 'parsed', parserVersion: 'test' }, { html: '<main>Role</main>', text: 'Role', collectorVersion: 'test', capturedAt: now });
    const email = db.saveEmail({ uid_validity: '7', imap_uid: 46, received_at: now, body_text: 'Thank you for applying.', body_hash: 'confirmation', category: 'application_confirmation', classification_json: '{}', proposed_job_id: imported.jobId, match_status: 'exact', review_status: 'pending_review', unresolved_reason: null, initial_import: 0 });
    db.confirmEmail(email.id); expect(db.email(email.id)).toMatchObject({ review_status: 'applied', reversible_effect: 1 });
    db.revertEmailEffect(email.id); expect(db.email(email.id)).toMatchObject({ review_status: 'pending_review', unresolved_reason: 'reverted_action', reversible_effect: 0 }); expect(db.get(imported.jobId)).toMatchObject({ status: 'saved' });
    db.db.close();
  });
  it('links multiple emails to the same archived vacancy without replacing the first link', () => {
    const db = new JobDatabase(':memory:'); const now = '2026-10-22T12:00:00.000Z';
    const imported = db.import({ source: 'generic', sourceUrl: 'https://example.test/jobs/multiple-emails', title: 'Process Engineer', company: 'Example', warnings: [], parseStatus: 'parsed', parserVersion: 'test' }, { html: '<main>Role</main>', text: 'Role', collectorVersion: 'test', capturedAt: now });
    const rejection = db.saveEmail({ uid_validity: 'multiple', imap_uid: 1, received_at: now, body_text: 'Unfortunately, we will not continue.', body_hash: 'multiple-rejection', category: 'rejection', classification_json: '{}', proposed_job_id: imported.jobId, match_status: 'exact', review_status: 'pending_review', unresolved_reason: null, initial_import: 0 });
    db.confirmEmail(rejection.id); expect(db.get(imported.jobId)).toMatchObject({ status: 'archived' });
    const followUp = db.saveEmail({ uid_validity: 'multiple', imap_uid: 2, received_at: '2026-10-23T12:00:00.000Z', body_text: 'Additional process update.', body_hash: 'multiple-follow-up', category: 'other', classification_json: '{}', proposed_job_id: null, match_status: 'no_match', review_status: 'pending_review', unresolved_reason: null, initial_import: 0 });
    db.confirmEmail(followUp.id, imported.jobId, 'none');
    expect(db.email(rejection.id)).toMatchObject({ proposed_job_id: imported.jobId, review_status: 'applied' });
    expect(db.email(followUp.id)).toMatchObject({ proposed_job_id: imported.jobId, review_status: 'applied' });
    expect(db.db.prepare('SELECT COUNT(*) AS count FROM email_records WHERE proposed_job_id=?').get(imported.jobId)).toEqual({ count: 2 });
    expect(db.get(imported.jobId)).toMatchObject({ status: 'archived' });
    db.revertEmailEffect(followUp.id);
    expect(db.email(rejection.id)).toMatchObject({ proposed_job_id: imported.jobId, review_status: 'applied' });
    expect(db.get(imported.jobId)).toMatchObject({ status: 'archived' });
    db.db.close();
  });
  it('lets a reviewer override the AI category with rejection, interview, or no status change', () => {
    const db = new JobDatabase(':memory:'); const now = '2026-10-22T12:00:00.000Z'; const raw = { html: '<main>Role</main>', text: 'Role', collectorVersion: 'test', capturedAt: now };
    const rejected = db.import({ source: 'generic', sourceUrl: 'https://example.test/jobs/manual-rejection', title: 'Role', company: 'Example', warnings: [], parseStatus: 'parsed', parserVersion: 'test' }, raw);
    const interviewed = db.import({ source: 'generic', sourceUrl: 'https://example.test/jobs/manual-interview', title: 'Role', company: 'Example', warnings: [], parseStatus: 'parsed', parserVersion: 'test' }, raw);
    const untouched = db.import({ source: 'generic', sourceUrl: 'https://example.test/jobs/manual-none', title: 'Role', company: 'Example', warnings: [], parseStatus: 'parsed', parserVersion: 'test' }, raw);
    const makeEmail = (uid: number) => db.saveEmail({ uid_validity: 'manual', imap_uid: uid, received_at: now, body_text: 'A message', body_hash: `manual-${uid}`, category: 'other', classification_json: '{}', proposed_job_id: null, match_status: 'no_match', review_status: 'pending_review', unresolved_reason: null, initial_import: 0 });
    const rejection = makeEmail(1); db.confirmEmail(rejection.id, rejected.jobId, 'rejection'); expect(db.get(rejected.jobId)).toMatchObject({ status: 'archived', result_outcome: 'rejected' }); expect(db.moveArchiveEmailReview(rejected.jobId, 'email_exact')).toMatchObject({ archive_reason: 'email_exact' });
    const interview = makeEmail(2); db.confirmInterview(interview.id, interviewed.jobId); expect(db.get(interviewed.jobId)).toMatchObject({ status: 'interview' });
    const none = makeEmail(3); db.confirmEmail(none.id, untouched.jobId, 'none'); expect(db.get(untouched.jobId)).toMatchObject({ status: 'saved' }); expect(db.email(none.id)).toMatchObject({ review_action: 'none', review_status: 'applied' });
    db.db.close();
  });
  it('cancels a wrongly matched interview and can confirm it for another vacancy', () => {
    const db = new JobDatabase(':memory:'); const now = '2026-10-22T12:00:00.000Z'; const raw = { html: '<main>Role</main>', text: 'Role', collectorVersion: 'test', capturedAt: now };
    const wrong = db.import({ source: 'generic', sourceUrl: 'https://example.test/jobs/wrong-interview', title: 'Wrong role', company: 'Example', warnings: [], parseStatus: 'parsed', parserVersion: 'test' }, raw);
    const right = db.import({ source: 'generic', sourceUrl: 'https://example.test/jobs/right-interview', title: 'Right role', company: 'Example', warnings: [], parseStatus: 'parsed', parserVersion: 'test' }, raw);
    const email = db.saveEmail({ uid_validity: '7', imap_uid: 47, received_at: now, body_text: 'Interview invitation.', body_hash: 'interview-invitation', category: 'interview_invitation', classification_json: '{}', proposed_job_id: wrong.jobId, match_status: 'probable', review_status: 'pending_review', unresolved_reason: null, initial_import: 0 });
    const appointment = { stage: 'interview' as const, starts_at: '2026-10-25T10:00:00.000Z', time_zone: 'Europe/Belgrade', format: 'video' as const, meeting_url: 'https://meet.example.test/room', note: '' };
    db.confirmInterviewInvitation(email.id, wrong.jobId, appointment); expect(db.get(wrong.jobId)).toMatchObject({ status: 'interview', interview_stage: 'interview' }); expect(db.appointments(wrong.jobId)).toHaveLength(1); expect(db.email(email.id)).toMatchObject({ reversible_effect: 1 });
    db.revertEmailEffect(email.id); expect(db.get(wrong.jobId)).toMatchObject({ status: 'saved', interview_stage: null }); expect(db.appointments(wrong.jobId)).toHaveLength(0); expect(db.events(wrong.jobId)).not.toEqual(expect.arrayContaining([expect.objectContaining({ type: 'interview', note: 'Interview invitation confirmed from email' })])); expect(db.email(email.id)).toMatchObject({ review_status: 'pending_review', reversible_effect: 0 });
    db.confirmInterviewInvitation(email.id, right.jobId, appointment); expect(db.get(right.jobId)).toMatchObject({ status: 'interview' }); expect(db.appointments(right.jobId)).toEqual([expect.objectContaining({ source_email_id: email.id })]);
    db.db.close();
  });
  it('archives a probable email rejection in the review column', () => {
    const db = new JobDatabase(':memory:'); const now = '2026-10-22T12:00:00.000Z';
    const imported = db.import({ source: 'generic', sourceUrl: 'https://example.test/jobs/2', title: 'Materials Engineer', company: 'Example', warnings: [], parseStatus: 'parsed', parserVersion: 'test' }, { html: '<main>Role</main>', text: 'Role', collectorVersion: 'test', capturedAt: now });
    const email = db.saveEmail({ uid_validity: '7', imap_uid: 43, received_at: now, body_text: 'Unfortunately, we will not continue.', body_hash: 'hash-2', category: 'rejection', classification_json: '{}', proposed_job_id: imported.jobId, match_status: 'probable', review_status: 'pending_review', unresolved_reason: 'insufficient_evidence', initial_import: 0 });
    db.autoApplyRejection(email.id); expect(db.get(imported.jobId)).toMatchObject({ status: 'archived', archive_reason: 'email_review', result_outcome: 'rejected' });
  });
  it('moves an archived email rejection between review and exact confirmation reversibly', () => {
    const db = new JobDatabase(':memory:'); const now = '2026-10-22T12:00:00.000Z';
    const imported = db.import({ source: 'generic', sourceUrl: 'https://example.test/jobs/3', title: 'Process Engineer', company: 'Example', warnings: [], parseStatus: 'parsed', parserVersion: 'test' }, { html: '<main>Role</main>', text: 'Role', collectorVersion: 'test', capturedAt: now });
    const email = db.saveEmail({ uid_validity: '7', imap_uid: 44, received_at: now, body_text: 'Unfortunately, we will not continue.', body_hash: 'hash-3', category: 'rejection', classification_json: '{}', proposed_job_id: imported.jobId, match_status: 'probable', review_status: 'pending_review', unresolved_reason: 'insufficient_evidence', initial_import: 0 });
    db.autoApplyRejection(email.id);
    expect(db.moveArchiveEmailReview(imported.jobId, 'email_exact')).toMatchObject({ archive_reason: 'email_exact' }); expect(db.email(email.id)).toMatchObject({ review_status: 'applied' });
    expect(db.moveArchiveEmailReview(imported.jobId, 'email_review')).toMatchObject({ archive_reason: 'email_review' }); expect(db.email(email.id)).toMatchObject({ review_status: 'pending_review', unresolved_reason: 'manual_review' });
  });
  it('returns a bounded email log without email bodies', () => {
    const db = new JobDatabase(':memory:'); const now = '2026-10-22T12:00:00.000Z';
    db.saveEmail({ uid_validity: '7', imap_uid: 45, received_at: now, body_text: 'Private email body', body_hash: 'hash-4', category: 'other', classification_json: '{}', proposed_job_id: null, match_status: 'no_match', review_status: 'pending_review', unresolved_reason: null, initial_import: 0 });
    const log = db.emailLog(1); expect(log).toMatchObject({ total: 1, limit: 1, offset: 0 }); expect(log.items[0]).not.toHaveProperty('body_text'); expect(log.items[0]).not.toHaveProperty('classification_json');
  });
  it('keeps secrets out of portable backups and Sheets payloads', () => {
    const db = new JobDatabase(':memory:');
    db.saveBackupSettings({ webhook_url: 'https://script.google.com/macros/s/example/exec', encrypted_webhook_secret: 'encrypted-secret', automatic_enabled: 1, interval_hours: 24 });
    db.createConnection({ provider_type: 'mistral', display_name: 'Backup provider', encrypted_api_key: 'encrypted-ai-key', model: 'model-a', temperature: 0.1, max_output_tokens: 1200, timeout_ms: 60_000, requests_per_minute: 10, tokens_per_minute: 60_000, enabled: true });
    const portable = JSON.stringify(db.portableBackup()); const sheets = JSON.stringify(db.sheetSyncPayload());
    expect(portable).not.toContain('encrypted-secret'); expect(portable).not.toContain('encrypted-ai-key'); expect(sheets).not.toContain('encrypted-secret'); expect(sheets).toContain('"Jobs"'); expect(sheets).toContain('"Emails"');
  });
  it('replaces tracker data from a portable backup while retaining local secrets', () => {
    const source = new JobDatabase(':memory:'); const now = '2026-10-23T12:00:00.000Z';
    const imported = source.import({ source: 'generic', sourceUrl: 'https://example.test/jobs/restore', title: 'Restored Engineer', company: 'Example', warnings: [], parseStatus: 'parsed', parserVersion: 'test' }, { html: '<main>Role</main>', text: 'Role', collectorVersion: 'test', capturedAt: now });
    const firstModel = source.createConnection({ provider_type: 'mistral', display_name: 'Restored provider', encrypted_api_key: 'encrypted-ai-key', model: 'model-a', temperature: 0.1, max_output_tokens: 1200, timeout_ms: 60_000, requests_per_minute: 10, tokens_per_minute: 60_000, enabled: true });
    source.createModel(firstModel.provider_id!, { model: 'model-b', temperature: 0.1, max_output_tokens: 1200, timeout_ms: 60_000, enabled: true });
    source.saveFunctionRoute('generic_parse', { target_type: 'provider', provider_id: firstModel.provider_id, automatic_enabled: true });
    const backup = source.portableBackup(); const target = new JobDatabase(':memory:');
    target.saveBackupSettings({ encrypted_webhook_secret: 'keep-this', automatic_enabled: 0 }); target.restorePortableBackup(backup.data);
    expect(target.get(imported.jobId)).toMatchObject({ title: 'Restored Engineer', company: 'Example' }); expect(target.backupSettings().encrypted_webhook_secret).toBe('keep-this');
    expect(target.listProviders()).toEqual([expect.objectContaining({ id: firstModel.provider_id, enabled: false, api_key_configured: false, models: [expect.objectContaining({ model: 'model-a', enabled: false }), expect.objectContaining({ model: 'model-b', enabled: false })] })]);
    expect(target.functionRoute('generic_parse')).toMatchObject({ target_type: 'provider', provider_id: firstModel.provider_id, automatic_enabled: 1 });
  });
});

it('adds subsequent exact interview invitations in one thread and can undo just one round', async () => {
  const db = new JobDatabase(':memory:');
  db.saveFunctionRoute('email', { target_type: null, automatic_enabled: true });
  const receivedAt = new Date().toISOString();
  const { jobId } = db.import({ source: 'generic', sourceUrl: 'https://example.test/rounds', title: 'Engineer', company: 'Example', warnings: [], parseStatus: 'parsed', parserVersion: 'test' },
    { html: '<main>Role</main>', text: 'Role', collectorVersion: 'test', capturedAt: receivedAt });
  const date = (round: number) => new Date(Date.parse(receivedAt) + round * 86400000).toISOString();
  let round = 1;
  const router = { run: async () => ({ value: EmailClassificationSchema.parse({
    category: 'interview_invitation', company: 'Example', jobTitle: round === 5 ? null : 'Engineer',
    applicationId: null, evidenceQuote: null, explanation: 'Next interview',
    interviewAppointment: { startsAt: round === 4 ? null : date(round), meetingUrl: 'https://meet.example.test/room' }
  }) }) };
  const service = new EmailSyncService(db, {} as never, router as never);
  const invite = (uid: number, slot = uid, initialImport = false) => {
    round = slot;
    return service['processEmail']({
      uidValidity: 'INBOX\u001f1', uid, receivedAt, body: 'Round ' + uid, bodySource: 'plain', initialImport,
      settings: { ...db.imapSettings(), ai_consent_at: receivedAt, username: 'me@example.test' },
      rfcMessageId: '<' + uid + '@example.test>', inReplyTo: uid === 1 ? null : '<1@example.test>', references: [],
      subject: 'Interview', senderName: null, senderEmail: 'hr@example.test', recipients: [], direction: 'incoming'
    });
  };
  const first = await invite(1);
  expect(first.review_status).toBe('pending_review');
  db.confirmInterviewInvitation(first.id, jobId, { stage: 'interview', starts_at: date(1), format: 'video', time_zone: null, meeting_url: null, note: '' });
  const second = await invite(2);
  const third = await invite(3);
  expect(second).toMatchObject({ review_status: 'applied', review_action: 'interview', proposed_job_id: jobId });
  expect(db.appointments(jobId).map(item => item.source_email_id)).toEqual([first.id, second.id, third.id]);
  expect(db.appointments(jobId)[2]).toMatchObject({ starts_at: date(3), status: 'proposed', meeting_url: 'https://meet.example.test/room' });
  for (const email of [await invite(4), await invite(5), await invite(6, 3), await invite(7, 7, true)]) {
    expect(email.review_status).toBe('pending_review');
  }
  db.revertEmailEffect(second.id);
  expect(await invite(2)).toMatchObject({ review_status: 'pending_review', unresolved_reason: 'reverted_action' });
  expect(db.appointments(jobId).map(item => item.source_email_id)).toEqual([first.id, third.id]);
  expect(db.get(jobId)?.status).toBe('interview');
});
