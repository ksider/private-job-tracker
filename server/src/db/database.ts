import Database from 'better-sqlite3';
import type { InterviewStage, JobEventCreate, JobEventPatch, JobEventType, JobPatch, JobStatus, TagCreate, TagPatch } from '@job-tracker/shared';
import type { MatchClassification, MatchResult, ProviderType } from '../ai/schemas.js';
import { calculateCohortAnalytics } from '../analytics/cohorts.js';
import { dayInTimeZone, utcRangeForLocalDays } from '../analytics/dates.js';

export type ParsedJob = { source: string; sourceJobId?: string; sourceUrl: string; title?: string; company?: string; location?: string; workplaceType?: string; employmentType?: string; descriptionHtml?: string; descriptionText?: string; easyApply?: boolean; warnings: string[]; parseStatus: 'parsed' | 'partial' | 'parse_failed'; parserVersion: string };
export type RecordType = 'application' | 'cold_outreach';
export type JobRow = { id: string; record_type: RecordType; source: string; source_job_id: string | null; source_url: string; title: string | null; company: string | null; location: string | null; geo_country_code: string | null; geo_country: string | null; geo_region: string | null; geo_city: string | null; posting_language_code: string | null; geo_source: 'ai' | 'manual' | null; workplace_type: string | null; employment_type: string | null; application_id: string | null; result_outcome: 'rejected' | 'offer' | 'withdrawn' | 'other' | null; archive_reason: 'email_exact' | 'email_review' | 'manual' | null; manual_archive_reason: 'rejection' | 'duplicate' | 'other' | null; archive_seen_at: string | null; description_html: string | null; description_text: string | null; cover_letter_text: string | null; cover_letter_model: string | null; cover_letter_updated_at: string | null; outreach_contact_name: string | null; outreach_contact_email: string | null; outreach_summary: string | null; outreach_summary_edited: number; status: JobStatus; interview_stage: InterviewStage | null; notes: string; captured_at: string; created_at: string; updated_at: string; last_activity_at: string; parse_status: string; last_event_at: string; stage_started_at: string; is_inactive?: number };
export type ApplicationEffectivenessRow = Pick<JobRow, 'title' | 'company' | 'status' | 'geo_city' | 'location'> & { id: string; source: string; geo_country_code: string | null; geo_country: string | null; result_outcome: JobRow['result_outcome']; applied_at: string; response_at: string | null; hr_response_at: string | null; ai_classification: MatchClassification | null; tags: string[] };
export type ApplicationSankeyRow = { id: string; source: string; geo_country_code: string | null; geo_country: string | null; geo_city: string | null; location: string | null; posting_language_code: string | null; ai_classification: MatchClassification | null; result_outcome: JobRow['result_outcome']; applied_at: string; events: Array<Pick<JobEventRow, 'type' | 'occurred_at' | 'created_at'>>; tags: Array<{ id: string; name: string; color: string }> };
export type CohortApplicationRow = { id: string; applied_at: string; application_date_source: 'applied_event' | 'created_at'; first_response_event_at: string | null; first_response_email_at: string | null; first_hr_event_at: string | null; first_hr_email_at: string | null; has_undated_hr_progression: number };
export type JobEventRow = { id: string; job_id: string; type: JobEventType; occurred_at: string; note: string; created_at: string };
export type SnapshotRow = { id: string; job_id: string; source: string; source_url: string; content_type: string; page_title: string | null; raw_html: string; raw_text: string | null; collector_version: string; parser_version: string; parse_status: string; captured_at: string; created_at: string };
export type SnapshotSummaryRow = Omit<SnapshotRow, 'raw_html' | 'raw_text'> & { html_length: number; text_length: number };
export type InterviewAppointmentStatus = 'proposed' | 'confirmed' | 'cancelled';
export type InterviewAppointmentRow = { id: string; job_id: string; stage: InterviewStage; starts_at: string; time_zone: string | null; format: 'video' | 'phone' | 'in_person' | 'other'; meeting_url: string | null; note: string; source_email_id: string | null; status: InterviewAppointmentStatus; created_at: string; updated_at: string };
export type TagRow = { id: string; name: string; color: string; created_at: string; updated_at: string };
export type AiConnectionRow = { id: string; provider_id: string | null; sort_order: number; provider_type: ProviderType; display_name: string; base_url: string | null; encrypted_api_key: string; model: string; temperature: number; max_output_tokens: number; timeout_ms: number; requests_per_minute: number; tokens_per_minute: number; email_requests_per_minute: number; enabled: number; model_enabled: number; provider_enabled: number; profile_consent_at: string | null; created_at: string; updated_at: string };
export type AiUsageSummary = { requests: number; input_tokens: number | null; output_tokens: number | null; total_tokens: number | null; last_used_at: string | null };
export type AiConnectionPublic = Omit<AiConnectionRow, 'encrypted_api_key' | 'email_requests_per_minute' | 'enabled' | 'model_enabled' | 'provider_enabled'> & { enabled: boolean; model_enabled: boolean; api_key_configured: boolean; usage: AiUsageSummary };
export type AiProviderRow = { id: string; provider_type: ProviderType; display_name: string; base_url: string | null; encrypted_api_key: string; requests_per_minute: number; tokens_per_minute: number; enabled: number; profile_consent_at: string | null; created_at: string; updated_at: string };
export type AiProviderPublic = Omit<AiProviderRow, 'encrypted_api_key' | 'enabled'> & { enabled: boolean; api_key_configured: boolean; models: AiConnectionPublic[] };
export type AiFunctionKey = 'match' | 'tags' | 'location' | 'generic_parse' | 'snapshot_parse' | 'email' | 'outreach_email' | 'cover_letter' | 'strategy';
export type AiFunctionRouteRow = { function_key: AiFunctionKey; target_type: 'provider' | 'model' | null; provider_id: string | null; model_id: string | null; automatic_enabled: number; updated_at: string };
export type AiSettingsRow = { default_connection_id: string | null; default_model: string | null; tag_connection_id: string | null; email_connection_id: string | null; generic_parse_connection_id: string | null; snapshot_parse_connection_id: string | null; auto_match_on_import: number; auto_tags_on_import: number; auto_generic_parse_on_import: number; auto_location_on_import: number; auto_email_classification: number };
export type AiAnalysisRow = { id: string; job_id: string; provider_connection_id: string | null; provider_type: ProviderType; model: string; profile_hash: string; job_description_hash: string; prompt_version: string; classification: MatchClassification | null; result_json: string | null; status: 'running' | 'completed' | 'failed'; error_message: string | null; created_at: string; completed_at: string | null };
export type AiStrategyAnalysisRow = { id: string; provider_connection_id: string | null; provider_type: ProviderType; model: string; stats_hash: string; prompt_version: string; range_from: string | null; range_to: string | null; result_json: string; created_at: string };
export type OutreachEmailAnalysisRow = { id: string; email_id: string; content_hash: string; provider_connection_id: string | null; provider_type: ProviderType; model: string; prompt_version: string; result_json: string | null; status: 'running' | 'completed' | 'failed'; error_message: string | null; created_at: string; completed_at: string | null };
export type ImapSettingsRow = { host: string; port: number; tls_mode: 'tls' | 'starttls'; username: string; encrypted_password: string; mailbox: string; interview_mailbox: string; rejection_mailbox: string; outreach_mailbox: string; inbox_mailbox: string; sent_mailbox: string; enabled: number; sync_interval_minutes: number; initial_sync_days: number; rejection_handling: 'manual_review' | 'auto_exact' | 'notifications_only'; ai_consent_at: string | null; last_sync_at: string | null; last_sync_status: string | null; last_error: string | null; processed_count: number; rejection_count: number; review_count: number; updated_at: string };
export type EmailDirection = 'incoming' | 'outgoing' | 'unknown';
export type EmailRecordRow = { id: string; uid_validity: string; imap_uid: number; received_at: string; body_text: string; body_html: string | null; body_source: 'plain' | 'html_fallback' | 'missing'; body_hash: string; rfc_message_id: string | null; in_reply_to: string | null; references_json: string; provider_message_id: string | null; provider_thread_id: string | null; subject: string | null; sender_name: string | null; sender_email: string | null; recipients_json: string; direction: EmailDirection; original_url: string | null; category: string | null; classification_json: string | null; proposed_job_id: string | null; match_status: 'exact' | 'probable' | 'no_match' | null; review_status: 'pending_review' | 'applied' | 'ignored' | 'reverted'; review_action: 'none' | 'rejection' | 'interview' | null; unresolved_reason: string | null; initial_import: number; created_at: string; updated_at: string; job_title?: string | null; job_company?: string | null; reversible_effect?: number };
export type EmailLogRow = Omit<EmailRecordRow, 'body_text' | 'body_hash' | 'classification_json'>;
export type EmailThreadRow = { id: string; created_at: string; updated_at: string };
export type EmailLocationRow = { id: string; email_id: string; mailbox: string; uid_validity: string; imap_uid: number; first_seen_at: string; last_seen_at: string };
export type OutreachEmailCandidate = { record_id: string; match_status: 'exact' | 'probable'; reasons: Array<'linked_thread' | 'contact_email'> };
export type OutreachParticipantRow = { record_id: string; email: string; name: string | null; first_seen_at: string; last_seen_at: string };
export type OutreachConversationMessage = Pick<EmailRecordRow, 'id' | 'received_at' | 'body_text' | 'subject' | 'sender_name' | 'sender_email' | 'direction' | 'original_url'> & { thread_id: string; ai_summary: string | null; ai_model: string | null; ai_completed_at: string | null };
export type BackupSettingsRow = { webhook_url: string; encrypted_webhook_secret: string; automatic_enabled: number; interval_hours: number; last_sync_at: string | null; last_sync_status: string | null; last_error: string | null; updated_at: string };
export type JobOpsSettingsRow = { enabled: number; base_url: string; username: string; encrypted_password: string; auto_sync: number; last_sync_at: string | null; last_sync_status: string | null; last_error: string | null; synced_count: number; skipped_count: number; updated_at: string };
export type JobOpsSyncRow = { job_id: string; jobops_job_id: string | null; status: 'pending' | 'synced' | 'excluded' | 'error'; excluded: number; last_error: string | null; synced_at: string | null; updated_at: string };
export type DisplaySettingsRow = { inactive_after_days: number; updated_at: string };
export type ParserSourceMode = 'preset' | 'ai_manual' | 'ai_auto';
export type ParserSourceSettingsRow = { source: string; mode: ParserSourceMode; updated_at: string };
export const ParserSourcePresets = ['linkedin', 'greenhouse', 'smartrecruiters', 'successfactors', 'workday', 'generic'] as const;
const hiringStageEventTypes = ['saved', 'applied', 'hr_screening', 'interview', 'final_interview', 'follow_up', 'result'] as const satisfies readonly JobEventType[];
const hiringStageEventSet = new Set<JobEventType>(hiringStageEventTypes);
const hiringStageEventSql = hiringStageEventTypes.map(type => `'${type}'`).join(', ');
const hiringActivitySql = `COALESCE((SELECT MAX(occurred_at) FROM job_events WHERE job_id=jobs.id AND type IN (${hiringStageEventSql})), jobs.created_at)`;
const normalizeMessageId = (value: string | null | undefined) => {
  const normalized = value?.trim().replace(/^<|>$/g, '').trim().toLowerCase();
  return normalized ? `<${normalized}>` : null;
};
const normalizeReferences = (value: string | null | undefined) => {
  try {
    const parsed = JSON.parse(value || '[]');
    return [...new Set((Array.isArray(parsed) ? parsed : []).map(item => normalizeMessageId(typeof item === 'string' ? item : null)).filter((item): item is string => Boolean(item)))];
  } catch { return [] as string[]; }
};

export class JobDatabase {
  readonly db: Database.Database;
  constructor(path: string) { this.db = new Database(path); this.db.pragma('journal_mode = WAL'); this.db.pragma('foreign_keys = ON'); this.migrate(); }
  private migrate() {
    this.db.exec(`CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY, record_type TEXT NOT NULL DEFAULT 'application', source TEXT NOT NULL, source_job_id TEXT, source_url TEXT NOT NULL,
      title TEXT, company TEXT, location TEXT, geo_country_code TEXT, geo_country TEXT, geo_region TEXT, geo_city TEXT, posting_language_code TEXT, geo_source TEXT, workplace_type TEXT, employment_type TEXT, application_id TEXT, result_outcome TEXT, cover_letter_text TEXT, cover_letter_model TEXT, cover_letter_updated_at TEXT,
      description_html TEXT, description_text TEXT, outreach_contact_name TEXT, outreach_contact_email TEXT, outreach_summary TEXT, outreach_summary_edited INTEGER NOT NULL DEFAULT 0, status TEXT NOT NULL DEFAULT 'saved', interview_stage TEXT, notes TEXT NOT NULL DEFAULT '',
      captured_at TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, last_activity_at TEXT NOT NULL, parse_status TEXT NOT NULL DEFAULT 'partial');
      CREATE UNIQUE INDEX IF NOT EXISTS jobs_linkedin_source_id ON jobs(source, source_job_id) WHERE source_job_id IS NOT NULL;
      CREATE UNIQUE INDEX IF NOT EXISTS jobs_other_url ON jobs(source, source_url) WHERE source_job_id IS NULL;
      CREATE INDEX IF NOT EXISTS jobs_status_updated_at ON jobs(status, updated_at DESC);
      CREATE TABLE IF NOT EXISTS snapshots (
        id TEXT PRIMARY KEY, job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL, source TEXT NOT NULL, source_url TEXT NOT NULL,
        content_type TEXT NOT NULL, page_title TEXT, raw_html TEXT NOT NULL, raw_text TEXT, collector_version TEXT NOT NULL,
        parser_version TEXT NOT NULL, parse_status TEXT NOT NULL, captured_at TEXT NOT NULL, created_at TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS snapshots_job_id ON snapshots(job_id);
      CREATE TABLE IF NOT EXISTS job_events (
        id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        type TEXT NOT NULL, occurred_at TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS job_events_job_date ON job_events(job_id, occurred_at DESC);
      CREATE TABLE IF NOT EXISTS interview_appointments (
        id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        stage TEXT NOT NULL, starts_at TEXT NOT NULL, time_zone TEXT, format TEXT NOT NULL DEFAULT 'video', meeting_url TEXT, note TEXT NOT NULL DEFAULT '',
        source_email_id TEXT UNIQUE REFERENCES email_records(id) ON DELETE SET NULL, status TEXT NOT NULL DEFAULT 'confirmed', created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS interview_appointments_job_start ON interview_appointments(job_id, starts_at);
      CREATE TABLE IF NOT EXISTS outreach_application_links (
        outreach_record_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        application_job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL,
        PRIMARY KEY(outreach_record_id, application_job_id));
      CREATE INDEX IF NOT EXISTS outreach_application_links_application ON outreach_application_links(application_job_id);
      INSERT INTO job_events (id, job_id, type, occurred_at, note, created_at)
        SELECT lower(hex(randomblob(16))), id, 'saved', created_at, '', created_at FROM jobs
        WHERE NOT EXISTS (SELECT 1 FROM job_events WHERE job_events.job_id = jobs.id);
      UPDATE jobs SET status = 'sent' WHERE status IN ('applied', 'screening');
      UPDATE jobs SET status = 'result' WHERE status IN ('offer', 'rejected', 'withdrawn');
      CREATE TABLE IF NOT EXISTS ai_provider_connections (
        id TEXT PRIMARY KEY, provider_type TEXT NOT NULL, display_name TEXT NOT NULL, base_url TEXT,
        encrypted_api_key TEXT NOT NULL DEFAULT '', model TEXT NOT NULL, temperature REAL NOT NULL DEFAULT 0.1, max_output_tokens INTEGER NOT NULL DEFAULT 1200, timeout_ms INTEGER NOT NULL DEFAULT 60000, requests_per_minute INTEGER NOT NULL DEFAULT 10, tokens_per_minute INTEGER NOT NULL DEFAULT 60000, email_requests_per_minute INTEGER NOT NULL DEFAULT 10, enabled INTEGER NOT NULL DEFAULT 1,
        profile_consent_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS ai_usage_events (
        id TEXT PRIMARY KEY, connection_id TEXT NOT NULL REFERENCES ai_provider_connections(id) ON DELETE CASCADE,
        model TEXT NOT NULL, purpose TEXT NOT NULL, input_tokens INTEGER, output_tokens INTEGER, total_tokens INTEGER,
        created_at TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS ai_usage_events_connection_model_date ON ai_usage_events(connection_id, model, created_at DESC);
      CREATE TABLE IF NOT EXISTS ai_settings (id INTEGER PRIMARY KEY CHECK (id = 1), default_connection_id TEXT REFERENCES ai_provider_connections(id) ON DELETE SET NULL, default_model TEXT, tag_connection_id TEXT REFERENCES ai_provider_connections(id) ON DELETE SET NULL, email_connection_id TEXT REFERENCES ai_provider_connections(id) ON DELETE SET NULL, generic_parse_connection_id TEXT REFERENCES ai_provider_connections(id) ON DELETE SET NULL, snapshot_parse_connection_id TEXT REFERENCES ai_provider_connections(id) ON DELETE SET NULL, auto_match_on_import INTEGER NOT NULL DEFAULT 0, auto_tags_on_import INTEGER NOT NULL DEFAULT 0, auto_generic_parse_on_import INTEGER NOT NULL DEFAULT 0, auto_location_on_import INTEGER NOT NULL DEFAULT 0, auto_email_classification INTEGER NOT NULL DEFAULT 1, auto_email_classification_initialized INTEGER NOT NULL DEFAULT 1);
      INSERT OR IGNORE INTO ai_settings (id, default_connection_id, default_model) VALUES (1, NULL, NULL);
      CREATE TABLE IF NOT EXISTS job_match_analyses (
        id TEXT PRIMARY KEY, job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        provider_connection_id TEXT REFERENCES ai_provider_connections(id) ON DELETE SET NULL, provider_type TEXT NOT NULL, model TEXT NOT NULL,
        profile_hash TEXT NOT NULL, job_description_hash TEXT NOT NULL, prompt_version TEXT NOT NULL,
        classification TEXT, result_json TEXT, status TEXT NOT NULL, error_message TEXT,
        created_at TEXT NOT NULL, completed_at TEXT);
      CREATE INDEX IF NOT EXISTS job_match_analyses_job_date ON job_match_analyses(job_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS job_match_analyses_job_completed ON job_match_analyses(job_id, status, completed_at DESC);
      CREATE TABLE IF NOT EXISTS outreach_email_analyses (
        id TEXT PRIMARY KEY, email_id TEXT NOT NULL REFERENCES email_records(id) ON DELETE CASCADE, content_hash TEXT NOT NULL,
        provider_connection_id TEXT REFERENCES ai_provider_connections(id) ON DELETE SET NULL, provider_type TEXT NOT NULL, model TEXT NOT NULL, prompt_version TEXT NOT NULL,
        result_json TEXT, status TEXT NOT NULL, error_message TEXT, created_at TEXT NOT NULL, completed_at TEXT,
        UNIQUE(content_hash, provider_type, model, prompt_version));
      CREATE INDEX IF NOT EXISTS outreach_email_analyses_email ON outreach_email_analyses(email_id, status, completed_at DESC);`);
    this.db.prepare("UPDATE outreach_email_analyses SET status='failed',error_message=?,completed_at=? WHERE status='running'").run('AI analysis interrupted by server restart.', new Date().toISOString());
    this.db.exec(`CREATE TABLE IF NOT EXISTS ai_strategy_analyses (
      id TEXT PRIMARY KEY, provider_connection_id TEXT REFERENCES ai_provider_connections(id) ON DELETE SET NULL,
      provider_type TEXT NOT NULL, model TEXT NOT NULL, stats_hash TEXT NOT NULL UNIQUE, prompt_version TEXT NOT NULL,
      range_from TEXT, range_to TEXT, result_json TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS ai_strategy_analyses_created ON ai_strategy_analyses(created_at DESC);`);
    this.db.exec(`CREATE TABLE IF NOT EXISTS tags (id TEXT PRIMARY KEY, name TEXT NOT NULL COLLATE NOCASE UNIQUE, color TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS job_tags (job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, tag_id TEXT NOT NULL REFERENCES tags(id) ON DELETE CASCADE, PRIMARY KEY(job_id, tag_id));
      CREATE INDEX IF NOT EXISTS job_tags_tag_id ON job_tags(tag_id);`);
    const jobColumns = this.db.prepare('PRAGMA table_info(jobs)').all() as Array<{ name: string }>;
    if (!jobColumns.some(column => column.name === 'interview_stage')) this.db.exec('ALTER TABLE jobs ADD COLUMN interview_stage TEXT');
    if (!jobColumns.some(column => column.name === 'application_id')) this.db.exec('ALTER TABLE jobs ADD COLUMN application_id TEXT');
    if (!jobColumns.some(column => column.name === 'result_outcome')) this.db.exec('ALTER TABLE jobs ADD COLUMN result_outcome TEXT');
    if (!jobColumns.some(column => column.name === 'manual_archive_reason')) this.db.exec('ALTER TABLE jobs ADD COLUMN manual_archive_reason TEXT');
    if (!jobColumns.some(column => column.name === 'archive_reason')) this.db.exec('ALTER TABLE jobs ADD COLUMN archive_reason TEXT');
    if (!jobColumns.some(column => column.name === 'archive_seen_at')) this.db.exec('ALTER TABLE jobs ADD COLUMN archive_seen_at TEXT');
    if (!jobColumns.some(column => column.name === 'geo_country_code')) this.db.exec('ALTER TABLE jobs ADD COLUMN geo_country_code TEXT');
    if (!jobColumns.some(column => column.name === 'geo_country')) this.db.exec('ALTER TABLE jobs ADD COLUMN geo_country TEXT');
    if (!jobColumns.some(column => column.name === 'geo_region')) this.db.exec('ALTER TABLE jobs ADD COLUMN geo_region TEXT');
    if (!jobColumns.some(column => column.name === 'geo_city')) this.db.exec('ALTER TABLE jobs ADD COLUMN geo_city TEXT');
    if (!jobColumns.some(column => column.name === 'posting_language_code')) this.db.exec('ALTER TABLE jobs ADD COLUMN posting_language_code TEXT');
    if (!jobColumns.some(column => column.name === 'cover_letter_text')) this.db.exec('ALTER TABLE jobs ADD COLUMN cover_letter_text TEXT');
    if (!jobColumns.some(column => column.name === 'cover_letter_model')) this.db.exec('ALTER TABLE jobs ADD COLUMN cover_letter_model TEXT');
    if (!jobColumns.some(column => column.name === 'cover_letter_updated_at')) this.db.exec('ALTER TABLE jobs ADD COLUMN cover_letter_updated_at TEXT');
    if (!jobColumns.some(column => column.name === 'geo_source')) this.db.exec('ALTER TABLE jobs ADD COLUMN geo_source TEXT');
    if (!jobColumns.some(column => column.name === 'record_type')) this.db.exec("ALTER TABLE jobs ADD COLUMN record_type TEXT NOT NULL DEFAULT 'application'");
    if (!jobColumns.some(column => column.name === 'outreach_contact_name')) this.db.exec('ALTER TABLE jobs ADD COLUMN outreach_contact_name TEXT');
    if (!jobColumns.some(column => column.name === 'outreach_contact_email')) this.db.exec('ALTER TABLE jobs ADD COLUMN outreach_contact_email TEXT');
    if (!jobColumns.some(column => column.name === 'outreach_summary')) this.db.exec('ALTER TABLE jobs ADD COLUMN outreach_summary TEXT');
    if (!jobColumns.some(column => column.name === 'outreach_summary_edited')) this.db.exec('ALTER TABLE jobs ADD COLUMN outreach_summary_edited INTEGER NOT NULL DEFAULT 0');
    this.db.exec("UPDATE jobs SET record_type='application' WHERE record_type IS NULL OR record_type NOT IN ('application','cold_outreach')");
    if (!jobColumns.some(column => column.name === 'last_activity_at')) {
      this.db.exec(`ALTER TABLE jobs ADD COLUMN last_activity_at TEXT;
        UPDATE jobs SET last_activity_at = MAX(created_at, captured_at, COALESCE((SELECT MAX(occurred_at) FROM job_events WHERE job_events.job_id = jobs.id AND type IN (${hiringStageEventSql})), ''));`);
    }
    this.db.exec('CREATE INDEX IF NOT EXISTS jobs_status_last_activity_at ON jobs(status, last_activity_at DESC)');
    this.db.exec('CREATE INDEX IF NOT EXISTS jobs_record_type_status_activity ON jobs(record_type, status, last_activity_at DESC)');
    const snapshotColumns = this.db.prepare('PRAGMA table_info(snapshots)').all() as Array<{ name: string }>;
    if (!snapshotColumns.some(column => column.name === 'page_title')) this.db.exec('ALTER TABLE snapshots ADD COLUMN page_title TEXT');
    this.db.exec("UPDATE jobs SET archive_reason='manual', archive_seen_at=COALESCE(archive_seen_at, updated_at) WHERE status='archived' AND archive_reason IS NULL");
    this.db.exec("UPDATE jobs SET interview_stage='interview' WHERE status='interview' AND interview_stage IS NULL");
    const connectionColumns = this.db.prepare('PRAGMA table_info(ai_provider_connections)').all() as Array<{ name: string }>;
    if (!connectionColumns.some(column => column.name === 'max_output_tokens')) this.db.exec('ALTER TABLE ai_provider_connections ADD COLUMN max_output_tokens INTEGER NOT NULL DEFAULT 1200');
    if (!connectionColumns.some(column => column.name === 'timeout_ms')) this.db.exec('ALTER TABLE ai_provider_connections ADD COLUMN timeout_ms INTEGER NOT NULL DEFAULT 60000');
    if (!connectionColumns.some(column => column.name === 'email_requests_per_minute')) this.db.exec('ALTER TABLE ai_provider_connections ADD COLUMN email_requests_per_minute INTEGER NOT NULL DEFAULT 10');
    if (!connectionColumns.some(column => column.name === 'temperature')) this.db.exec('ALTER TABLE ai_provider_connections ADD COLUMN temperature REAL NOT NULL DEFAULT 0.1');
    if (!connectionColumns.some(column => column.name === 'requests_per_minute')) { this.db.exec('ALTER TABLE ai_provider_connections ADD COLUMN requests_per_minute INTEGER NOT NULL DEFAULT 10'); this.db.exec('UPDATE ai_provider_connections SET requests_per_minute=email_requests_per_minute'); }
    if (!connectionColumns.some(column => column.name === 'tokens_per_minute')) this.db.exec('ALTER TABLE ai_provider_connections ADD COLUMN tokens_per_minute INTEGER NOT NULL DEFAULT 60000');
    if (!connectionColumns.some(column => column.name === 'provider_id')) this.db.exec('ALTER TABLE ai_provider_connections ADD COLUMN provider_id TEXT');
    if (!connectionColumns.some(column => column.name === 'sort_order')) this.db.exec('ALTER TABLE ai_provider_connections ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0');
    const settingsColumns = this.db.prepare('PRAGMA table_info(ai_settings)').all() as Array<{ name: string }>;
    if (!settingsColumns.some(column => column.name === 'tag_connection_id')) this.db.exec('ALTER TABLE ai_settings ADD COLUMN tag_connection_id TEXT REFERENCES ai_provider_connections(id) ON DELETE SET NULL');
    if (!settingsColumns.some(column => column.name === 'email_connection_id')) this.db.exec('ALTER TABLE ai_settings ADD COLUMN email_connection_id TEXT REFERENCES ai_provider_connections(id) ON DELETE SET NULL');
    if (!settingsColumns.some(column => column.name === 'generic_parse_connection_id')) this.db.exec('ALTER TABLE ai_settings ADD COLUMN generic_parse_connection_id TEXT REFERENCES ai_provider_connections(id) ON DELETE SET NULL');
    if (!settingsColumns.some(column => column.name === 'snapshot_parse_connection_id')) this.db.exec('ALTER TABLE ai_settings ADD COLUMN snapshot_parse_connection_id TEXT REFERENCES ai_provider_connections(id) ON DELETE SET NULL');
    if (!settingsColumns.some(column => column.name === 'auto_match_on_import')) this.db.exec('ALTER TABLE ai_settings ADD COLUMN auto_match_on_import INTEGER NOT NULL DEFAULT 0');
    if (!settingsColumns.some(column => column.name === 'auto_tags_on_import')) this.db.exec('ALTER TABLE ai_settings ADD COLUMN auto_tags_on_import INTEGER NOT NULL DEFAULT 0');
    if (!settingsColumns.some(column => column.name === 'auto_generic_parse_on_import')) this.db.exec('ALTER TABLE ai_settings ADD COLUMN auto_generic_parse_on_import INTEGER NOT NULL DEFAULT 0');
    if (!settingsColumns.some(column => column.name === 'auto_location_on_import')) this.db.exec('ALTER TABLE ai_settings ADD COLUMN auto_location_on_import INTEGER NOT NULL DEFAULT 0');
    if (!settingsColumns.some(column => column.name === 'auto_email_classification')) this.db.exec('ALTER TABLE ai_settings ADD COLUMN auto_email_classification INTEGER NOT NULL DEFAULT 1');
    if (!settingsColumns.some(column => column.name === 'auto_email_classification_initialized')) this.db.exec('ALTER TABLE ai_settings ADD COLUMN auto_email_classification_initialized INTEGER NOT NULL DEFAULT 0');
    this.db.exec('UPDATE ai_settings SET auto_email_classification=1, auto_email_classification_initialized=1 WHERE auto_email_classification_initialized=0');
    this.db.exec(`CREATE TABLE IF NOT EXISTS ai_providers (
      id TEXT PRIMARY KEY, provider_type TEXT NOT NULL, display_name TEXT NOT NULL, base_url TEXT,
      encrypted_api_key TEXT NOT NULL DEFAULT '', requests_per_minute INTEGER NOT NULL DEFAULT 10,
      tokens_per_minute INTEGER NOT NULL DEFAULT 60000, enabled INTEGER NOT NULL DEFAULT 1,
      profile_consent_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS ai_function_routes (
      function_key TEXT PRIMARY KEY, target_type TEXT, provider_id TEXT REFERENCES ai_providers(id) ON DELETE SET NULL,
      model_id TEXT REFERENCES ai_provider_connections(id) ON DELETE SET NULL, automatic_enabled INTEGER NOT NULL DEFAULT 0,
      updated_at TEXT NOT NULL DEFAULT ''
    );`);
    const fullLegacyConnection = connectionColumns.some(column => column.name === 'provider_type') && connectionColumns.some(column => column.name === 'display_name') && connectionColumns.some(column => column.name === 'encrypted_api_key') && connectionColumns.some(column => column.name === 'model');
    if (fullLegacyConnection) {
      this.db.exec('CREATE INDEX IF NOT EXISTS ai_models_provider_order ON ai_provider_connections(provider_id, sort_order, created_at)');
      const legacyConnections = this.db.prepare('SELECT * FROM ai_provider_connections WHERE provider_id IS NULL').all() as Array<Omit<AiConnectionRow, 'provider_id' | 'sort_order' | 'model_enabled' | 'provider_enabled'>>;
      const insertProvider = this.db.prepare('INSERT INTO ai_providers (id,provider_type,display_name,base_url,encrypted_api_key,requests_per_minute,tokens_per_minute,enabled,profile_consent_at,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
      const attachModel = this.db.prepare('UPDATE ai_provider_connections SET provider_id=?, sort_order=0 WHERE id=?');
      const migrateConnections = this.db.transaction(() => {
        for (const connection of legacyConnections) {
          const providerId = crypto.randomUUID();
          insertProvider.run(providerId, connection.provider_type, connection.display_name, connection.base_url, connection.encrypted_api_key, connection.requests_per_minute, connection.tokens_per_minute, connection.enabled, connection.profile_consent_at, connection.created_at, connection.updated_at);
          attachModel.run(providerId, connection.id);
        }
      });
      migrateConnections();
    }
    const functionKeys: AiFunctionKey[] = ['match', 'tags', 'location', 'generic_parse', 'snapshot_parse', 'email', 'outreach_email', 'cover_letter', 'strategy'];
    const insertRoute = this.db.prepare('INSERT OR IGNORE INTO ai_function_routes (function_key,automatic_enabled,updated_at) VALUES (?,?,?)');
    const currentAiSettings = this.db.prepare('SELECT * FROM ai_settings WHERE id=1').get() as AiSettingsRow;
    const legacyRouteModels: Partial<Record<AiFunctionKey, string | null>> = { match: currentAiSettings.default_connection_id, tags: currentAiSettings.tag_connection_id ?? currentAiSettings.default_connection_id, location: currentAiSettings.tag_connection_id ?? currentAiSettings.default_connection_id, generic_parse: currentAiSettings.generic_parse_connection_id ?? currentAiSettings.default_connection_id, snapshot_parse: currentAiSettings.snapshot_parse_connection_id ?? currentAiSettings.default_connection_id, email: currentAiSettings.email_connection_id ?? currentAiSettings.default_connection_id, cover_letter: currentAiSettings.default_connection_id };
    const automaticRoutes: Partial<Record<AiFunctionKey, number>> = { match: currentAiSettings.auto_match_on_import, tags: currentAiSettings.auto_tags_on_import, location: currentAiSettings.auto_location_on_import || currentAiSettings.auto_tags_on_import, generic_parse: currentAiSettings.auto_generic_parse_on_import, email: currentAiSettings.auto_email_classification };
    for (const key of functionKeys) insertRoute.run(key, automaticRoutes[key] ?? 0, '');
    const migrateRoute = this.db.prepare("UPDATE ai_function_routes SET target_type='model', model_id=?, provider_id=NULL, updated_at=? WHERE function_key=? AND target_type IS NULL AND updated_at=''");
    for (const key of functionKeys) if (legacyRouteModels[key] && this.db.prepare('SELECT 1 FROM ai_provider_connections WHERE id=?').get(legacyRouteModels[key])) migrateRoute.run(legacyRouteModels[key], new Date().toISOString(), key);
    this.db.exec(`CREATE TABLE IF NOT EXISTS imap_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1), host TEXT NOT NULL DEFAULT '', port INTEGER NOT NULL DEFAULT 993, tls_mode TEXT NOT NULL DEFAULT 'tls', username TEXT NOT NULL DEFAULT '', encrypted_password TEXT NOT NULL DEFAULT '', mailbox TEXT NOT NULL DEFAULT 'INBOX', interview_mailbox TEXT NOT NULL DEFAULT '', rejection_mailbox TEXT NOT NULL DEFAULT '', outreach_mailbox TEXT NOT NULL DEFAULT '', inbox_mailbox TEXT NOT NULL DEFAULT '', sent_mailbox TEXT NOT NULL DEFAULT '', enabled INTEGER NOT NULL DEFAULT 0,
      sync_interval_minutes INTEGER NOT NULL DEFAULT 15, initial_sync_days INTEGER NOT NULL DEFAULT 30, rejection_handling TEXT NOT NULL DEFAULT 'manual_review', ai_consent_at TEXT,
      last_sync_at TEXT, last_sync_status TEXT, last_error TEXT, processed_count INTEGER NOT NULL DEFAULT 0, rejection_count INTEGER NOT NULL DEFAULT 0, review_count INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT '');
      INSERT OR IGNORE INTO imap_settings (id, updated_at) VALUES (1, '');
      CREATE TABLE IF NOT EXISTS imap_sync_state (id INTEGER PRIMARY KEY CHECK (id = 1), uid_validity TEXT, last_processed_uid INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT '');
      INSERT OR IGNORE INTO imap_sync_state (id, updated_at) VALUES (1, '');
      CREATE TABLE IF NOT EXISTS imap_sync_lock (id INTEGER PRIMARY KEY CHECK (id = 1), locked_until TEXT);
      INSERT OR IGNORE INTO imap_sync_lock (id, locked_until) VALUES (1, NULL);
      CREATE TABLE IF NOT EXISTS imap_mailbox_sync_state (
        mailbox TEXT PRIMARY KEY, uid_validity TEXT, last_processed_uid INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT ''
      );
      CREATE TABLE IF NOT EXISTS email_records (
        id TEXT PRIMARY KEY, uid_validity TEXT NOT NULL, imap_uid INTEGER NOT NULL, received_at TEXT NOT NULL, body_text TEXT NOT NULL, body_source TEXT NOT NULL DEFAULT 'plain', body_hash TEXT NOT NULL,
        body_html TEXT, rfc_message_id TEXT, in_reply_to TEXT, references_json TEXT NOT NULL DEFAULT '[]', provider_message_id TEXT, provider_thread_id TEXT,
        subject TEXT, sender_name TEXT, sender_email TEXT, recipients_json TEXT NOT NULL DEFAULT '[]', direction TEXT NOT NULL DEFAULT 'unknown', original_url TEXT,
        category TEXT, classification_json TEXT, proposed_job_id TEXT REFERENCES jobs(id) ON DELETE SET NULL, match_status TEXT, review_status TEXT NOT NULL DEFAULT 'pending_review', review_action TEXT, unresolved_reason TEXT, initial_import INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(uid_validity, imap_uid));
      CREATE INDEX IF NOT EXISTS email_records_review ON email_records(review_status, received_at DESC);
      CREATE TABLE IF NOT EXISTS email_locations (
        id TEXT PRIMARY KEY, email_id TEXT NOT NULL REFERENCES email_records(id) ON DELETE CASCADE, mailbox TEXT NOT NULL DEFAULT '',
        uid_validity TEXT NOT NULL, imap_uid INTEGER NOT NULL, first_seen_at TEXT NOT NULL, last_seen_at TEXT NOT NULL,
        UNIQUE(uid_validity, imap_uid));
      CREATE INDEX IF NOT EXISTS email_locations_email ON email_locations(email_id);
      CREATE TABLE IF NOT EXISTS email_threads (
        id TEXT PRIMARY KEY, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS email_thread_keys (
        thread_id TEXT NOT NULL REFERENCES email_threads(id) ON DELETE CASCADE, kind TEXT NOT NULL, value TEXT NOT NULL, created_at TEXT NOT NULL,
        PRIMARY KEY(kind, value));
      CREATE INDEX IF NOT EXISTS email_thread_keys_thread ON email_thread_keys(thread_id);
      CREATE TABLE IF NOT EXISTS email_thread_messages (
        thread_id TEXT NOT NULL REFERENCES email_threads(id) ON DELETE CASCADE, email_id TEXT NOT NULL REFERENCES email_records(id) ON DELETE CASCADE,
        link_method TEXT NOT NULL, linked_at TEXT NOT NULL, PRIMARY KEY(email_id));
      CREATE INDEX IF NOT EXISTS email_thread_messages_thread ON email_thread_messages(thread_id);
      CREATE TABLE IF NOT EXISTS outreach_conversation_threads (
        record_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, thread_id TEXT NOT NULL REFERENCES email_threads(id) ON DELETE CASCADE,
        link_method TEXT NOT NULL, linked_at TEXT NOT NULL, PRIMARY KEY(thread_id));
      CREATE INDEX IF NOT EXISTS outreach_conversation_threads_record ON outreach_conversation_threads(record_id);
      CREATE TABLE IF NOT EXISTS outreach_merge_operations (
        id TEXT PRIMARY KEY, canonical_record_id TEXT NOT NULL REFERENCES jobs(id), source_record_id TEXT NOT NULL REFERENCES jobs(id), moved_thread_ids_json TEXT NOT NULL,
        source_status TEXT NOT NULL, source_archive_reason TEXT, source_archive_seen_at TEXT, created_at TEXT NOT NULL, undone_at TEXT,
        CHECK (canonical_record_id <> source_record_id));
      CREATE INDEX IF NOT EXISTS outreach_merge_operations_canonical ON outreach_merge_operations(canonical_record_id,created_at DESC);
      CREATE TABLE IF NOT EXISTS outreach_participants (
        record_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE, email TEXT NOT NULL, name TEXT,
        first_seen_at TEXT NOT NULL, last_seen_at TEXT NOT NULL, PRIMARY KEY(record_id,email));
      CREATE INDEX IF NOT EXISTS outreach_participants_email ON outreach_participants(email);
      CREATE TABLE IF NOT EXISTS email_effects (
        id TEXT PRIMARY KEY, email_id TEXT NOT NULL REFERENCES email_records(id) ON DELETE CASCADE, job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        previous_status TEXT NOT NULL, previous_result_outcome TEXT, next_status TEXT NOT NULL, next_result_outcome TEXT, automatic INTEGER NOT NULL, applied_at TEXT NOT NULL, reverted_at TEXT,
        UNIQUE(email_id, job_id));
      CREATE TABLE IF NOT EXISTS backup_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1), webhook_url TEXT NOT NULL DEFAULT '', encrypted_webhook_secret TEXT NOT NULL DEFAULT '', automatic_enabled INTEGER NOT NULL DEFAULT 0,
        interval_hours INTEGER NOT NULL DEFAULT 24, last_sync_at TEXT, last_sync_status TEXT, last_error TEXT, updated_at TEXT NOT NULL DEFAULT '');
      INSERT OR IGNORE INTO backup_settings (id, updated_at) VALUES (1, '');
      CREATE TABLE IF NOT EXISTS display_settings (
        id INTEGER PRIMARY KEY CHECK (id = 1), inactive_after_days INTEGER NOT NULL DEFAULT 15, updated_at TEXT NOT NULL DEFAULT '');
      INSERT OR IGNORE INTO display_settings (id, inactive_after_days, updated_at) VALUES (1, 15, '');
      CREATE TABLE IF NOT EXISTS parser_source_settings (
        source TEXT PRIMARY KEY, mode TEXT NOT NULL DEFAULT 'preset', updated_at TEXT NOT NULL DEFAULT '');`);
    this.db.exec(`CREATE TABLE IF NOT EXISTS jobops_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1), enabled INTEGER NOT NULL DEFAULT 0, base_url TEXT NOT NULL DEFAULT 'http://localhost:3001', username TEXT NOT NULL DEFAULT '', encrypted_password TEXT NOT NULL DEFAULT '', auto_sync INTEGER NOT NULL DEFAULT 0,
      last_sync_at TEXT, last_sync_status TEXT, last_error TEXT, synced_count INTEGER NOT NULL DEFAULT 0, skipped_count INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT '');
      INSERT OR IGNORE INTO jobops_settings (id, updated_at) VALUES (1, '');
      CREATE TABLE IF NOT EXISTS jobops_sync (
        job_id TEXT PRIMARY KEY REFERENCES jobs(id) ON DELETE CASCADE, jobops_job_id TEXT, status TEXT NOT NULL DEFAULT 'pending', excluded INTEGER NOT NULL DEFAULT 0, last_error TEXT, synced_at TEXT, updated_at TEXT NOT NULL DEFAULT '');
      CREATE INDEX IF NOT EXISTS jobops_sync_status ON jobops_sync(status, excluded);`);
    const insertParserSourceSetting = this.db.prepare("INSERT OR IGNORE INTO parser_source_settings (source, mode, updated_at) VALUES (?, 'preset', '')");
    for (const source of ParserSourcePresets) insertParserSourceSetting.run(source);
    const imapColumns = this.db.prepare('PRAGMA table_info(imap_settings)').all() as Array<{ name: string }>;
    const needsMailboxUpgrade = !imapColumns.some(column => column.name === 'interview_mailbox');
    if (needsMailboxUpgrade) this.db.exec("ALTER TABLE imap_settings ADD COLUMN interview_mailbox TEXT NOT NULL DEFAULT ''");
    if (!imapColumns.some(column => column.name === 'rejection_mailbox')) this.db.exec("ALTER TABLE imap_settings ADD COLUMN rejection_mailbox TEXT NOT NULL DEFAULT ''");
    if (!imapColumns.some(column => column.name === 'outreach_mailbox')) this.db.exec("ALTER TABLE imap_settings ADD COLUMN outreach_mailbox TEXT NOT NULL DEFAULT ''");
    if (!imapColumns.some(column => column.name === 'inbox_mailbox')) this.db.exec("ALTER TABLE imap_settings ADD COLUMN inbox_mailbox TEXT NOT NULL DEFAULT ''");
    if (!imapColumns.some(column => column.name === 'sent_mailbox')) this.db.exec("ALTER TABLE imap_settings ADD COLUMN sent_mailbox TEXT NOT NULL DEFAULT ''");
    if (needsMailboxUpgrade) {
      this.db.exec("UPDATE imap_settings SET interview_mailbox=mailbox WHERE interview_mailbox='' AND mailbox<>''");
      this.db.exec(`INSERT OR IGNORE INTO imap_mailbox_sync_state (mailbox, uid_validity, last_processed_uid, updated_at)
        SELECT interview_mailbox, uid_validity, last_processed_uid, imap_sync_state.updated_at
        FROM imap_settings CROSS JOIN imap_sync_state WHERE interview_mailbox<>''`);
    }
    const emailEffectColumns = this.db.prepare('PRAGMA table_info(email_effects)').all() as Array<{ name: string }>;
    if (!emailEffectColumns.some(column => column.name === 'previous_interview_stage')) this.db.exec('ALTER TABLE email_effects ADD COLUMN previous_interview_stage TEXT');
    if (!emailEffectColumns.some(column => column.name === 'next_interview_stage')) this.db.exec('ALTER TABLE email_effects ADD COLUMN next_interview_stage TEXT');
    const emailColumns = this.db.prepare('PRAGMA table_info(email_records)').all() as Array<{ name: string }>;
    if (!emailColumns.some(column => column.name === 'body_source')) this.db.exec("ALTER TABLE email_records ADD COLUMN body_source TEXT NOT NULL DEFAULT 'plain'");
    if (!emailColumns.some(column => column.name === 'review_action')) this.db.exec('ALTER TABLE email_records ADD COLUMN review_action TEXT');
    if (!emailColumns.some(column => column.name === 'body_html')) this.db.exec('ALTER TABLE email_records ADD COLUMN body_html TEXT');
    if (!emailColumns.some(column => column.name === 'rfc_message_id')) this.db.exec('ALTER TABLE email_records ADD COLUMN rfc_message_id TEXT');
    if (!emailColumns.some(column => column.name === 'in_reply_to')) this.db.exec('ALTER TABLE email_records ADD COLUMN in_reply_to TEXT');
    if (!emailColumns.some(column => column.name === 'references_json')) this.db.exec("ALTER TABLE email_records ADD COLUMN references_json TEXT NOT NULL DEFAULT '[]'");
    if (!emailColumns.some(column => column.name === 'provider_message_id')) this.db.exec('ALTER TABLE email_records ADD COLUMN provider_message_id TEXT');
    if (!emailColumns.some(column => column.name === 'provider_thread_id')) this.db.exec('ALTER TABLE email_records ADD COLUMN provider_thread_id TEXT');
    if (!emailColumns.some(column => column.name === 'subject')) this.db.exec('ALTER TABLE email_records ADD COLUMN subject TEXT');
    if (!emailColumns.some(column => column.name === 'sender_name')) this.db.exec('ALTER TABLE email_records ADD COLUMN sender_name TEXT');
    if (!emailColumns.some(column => column.name === 'sender_email')) this.db.exec('ALTER TABLE email_records ADD COLUMN sender_email TEXT');
    if (!emailColumns.some(column => column.name === 'recipients_json')) this.db.exec("ALTER TABLE email_records ADD COLUMN recipients_json TEXT NOT NULL DEFAULT '[]'");
    if (!emailColumns.some(column => column.name === 'direction')) this.db.exec("ALTER TABLE email_records ADD COLUMN direction TEXT NOT NULL DEFAULT 'unknown'");
    if (!emailColumns.some(column => column.name === 'original_url')) this.db.exec('ALTER TABLE email_records ADD COLUMN original_url TEXT');
    this.db.exec("UPDATE email_records SET references_json='[]' WHERE references_json IS NULL OR json_valid(references_json)=0");
    this.db.exec("UPDATE email_records SET recipients_json='[]' WHERE recipients_json IS NULL OR json_valid(recipients_json)=0");
    this.db.exec("UPDATE email_records SET direction='unknown' WHERE direction IS NULL OR direction NOT IN ('incoming','outgoing','unknown')");
    this.db.exec("CREATE UNIQUE INDEX IF NOT EXISTS email_records_rfc_message_id ON email_records(rfc_message_id) WHERE rfc_message_id IS NOT NULL AND TRIM(rfc_message_id) <> '';");
    this.db.exec("CREATE INDEX IF NOT EXISTS email_records_provider_message_id ON email_records(provider_message_id) WHERE provider_message_id IS NOT NULL AND TRIM(provider_message_id) <> '';");
    this.db.exec(`INSERT OR IGNORE INTO email_locations (id,email_id,mailbox,uid_validity,imap_uid,first_seen_at,last_seen_at)
      SELECT lower(hex(randomblob(16))), id,
        CASE WHEN instr(uid_validity, char(31)) > 0 THEN substr(uid_validity, 1, instr(uid_validity, char(31)) - 1) ELSE '' END,
        uid_validity, imap_uid, created_at, updated_at FROM email_records`);
    const unthreaded = this.db.prepare('SELECT email_records.id,email_records.updated_at FROM email_records LEFT JOIN email_thread_messages ON email_thread_messages.email_id=email_records.id WHERE email_thread_messages.email_id IS NULL ORDER BY email_records.received_at,email_records.created_at').all() as Array<{ id: string; updated_at: string }>;
    const backfillThreads = this.db.transaction(() => { for (const email of unthreaded) this.resolveEmailThread(email.id, email.updated_at); });
    backfillThreads();
    this.clearLinkedOutreachReviews();
    this.db.exec(`INSERT OR IGNORE INTO outreach_participants (record_id,email,name,first_seen_at,last_seen_at)
      SELECT id, LOWER(TRIM(outreach_contact_email)), outreach_contact_name, created_at, updated_at FROM jobs
      WHERE record_type='cold_outreach' AND TRIM(COALESCE(outreach_contact_email,''))<>''`);
    const linkedEmails = this.db.prepare(`SELECT outreach_conversation_threads.record_id,email_records.id AS email_id FROM outreach_conversation_threads
      JOIN email_thread_messages ON email_thread_messages.thread_id=outreach_conversation_threads.thread_id
      JOIN email_records ON email_records.id=email_thread_messages.email_id`).all() as Array<{ record_id: string; email_id: string }>;
    const backfillParticipants = this.db.transaction(() => { for (const item of linkedEmails) this.recordEmailParticipants(item.record_id, item.email_id); });
    backfillParticipants();
    this.db.prepare(`UPDATE email_records SET review_status='ignored', review_action=NULL, unresolved_reason='outreach_linked', updated_at=?
      WHERE review_status='pending_review' AND id IN (SELECT email_thread_messages.email_id FROM email_thread_messages JOIN outreach_conversation_threads ON outreach_conversation_threads.thread_id=email_thread_messages.thread_id)`).run(new Date().toISOString());
    this.db.exec("UPDATE jobs SET status='archived', archive_reason=CASE WHEN EXISTS (SELECT 1 FROM email_effects WHERE email_effects.job_id=jobs.id AND email_effects.automatic=1) THEN 'email_exact' ELSE 'email_review' END, archive_seen_at=updated_at WHERE status='result' AND result_outcome='rejected' AND EXISTS (SELECT 1 FROM email_effects WHERE email_effects.job_id=jobs.id)");
  }
  import(parsed: ParsedJob, raw: { html: string; text: string | null; collectorVersion: string; capturedAt: string; pageTitle?: string }) {
    const now = new Date().toISOString();
    const existingBySourceId = parsed.sourceJobId
      ? this.db.prepare('SELECT * FROM jobs WHERE source = ? AND source_job_id = ?').get(parsed.source, parsed.sourceJobId) as JobRow | undefined
      : undefined;
    // LinkedIn's current search view uses ?currentJobId= rather than /jobs/view/:id.
    // Older cards captured before that identifier was supported have no source_job_id;
    // prefer that legacy card so a re-save enriches it instead of creating a twin.
    const legacyLinkedIn = parsed.source === 'linkedin' && parsed.sourceJobId
      ? this.db.prepare("SELECT * FROM jobs WHERE source='linkedin' AND source_job_id IS NULL AND source_url LIKE ? ORDER BY created_at ASC LIMIT 1").get(`%currentJobId=${parsed.sourceJobId}%`) as JobRow | undefined
      : undefined;
    const existing = legacyLinkedIn ?? existingBySourceId ?? this.db.prepare('SELECT * FROM jobs WHERE source_url = ? AND source_job_id IS NULL').get(parsed.sourceUrl) as JobRow | undefined;
    let jobId: string; let action: 'created' | 'updated' | 'unchanged';
    const comparable = JSON.stringify([parsed.title ?? null, parsed.company ?? null, parsed.location ?? null, parsed.workplaceType ?? null, parsed.employmentType ?? null, parsed.descriptionHtml ?? null, parsed.descriptionText ?? null, parsed.parseStatus]);
    if (existing) {
      jobId = existing.id;
      const prior = JSON.stringify([existing.title, existing.company, existing.location, existing.workplace_type, existing.employment_type, existing.description_html, existing.description_text, existing.parse_status]);
      action = prior === comparable ? 'unchanged' : 'updated';
      const needsSourceId = Boolean(parsed.sourceJobId && existing.source_job_id !== parsed.sourceJobId);
      if (action === 'updated' || needsSourceId) this.db.prepare('UPDATE jobs SET source=?, source_job_id=COALESCE(?, source_job_id), source_url=?, title=?, company=?, location=?, workplace_type=?, employment_type=?, description_html=?, description_text=?, captured_at=?, parse_status=? WHERE id=?').run(parsed.source, parsed.sourceJobId ?? null, parsed.sourceUrl, parsed.title ?? null, parsed.company ?? null, parsed.location ?? null, parsed.workplaceType ?? null, parsed.employmentType ?? null, parsed.descriptionHtml ?? null, parsed.descriptionText ?? null, raw.capturedAt, parsed.parseStatus, jobId);
    } else {
      jobId = crypto.randomUUID(); action = 'created';
      this.db.prepare(`INSERT INTO jobs (id,source,source_job_id,source_url,title,company,location,workplace_type,employment_type,description_html,description_text,status,notes,captured_at,created_at,updated_at,last_activity_at,parse_status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(jobId, parsed.source, parsed.sourceJobId ?? null, parsed.sourceUrl, parsed.title ?? null, parsed.company ?? null, parsed.location ?? null, parsed.workplaceType ?? null, parsed.employmentType ?? null, parsed.descriptionHtml ?? null, parsed.descriptionText ?? null, 'saved', '', raw.capturedAt, now, now, now, parsed.parseStatus);
      this.insertEvent(jobId, 'saved', now);
    }
    this.db.prepare('INSERT INTO snapshots (id,job_id,source,source_url,content_type,page_title,raw_html,raw_text,collector_version,parser_version,parse_status,captured_at,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)').run(crypto.randomUUID(), jobId, parsed.source, parsed.sourceUrl, 'job', raw.pageTitle ?? null, raw.html, raw.text, raw.collectorVersion, parsed.parserVersion, parsed.parseStatus, raw.capturedAt, now);
    return { jobId, action };
  }
  createOutreachRecord(input: { company?: string | null; contact_name?: string | null; contact_email?: string | null; summary?: string | null; notes?: string; occurred_at?: string }) {
    const id = crypto.randomUUID(); const occurredAt = input.occurred_at ?? new Date().toISOString();
    this.db.prepare(`INSERT INTO jobs (id,record_type,source,source_job_id,source_url,title,company,outreach_contact_name,outreach_contact_email,outreach_summary,outreach_summary_edited,status,notes,captured_at,created_at,updated_at,last_activity_at,parse_status)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(id, 'cold_outreach', 'cold_outreach', id, '', null, input.company?.trim() || null, input.contact_name?.trim() || null, input.contact_email?.trim().toLowerCase() || null, input.summary?.trim() || null, input.summary?.trim() ? 1 : 0, 'saved', input.notes ?? '', occurredAt, occurredAt, occurredAt, occurredAt, 'not_applicable');
    this.insertEvent(id, 'saved', occurredAt);
    if (input.contact_email?.trim()) this.upsertOutreachParticipant(id, input.contact_email, input.contact_name ?? null, occurredAt);
    return this.get(id)!;
  }
  list(filters: { search?: string; record_type?: string; status?: string; source?: string; company?: string; tag?: string; country?: string | string[]; language?: string | string[]; match?: string | string[]; job_id?: string | string[]; order?: string; archive?: string; inactive?: string }) {
    const where: string[] = []; const values: unknown[] = [];
    const inactiveModifier = `-${this.displaySettings().inactive_after_days} days`;
    if (filters.search) { where.push('(title LIKE ? OR company LIKE ? OR outreach_contact_name LIKE ? OR outreach_contact_email LIKE ? OR outreach_summary LIKE ?)'); values.push(...Array(5).fill(`%${filters.search}%`)); }
    if (filters.record_type === 'application' || filters.record_type === 'cold_outreach') { where.push('record_type = ?'); values.push(filters.record_type); }
    if (filters.status) { where.push('status = ?'); values.push(filters.status); }
    if (filters.source) { where.push('source = ?'); values.push(filters.source); }
    if (filters.company) { where.push("TRIM(LOWER(COALESCE(company, ''))) = TRIM(LOWER(?))"); values.push(filters.company); }
    if (filters.tag) { where.push('EXISTS (SELECT 1 FROM job_tags WHERE job_tags.job_id=jobs.id AND job_tags.tag_id=?)'); values.push(filters.tag); }
    const jobIds = [...new Set((Array.isArray(filters.job_id) ? filters.job_id : filters.job_id ? [filters.job_id] : []).map(id => id.trim()).filter(Boolean))];
    if (jobIds.length) { where.push(`jobs.id IN (${jobIds.map(() => '?').join(',')})`); values.push(...jobIds); }
    const matches = [...new Set((Array.isArray(filters.match) ? filters.match : filters.match ? [filters.match] : []).map(match => match.trim()).filter(Boolean))];
    if (matches.length) { where.push("record_type='application'"); const alternatives: string[] = []; const classifications = matches.filter(match => match !== 'not_analyzed'); if (classifications.length) { alternatives.push(`(SELECT classification FROM job_match_analyses WHERE job_match_analyses.job_id=jobs.id AND job_match_analyses.status='completed' ORDER BY completed_at DESC LIMIT 1) IN (${classifications.map(() => '?').join(',')})`); values.push(...classifications); } if (matches.includes('not_analyzed')) alternatives.push("NOT EXISTS (SELECT 1 FROM job_match_analyses WHERE job_match_analyses.job_id=jobs.id AND job_match_analyses.status='completed')"); where.push(`(${alternatives.join(' OR ')})`); }
    const countries = [...new Set((Array.isArray(filters.country) ? filters.country : filters.country ? [filters.country] : []).map(country => country.trim()).filter(Boolean))];
    if (countries.length) {
      where.push("record_type='application'");
      const alternatives: string[] = []; const codes = countries.filter(country => country !== '__unknown__');
      if (countries.includes('__unknown__')) alternatives.push("geo_country_code IS NULL OR TRIM(geo_country_code) = ''");
      if (codes.length) { alternatives.push(`geo_country_code IN (${codes.map(() => '?').join(',')})`); values.push(...codes.map(country => country.toUpperCase())); }
      where.push(`(${alternatives.join(' OR ')})`);
    }
    const languages = [...new Set((Array.isArray(filters.language) ? filters.language : filters.language ? [filters.language] : []).map(language => language.trim().toLowerCase()).filter(Boolean))];
    if (languages.length) {
      where.push("record_type='application'");
      const alternatives: string[] = []; const codes = languages.filter(language => language !== '__unknown__');
      if (languages.includes('__unknown__')) alternatives.push("posting_language_code IS NULL OR TRIM(posting_language_code) = ''");
      if (codes.length) { alternatives.push(`LOWER(posting_language_code) IN (${codes.map(() => '?').join(',')})`); values.push(...codes); }
      where.push(`(${alternatives.join(' OR ')})`);
    }
    if (jobIds.length && filters.archive === 'all') { /* A Sankey selection can contain active and archived applications. */ }
    else if (filters.archive === 'only') where.push("status = 'archived'");
    else {
      // Inactive is a derived display state, never an archival state.  The
      // email matcher requests `archive=all` so it keeps seeing these jobs.
      where.push("status != 'archived'");
      if (filters.inactive === 'only') { where.push(`julianday(${hiringActivitySql}) < julianday('now', ?)`); values.push(inactiveModifier); }
      else if (filters.archive !== 'all') {
        // Once a process has reached an interview, inactivity is an overlay,
        // not a reason to remove it from its current board stage.
        where.push(`(julianday(${hiringActivitySql}) >= julianday('now', ?) OR status IN ('interview', 'result'))`);
        values.push(inactiveModifier);
      }
    }
    const order = { newest: 'jobs.captured_at DESC', oldest: 'jobs.captured_at ASC', updated: 'jobs.last_activity_at DESC', company: 'jobs.company COLLATE NOCASE ASC', location: 'jobs.location COLLATE NOCASE ASC', title: "CASE WHEN jobs.record_type='cold_outreach' THEN COALESCE(jobs.outreach_contact_name,jobs.outreach_contact_email,'') ELSE COALESCE(jobs.title,'') END COLLATE NOCASE ASC", waiting: 'last_event_at ASC' }[filters.order ?? 'newest'] ?? 'jobs.captured_at DESC';
    return this.db.prepare(`SELECT jobs.*,
      CASE WHEN jobs.status != 'archived' AND julianday(${hiringActivitySql}) < julianday('now', ?) THEN 1 ELSE 0 END AS is_inactive,
      ${hiringActivitySql} AS last_event_at,
      CASE jobs.status
        WHEN 'saved' THEN jobs.created_at
        WHEN 'sent' THEN COALESCE((SELECT MAX(occurred_at) FROM job_events WHERE job_id = jobs.id AND type = 'applied'), jobs.updated_at, jobs.created_at)
        WHEN 'interview' THEN COALESCE((SELECT MAX(occurred_at) FROM job_events WHERE job_id = jobs.id AND type IN ('hr_screening', 'interview', 'final_interview', 'follow_up')), jobs.updated_at, jobs.created_at)
        WHEN 'result' THEN COALESCE((SELECT MAX(occurred_at) FROM job_events WHERE job_id = jobs.id AND type = 'result'), jobs.updated_at, jobs.created_at)
        ELSE COALESCE(jobs.updated_at, jobs.created_at)
      END AS stage_started_at
      FROM jobs ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY ${order}`).all(inactiveModifier, ...values) as JobRow[];
  }
  search(query: string, limit = 12) {
    const term = query.trim();
    if (term.length < 2) return [] as Array<Pick<JobRow, 'id' | 'record_type' | 'title' | 'company' | 'location' | 'outreach_contact_name' | 'outreach_contact_email' | 'status'> & { is_inactive: number }>;
    const inactiveModifier = `-${this.displaySettings().inactive_after_days} days`;
    const cappedLimit = Math.max(1, Math.min(limit, 25));
    return this.db.prepare(`SELECT jobs.id, jobs.record_type, jobs.title, jobs.company, jobs.location, jobs.outreach_contact_name, jobs.outreach_contact_email, jobs.status,
      CASE WHEN jobs.status != 'archived' AND julianday(${hiringActivitySql}) < julianday('now', ?) THEN 1 ELSE 0 END AS is_inactive
      FROM jobs
      WHERE instr(LOWER(COALESCE(jobs.title, '')), LOWER(?)) > 0
        OR instr(LOWER(COALESCE(jobs.company, '')), LOWER(?)) > 0
        OR instr(LOWER(COALESCE(jobs.outreach_contact_name, '')), LOWER(?)) > 0
        OR instr(LOWER(COALESCE(jobs.outreach_contact_email, '')), LOWER(?)) > 0
        OR instr(LOWER(COALESCE(jobs.outreach_summary, '')), LOWER(?)) > 0
      ORDER BY
        CASE WHEN instr(LOWER(CASE WHEN jobs.record_type='cold_outreach' THEN COALESCE(jobs.outreach_contact_name,jobs.outreach_contact_email,'') ELSE COALESCE(jobs.title,'') END), LOWER(?)) > 0 THEN 0 ELSE 1 END,
        CASE WHEN jobs.status = 'archived' THEN 2 WHEN julianday(${hiringActivitySql}) < julianday('now', ?) THEN 1 ELSE 0 END,
        ${hiringActivitySql} DESC
      LIMIT ?`).all(inactiveModifier, term, term, term, term, term, term, inactiveModifier, cappedLimit) as Array<Pick<JobRow, 'id' | 'record_type' | 'title' | 'company' | 'location' | 'outreach_contact_name' | 'outreach_contact_email' | 'status'> & { is_inactive: number }>;
  }
  jobOptions() {
    return this.db.prepare("SELECT id, company, title, status, location, geo_region, geo_country FROM jobs WHERE record_type='application' ORDER BY CASE WHEN status='archived' THEN 1 ELSE 0 END, captured_at DESC").all() as Array<Pick<JobRow, 'id' | 'company' | 'title' | 'status' | 'location' | 'geo_region' | 'geo_country'>>;
  }
  currentInterviewProcesses() { return this.db.prepare("SELECT id, interview_stage FROM jobs WHERE record_type='application' AND status='interview' ORDER BY last_activity_at DESC").all() as Array<Pick<JobRow, 'id' | 'interview_stage'>>; }
  countryFilters() { return this.db.prepare("SELECT geo_country AS name, geo_country_code AS code FROM jobs WHERE record_type='application' AND status != 'archived' GROUP BY geo_country, geo_country_code ORDER BY COALESCE(geo_country, '') COLLATE NOCASE ASC").all() as Array<{ name: string | null; code: string | null }>; }
  languageFilters() { return this.db.prepare("SELECT posting_language_code AS code FROM jobs WHERE record_type='application' AND status != 'archived' GROUP BY posting_language_code ORDER BY COALESCE(posting_language_code, '') COLLATE NOCASE ASC").all() as Array<{ code: string | null }>; }
  geographyBackfillCandidates(options: { includeArchived?: boolean; limit?: number } = {}) {
    const archiveClause = options.includeArchived ? '' : "AND status != 'archived'";
    const limit = Math.max(1, Math.min(options.limit ?? 10_000, 100_000));
    return this.db.prepare(`SELECT jobs.*, COALESCE((SELECT MAX(occurred_at) FROM job_events WHERE job_id = jobs.id AND type IN (${hiringStageEventSql})), jobs.created_at) AS last_event_at,
      CASE jobs.status WHEN 'saved' THEN jobs.created_at ELSE COALESCE(jobs.updated_at, jobs.created_at) END AS stage_started_at
      FROM jobs WHERE record_type='application' AND (posting_language_code IS NULL OR (geo_source IS NULL AND geo_country_code IS NULL AND geo_country IS NULL AND geo_region IS NULL AND geo_city IS NULL))
      AND (COALESCE(location, '') <> '' OR COALESCE(description_text, '') <> '') ${archiveClause}
      ORDER BY created_at ASC LIMIT ?`).all(limit) as JobRow[];
  }
  languageBackfillCandidates(options: { includeArchived?: boolean; limit?: number } = {}) {
    const archiveClause = options.includeArchived ? '' : "AND status != 'archived'";
    const limit = Math.max(1, Math.min(options.limit ?? 10_000, 100_000));
    return this.db.prepare(`SELECT jobs.*, COALESCE((SELECT MAX(occurred_at) FROM job_events WHERE job_id = jobs.id AND type IN (${hiringStageEventSql})), jobs.created_at) AS last_event_at,
      CASE jobs.status WHEN 'saved' THEN jobs.created_at ELSE COALESCE(jobs.updated_at, jobs.created_at) END AS stage_started_at
      FROM jobs WHERE record_type='application' AND COALESCE(TRIM(description_text), '') <> '' ${archiveClause}
      ORDER BY created_at ASC LIMIT ?`).all(limit) as JobRow[];
  }
  setPostingLanguage(id: string, languageCode: string) {
    this.db.prepare('UPDATE jobs SET posting_language_code=? WHERE id=?').run(languageCode, id);
  }
  get(id: string) { return this.db.prepare(`SELECT jobs.*, COALESCE((SELECT MAX(occurred_at) FROM job_events WHERE job_id = jobs.id AND type IN (${hiringStageEventSql})), jobs.created_at) AS last_event_at,
    CASE jobs.status
      WHEN 'saved' THEN jobs.created_at
      WHEN 'sent' THEN COALESCE((SELECT MAX(occurred_at) FROM job_events WHERE job_id = jobs.id AND type = 'applied'), jobs.updated_at, jobs.created_at)
      WHEN 'interview' THEN COALESCE((SELECT MAX(occurred_at) FROM job_events WHERE job_id = jobs.id AND type IN ('hr_screening', 'interview', 'final_interview', 'follow_up')), jobs.updated_at, jobs.created_at)
      WHEN 'result' THEN COALESCE((SELECT MAX(occurred_at) FROM job_events WHERE job_id = jobs.id AND type = 'result'), jobs.updated_at, jobs.created_at)
      ELSE COALESCE(jobs.updated_at, jobs.created_at)
    END AS stage_started_at
    FROM jobs WHERE id=?`).get(id) as JobRow | undefined; }
  events(id: string) { return this.db.prepare('SELECT * FROM job_events WHERE job_id=? ORDER BY occurred_at DESC, created_at DESC').all(id) as JobEventRow[]; }
  private readonly applicationDatesSql = `WITH applications AS (
    SELECT job_events.job_id, MIN(job_events.occurred_at) AS applied_at FROM job_events JOIN jobs ON jobs.id=job_events.job_id WHERE job_events.type='applied' AND jobs.record_type='application' GROUP BY job_events.job_id
    UNION ALL
    SELECT jobs.id, jobs.created_at FROM jobs
    WHERE jobs.record_type='application' AND NOT EXISTS (SELECT 1 FROM job_events WHERE job_id=jobs.id AND type='applied')
      AND (jobs.status IN ('sent','interview','result')
        OR EXISTS (SELECT 1 FROM job_events WHERE job_id=jobs.id AND type IN ('applied','hr_screening','interview','final_interview','follow_up','rejection_received'))
        OR jobs.archive_reason IN ('email_exact','email_review'))
  )`;
  firstApplicationDay(timeZone = 'UTC') {
    const { first } = this.db.prepare(`${this.applicationDatesSql} SELECT MIN(applied_at) AS first FROM applications`).get() as { first: string | null };
    return first ? dayInTimeZone(first, timeZone) : null;
  }
  applicationStats(from?: string, to?: string, timeZone = 'UTC') {
    const range = from && to ? utcRangeForLocalDays(from, to, timeZone) : null;
    // Only constrain submission dates. A later rejection never erases an interview.
    const rows = this.db.prepare(`${this.applicationDatesSql}
      SELECT a.applied_at, CASE
        WHEN j.status='interview' OR j.result_outcome='offer'
          OR EXISTS (SELECT 1 FROM job_events WHERE job_id=j.id AND occurred_at >= a.applied_at AND type IN ('hr_screening','interview','final_interview','follow_up'))
          OR EXISTS (SELECT 1 FROM email_records WHERE proposed_job_id=j.id AND received_at >= a.applied_at AND review_status='applied' AND category IN ('interview_invitation','offer'))
          THEN 'interviews'
        WHEN j.result_outcome='rejected'
          OR EXISTS (SELECT 1 FROM job_events WHERE job_id=j.id AND occurred_at >= a.applied_at AND type='rejection_received')
          OR EXISTS (SELECT 1 FROM email_records WHERE proposed_job_id=j.id AND received_at >= a.applied_at AND review_status='applied' AND category='rejection')
          THEN 'rejected'
        ELSE 'pending' END AS segment
      FROM applications a JOIN jobs j ON j.id=a.job_id
      ${range ? 'WHERE a.applied_at >= ? AND a.applied_at < ?' : ''}`)
      .all(...(range ? [range.start, range.end] : [])) as Array<{ applied_at: string; segment: 'interviews' | 'rejected' | 'pending' }>;
    const counts = new Map<string, { day: string; count: number; pending: number; rejected: number; interviews: number }>();
    for (const row of rows) {
      const day = dayInTimeZone(row.applied_at, timeZone);
      const entry = counts.get(day) ?? { day, count: 0, pending: 0, rejected: 0, interviews: 0 };
      entry.count++;
      entry[row.segment]++;
      counts.set(day, entry);
    }
    return [...counts.values()].sort((a, b) => a.day.localeCompare(b.day));
  }
  applicationEffectiveness(from?: string, to?: string, timeZone = 'UTC') {
    const values: string[] = []; const where: string[] = [];
    if (from && to) { const range = utcRangeForLocalDays(from, to, timeZone); where.push('applications.applied_at >= ?', 'applications.applied_at < ?'); values.push(range.start, range.end); }
    const rows = this.db.prepare(`WITH applications AS (
      SELECT job_events.job_id, MIN(job_events.occurred_at) AS applied_at FROM job_events JOIN jobs ON jobs.id=job_events.job_id WHERE job_events.type='applied' AND jobs.record_type='application' GROUP BY job_events.job_id
      UNION ALL
      SELECT jobs.id, jobs.created_at
      FROM jobs
      WHERE jobs.record_type='application' AND NOT EXISTS (SELECT 1 FROM job_events WHERE job_id=jobs.id AND type='applied')
        AND (jobs.status IN ('sent','interview','result')
          OR EXISTS (SELECT 1 FROM job_events WHERE job_id=jobs.id AND type IN ('applied','hr_screening','interview','final_interview','follow_up','rejection_received'))
          OR jobs.archive_reason IN ('email_exact','email_review'))
    ), response_candidates AS (
      SELECT applications.job_id, MIN(job_events.occurred_at) AS response_at
      FROM applications JOIN job_events ON job_events.job_id=applications.job_id
      WHERE job_events.type IN ('rejection_received','hr_screening','interview','final_interview','follow_up') AND job_events.occurred_at >= applications.applied_at
      GROUP BY applications.job_id
      UNION ALL
      SELECT applications.job_id, MIN(email_records.received_at) AS response_at
      FROM applications JOIN email_records ON email_records.proposed_job_id=applications.job_id
      WHERE email_records.review_status='applied' AND email_records.category IN ('rejection','interview_invitation','assessment','decision_delayed','offer') AND email_records.received_at >= applications.applied_at
      GROUP BY applications.job_id
    ), first_responses AS (
      SELECT job_id, MIN(response_at) AS response_at FROM response_candidates GROUP BY job_id
    ), hr_response_candidates AS (
      SELECT applications.job_id, MIN(job_events.occurred_at) AS hr_response_at
      FROM applications JOIN job_events ON job_events.job_id=applications.job_id
      WHERE job_events.type IN ('hr_screening','interview','final_interview','follow_up') AND job_events.occurred_at >= applications.applied_at
      GROUP BY applications.job_id
      UNION ALL
      SELECT applications.job_id, MIN(email_records.received_at) AS hr_response_at
      FROM applications JOIN email_records ON email_records.proposed_job_id=applications.job_id
      WHERE email_records.review_status='applied' AND email_records.category IN ('interview_invitation','offer') AND email_records.received_at >= applications.applied_at
      GROUP BY applications.job_id
    ), hr_responses AS (
      SELECT job_id, MIN(hr_response_at) AS hr_response_at FROM hr_response_candidates GROUP BY job_id
    )
      SELECT jobs.id, jobs.title, jobs.company, jobs.status, jobs.geo_city, jobs.location, jobs.source, jobs.geo_country_code, jobs.geo_country, jobs.result_outcome, applications.applied_at,
        first_responses.response_at, hr_responses.hr_response_at,
        (SELECT classification FROM job_match_analyses WHERE job_id=jobs.id AND status='completed' ORDER BY completed_at DESC LIMIT 1) AS ai_classification
      FROM jobs JOIN applications ON applications.job_id=jobs.id
      LEFT JOIN first_responses ON first_responses.job_id=jobs.id
      LEFT JOIN hr_responses ON hr_responses.job_id=jobs.id ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`).all(...values) as Array<Omit<ApplicationEffectivenessRow, 'tags'>>;
    const tagsByJob = new Map<string, string[]>();
    if (rows.length) { const tagRows = this.db.prepare(`SELECT job_tags.job_id, tags.name FROM job_tags JOIN tags ON tags.id=job_tags.tag_id WHERE job_tags.job_id IN (${rows.map(() => '?').join(',')})`).all(...rows.map(row => row.id)) as Array<{ job_id: string; name: string }>; for (const tag of tagRows) tagsByJob.set(tag.job_id, [...(tagsByJob.get(tag.job_id) ?? []), tag.name]); }
    return rows.map(row => ({ ...row, tags: tagsByJob.get(row.id) ?? [] }));
  }
  applicationSankey(from?: string, to?: string, timeZone = 'UTC') {
    const values: string[] = []; const where: string[] = [];
    if (from && to) { const range = utcRangeForLocalDays(from, to, timeZone); where.push('applications.applied_at >= ?', 'applications.applied_at < ?'); values.push(range.start, range.end); }
    const rows = this.db.prepare(`WITH applications AS (
      SELECT job_events.job_id, MIN(job_events.occurred_at) AS applied_at FROM job_events JOIN jobs ON jobs.id=job_events.job_id WHERE job_events.type='applied' AND jobs.record_type='application' GROUP BY job_events.job_id
      UNION ALL
      SELECT jobs.id, COALESCE((SELECT MIN(occurred_at) FROM job_events WHERE job_id=jobs.id AND type IN ('hr_screening', 'interview', 'final_interview', 'follow_up')), jobs.created_at)
      FROM jobs
      WHERE jobs.record_type='application' AND (jobs.status IN ('sent', 'interview', 'result')
        OR jobs.archive_reason IN ('email_exact','email_review')
        OR EXISTS (SELECT 1 FROM job_events WHERE job_id=jobs.id AND type IN ('applied','hr_screening', 'interview', 'final_interview', 'follow_up', 'rejection_received')))
        AND NOT EXISTS (SELECT 1 FROM job_events WHERE job_id=jobs.id AND type='applied')
    ) SELECT jobs.id, jobs.source, jobs.geo_country_code, jobs.geo_country, jobs.geo_city, jobs.location, jobs.posting_language_code, (SELECT classification FROM job_match_analyses WHERE job_id=jobs.id AND status='completed' ORDER BY completed_at DESC LIMIT 1) AS ai_classification, CASE WHEN jobs.result_outcome IS NOT NULL THEN jobs.result_outcome WHEN jobs.status='archived' AND jobs.archive_reason IN ('email_exact','email_review') THEN 'rejected' ELSE NULL END AS result_outcome, applications.applied_at
      FROM jobs JOIN applications ON applications.job_id=jobs.id ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`).all(...values) as Array<Omit<ApplicationSankeyRow, 'tags' | 'events'>>;
    const tagsByJob = new Map<string, Array<{ id: string; name: string; color: string }>>();
    const eventsByJob = new Map<string, Array<Pick<JobEventRow, 'type' | 'occurred_at' | 'created_at'>>>();
    if (rows.length) {
      const tagRows = this.db.prepare(`SELECT job_tags.job_id, tags.id, tags.name, tags.color FROM job_tags JOIN tags ON tags.id=job_tags.tag_id WHERE job_tags.job_id IN (${rows.map(() => '?').join(',')})`).all(...rows.map(row => row.id)) as Array<{ job_id: string; id: string; name: string; color: string }>;
      for (const tag of tagRows) tagsByJob.set(tag.job_id, [...(tagsByJob.get(tag.job_id) ?? []), { id: tag.id, name: tag.name, color: tag.color }]);
      const eventRows = this.db.prepare(`SELECT job_id, type, occurred_at, created_at FROM job_events WHERE job_id IN (${rows.map(() => '?').join(',')}) AND type IN ('hr_screening','interview','final_interview','follow_up','result','rejection_received') ORDER BY job_id, occurred_at, created_at`).all(...rows.map(row => row.id)) as Array<Pick<JobEventRow, 'job_id' | 'type' | 'occurred_at' | 'created_at'>>;
      for (const event of eventRows) eventsByJob.set(event.job_id, [...(eventsByJob.get(event.job_id) ?? []), { type: event.type, occurred_at: event.occurred_at, created_at: event.created_at }]);
    }
    return rows.map(row => ({ ...row, events: eventsByJob.get(row.id) ?? [], tags: tagsByJob.get(row.id) ?? [] }));
  }
  cohortApplications(from?: string, to?: string, timeZone = 'UTC') {
    const values: string[] = []; const where: string[] = [];
    if (from && to) { const range = utcRangeForLocalDays(from, to, timeZone); where.push('applications.applied_at >= ?', 'applications.applied_at < ?'); values.push(range.start, range.end); }
    return this.db.prepare(`WITH applications AS (
      SELECT job_events.job_id, MIN(job_events.occurred_at) AS applied_at, 'applied_event' AS application_date_source FROM job_events JOIN jobs ON jobs.id=job_events.job_id WHERE job_events.type='applied' AND jobs.record_type='application' GROUP BY job_events.job_id
      UNION ALL
      SELECT jobs.id, jobs.created_at AS applied_at, 'created_at' AS application_date_source
      FROM jobs
      WHERE jobs.record_type='application' AND NOT EXISTS (SELECT 1 FROM job_events WHERE job_id=jobs.id AND type='applied')
        AND (jobs.status IN ('sent','interview','result')
          OR EXISTS (SELECT 1 FROM job_events WHERE job_id=jobs.id AND type IN ('applied','hr_screening','interview','final_interview','follow_up','rejection_received'))
          OR jobs.archive_reason IN ('email_exact','email_review'))
    ) SELECT jobs.id, applications.applied_at, applications.application_date_source,
      (SELECT MIN(occurred_at) FROM job_events WHERE job_id=jobs.id AND type IN ('rejection_received','hr_screening','interview','final_interview','follow_up') AND occurred_at >= applications.applied_at) AS first_response_event_at,
      (SELECT MIN(received_at) FROM email_records WHERE proposed_job_id=jobs.id AND review_status='applied' AND category IN ('rejection','interview_invitation','assessment','decision_delayed','offer') AND received_at >= applications.applied_at) AS first_response_email_at,
      (SELECT MIN(occurred_at) FROM job_events WHERE job_id=jobs.id AND type IN ('hr_screening','interview','final_interview','follow_up') AND occurred_at >= applications.applied_at) AS first_hr_event_at,
      (SELECT MIN(received_at) FROM email_records WHERE proposed_job_id=jobs.id AND review_status='applied' AND category IN ('interview_invitation','offer') AND received_at >= applications.applied_at) AS first_hr_email_at,
      CASE WHEN (jobs.status='interview' OR jobs.result_outcome='offer')
        AND NOT EXISTS (SELECT 1 FROM job_events WHERE job_id=jobs.id AND type IN ('hr_screening','interview','final_interview','follow_up') AND occurred_at >= applications.applied_at)
        AND NOT EXISTS (SELECT 1 FROM email_records WHERE proposed_job_id=jobs.id AND review_status='applied' AND category IN ('interview_invitation','offer') AND received_at >= applications.applied_at)
      THEN 1 ELSE 0 END AS has_undated_hr_progression
      FROM applications JOIN jobs ON jobs.id=applications.job_id ${where.length ? `WHERE ${where.join(' AND ')}` : ''}`).all(...values) as CohortApplicationRow[];
  }
  cohortMissingApplicationDate() { return 0; }
  strategyCohorts(from?: string, to?: string, timeZone = 'UTC') { const rows = this.cohortApplications(from, to, timeZone).map(row => ({ id: row.id, appliedAt: row.applied_at, applicationDateEstimated: row.application_date_source !== 'applied_event', firstResponseEventAt: row.first_response_event_at, firstResponseEmailAt: row.first_response_email_at, firstHrEventAt: row.first_hr_event_at, firstHrEmailAt: row.first_hr_email_at, hasUndatedHrProgression: Boolean(row.has_undated_hr_progression) })); return calculateCohortAnalytics(rows, { asOf: new Date(), missingApplicationDate: this.cohortMissingApplicationDate() }); }
  jobCounts() {
    return this.db.prepare(`SELECT COUNT(*) AS total,
      SUM(CASE WHEN status='archived' THEN 1 ELSE 0 END) AS archived
      FROM jobs
      WHERE record_type='application'
        AND (status IN ('sent','interview','result')
          OR archive_reason IN ('email_exact','email_review')
          OR EXISTS (SELECT 1 FROM job_events WHERE job_id=jobs.id AND type IN ('applied','hr_screening','interview','final_interview','follow_up','rejection_received')))`).get() as { total: number; archived: number | null };
  }
  private insertEvent(jobId: string, type: JobEventType, occurredAt: string, note = '') { this.db.prepare('INSERT INTO job_events (id,job_id,type,occurred_at,note,created_at) VALUES (?,?,?,?,?,?)').run(crypto.randomUUID(), jobId, type, occurredAt, note, new Date().toISOString()); if (hiringStageEventSet.has(type)) this.db.prepare('UPDATE jobs SET last_activity_at=MAX(COALESCE(last_activity_at, created_at), ?) WHERE id=?').run(occurredAt, jobId); }
  appointments(jobId: string) { return this.db.prepare("SELECT * FROM interview_appointments WHERE job_id=? ORDER BY CASE status WHEN 'cancelled' THEN 1 ELSE 0 END, starts_at ASC").all(jobId) as InterviewAppointmentRow[]; }
  outreachApplicationLinks(recordId: string) { return this.db.prepare(`SELECT jobs.id,jobs.company,jobs.title,jobs.status,links.note,links.created_at FROM outreach_application_links AS links JOIN jobs ON jobs.id=links.application_job_id WHERE links.outreach_record_id=? ORDER BY links.created_at DESC`).all(recordId) as Array<Pick<JobRow, 'id' | 'company' | 'title' | 'status'> & { note: string; created_at: string }>; }
  linkOutreachApplication(recordId: string, applicationId: string, note = '') { const outreach = this.get(recordId); const application = this.get(applicationId); if (!outreach || outreach.record_type !== 'cold_outreach') throw new Error('Cold Outreach record not found.'); if (!application || application.record_type !== 'application') throw new Error('Application record not found.'); this.db.prepare('INSERT INTO outreach_application_links (outreach_record_id,application_job_id,note,created_at) VALUES (?,?,?,?) ON CONFLICT(outreach_record_id,application_job_id) DO UPDATE SET note=excluded.note').run(recordId, applicationId, note.trim(), new Date().toISOString()); return this.outreachApplicationLinks(recordId); }
  unlinkOutreachApplication(recordId: string, applicationId: string) { const result = this.db.prepare('DELETE FROM outreach_application_links WHERE outreach_record_id=? AND application_job_id=?').run(recordId, applicationId); return result.changes > 0; }
  nextAppointment(jobId: string) { const now = new Date().toISOString(); return this.db.prepare("SELECT * FROM interview_appointments WHERE job_id=? AND status IN ('proposed', 'confirmed') ORDER BY CASE WHEN starts_at >= ? THEN 0 ELSE 1 END, CASE WHEN starts_at >= ? THEN starts_at END ASC, CASE WHEN starts_at < ? THEN starts_at END DESC LIMIT 1").get(jobId, now, now, now) as InterviewAppointmentRow | undefined; }
  private chunks(ids: string[], size = 900) { return Array.from({ length: Math.ceil(ids.length / size) }, (_, index) => ids.slice(index * size, (index + 1) * size)); }
  tagsForJobs(ids: string[]) {
    const result = new Map(ids.map(id => [id, [] as TagRow[]]));
    for (const batch of this.chunks(ids)) {
      if (!batch.length) continue;
      const rows = this.db.prepare(`SELECT job_tags.job_id, tags.* FROM tags JOIN job_tags ON job_tags.tag_id=tags.id WHERE job_tags.job_id IN (${batch.map(() => '?').join(',')}) ORDER BY tags.name COLLATE NOCASE`).all(...batch) as Array<TagRow & { job_id: string }>;
      for (const { job_id, ...tag } of rows) result.get(job_id)?.push(tag);
    }
    return result;
  }
  nextAppointmentsForJobs(ids: string[]) {
    const result = new Map<string, InterviewAppointmentRow>(); const now = new Date().toISOString();
    for (const batch of this.chunks(ids)) {
      if (!batch.length) continue;
      const rows = this.db.prepare(`SELECT current.* FROM interview_appointments AS current WHERE current.job_id IN (${batch.map(() => '?').join(',')}) AND current.status IN ('proposed', 'confirmed') AND current.id=(SELECT candidate.id FROM interview_appointments AS candidate WHERE candidate.job_id=current.job_id AND candidate.status IN ('proposed', 'confirmed') ORDER BY CASE WHEN candidate.starts_at >= ? THEN 0 ELSE 1 END, CASE WHEN candidate.starts_at >= ? THEN candidate.starts_at END ASC, CASE WHEN candidate.starts_at < ? THEN candidate.starts_at END DESC LIMIT 1)`).all(...batch, now, now, now) as InterviewAppointmentRow[];
      for (const row of rows) result.set(row.job_id, row);
    }
    return result;
  }
  createAppointment(jobId: string, input: Pick<InterviewAppointmentRow, 'stage' | 'starts_at' | 'time_zone' | 'format' | 'meeting_url' | 'note'> & { status?: InterviewAppointmentStatus; source_email_id?: string | null }) {
    if (!this.get(jobId)) return undefined;
    const now = new Date().toISOString(); const id = crypto.randomUUID();
    this.db.prepare('INSERT INTO interview_appointments (id,job_id,stage,starts_at,time_zone,format,meeting_url,note,source_email_id,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)').run(id, jobId, input.stage, input.starts_at, input.time_zone ?? null, input.format, input.meeting_url ?? null, input.note, input.source_email_id ?? null, input.status ?? 'confirmed', now, now);
    return this.db.prepare('SELECT * FROM interview_appointments WHERE id=?').get(id) as InterviewAppointmentRow;
  }
  updateAppointment(jobId: string, appointmentId: string, input: Partial<Pick<InterviewAppointmentRow, 'stage' | 'starts_at' | 'time_zone' | 'format' | 'meeting_url' | 'note' | 'status'>>) {
    const old = this.db.prepare('SELECT * FROM interview_appointments WHERE id=? AND job_id=?').get(appointmentId, jobId) as InterviewAppointmentRow | undefined; if (!old) return undefined;
    this.db.prepare('UPDATE interview_appointments SET stage=?, starts_at=?, time_zone=?, format=?, meeting_url=?, note=?, status=?, updated_at=? WHERE id=?').run(input.stage ?? old.stage, input.starts_at ?? old.starts_at, input.time_zone === undefined ? old.time_zone : input.time_zone, input.format ?? old.format, input.meeting_url === undefined ? old.meeting_url : input.meeting_url, input.note ?? old.note, input.status ?? old.status, new Date().toISOString(), appointmentId);
    return this.db.prepare('SELECT * FROM interview_appointments WHERE id=?').get(appointmentId) as InterviewAppointmentRow;
  }
  addEvent(id: string, event: JobEventCreate) { const old = this.get(id); if (!old) return undefined; this.insertEvent(id, event.type, event.occurred_at, event.note); const interviewStage = ['hr_screening', 'interview', 'final_interview', 'follow_up'].includes(event.type) ? event.type as InterviewStage : null; const changesHiringStage = hiringStageEventSet.has(event.type); this.db.prepare('UPDATE jobs SET status=?, interview_stage=?, updated_at=?, last_activity_at=? WHERE id=?').run(interviewStage ? 'interview' : old.status, interviewStage ?? old.interview_stage, changesHiringStage ? new Date().toISOString() : old.updated_at, changesHiringStage ? [old.last_activity_at, event.occurred_at].sort().at(-1) : old.last_activity_at, id); return this.get(id); }
  private reconcileTimeline(id: string) {
    const old = this.get(id); if (!old) return undefined;
    const latest = this.db.prepare(`SELECT type FROM job_events WHERE job_id=? AND type IN (${hiringStageEventSql}) ORDER BY CASE WHEN type='saved' THEN 1 ELSE 0 END, occurred_at DESC, created_at DESC LIMIT 1`).get(id) as { type: JobEventType } | undefined;
    const interviewStage = latest && ['hr_screening', 'interview', 'final_interview', 'follow_up'].includes(latest.type) ? latest.type as InterviewStage : null;
    const eventStatus: Partial<Record<JobEventType, JobStatus>> = { saved: 'saved', applied: 'sent', hr_screening: 'interview', interview: 'interview', final_interview: 'interview', follow_up: 'interview', result: 'result' };
    const status = old.status === 'archived' ? old.status : latest ? eventStatus[latest.type] ?? old.status : 'saved';
    const nextInterviewStage = status === 'interview' ? interviewStage ?? old.interview_stage ?? 'hr_screening' : null;
    const activity = this.db.prepare(`SELECT MAX(occurred_at) AS occurred_at FROM job_events WHERE job_id=? AND type IN (${hiringStageEventSql})`).get(id) as { occurred_at: string | null };
    const lastActivityAt = [old.created_at, old.captured_at, activity.occurred_at].filter((value): value is string => Boolean(value)).sort().at(-1)!;
    this.db.prepare('UPDATE jobs SET status=?, interview_stage=?, updated_at=?, last_activity_at=? WHERE id=?').run(status, nextInterviewStage, new Date().toISOString(), lastActivityAt, id);
    return this.get(id);
  }
  updateEvent(jobId: string, eventId: string, patch: JobEventPatch) {
    const event = this.db.prepare('SELECT * FROM job_events WHERE id=? AND job_id=?').get(eventId, jobId) as JobEventRow | undefined; if (!event) return undefined;
    const transaction = this.db.transaction(() => { this.db.prepare('UPDATE job_events SET type=?, occurred_at=?, note=? WHERE id=? AND job_id=?').run(patch.type ?? event.type, patch.occurred_at ?? event.occurred_at, patch.note ?? event.note, eventId, jobId); return this.reconcileTimeline(jobId); });
    return transaction();
  }
  deleteEvent(jobId: string, eventId: string) {
    const transaction = this.db.transaction(() => { const deleted = this.db.prepare('DELETE FROM job_events WHERE id=? AND job_id=?').run(eventId, jobId); return deleted.changes ? this.reconcileTimeline(jobId) : undefined; });
    return transaction();
  }
  update(id: string, patch: JobPatch, _options: { touchActivity?: boolean } = {}) {
    const old = this.get(id); if (!old) return undefined;
    const status = patch.interview_stage ? 'interview' : patch.status ?? old.status;
    const interviewStage = old.record_type === 'application' && status === 'interview' ? patch.interview_stage ?? (old.status === 'interview' ? old.interview_stage ?? 'hr_screening' : 'hr_screening') : null;
    const now = new Date().toISOString();
    const archiveReason = status === 'archived' ? (patch.status === 'archived' ? 'manual' : old.archive_reason) : null; const archiveSeenAt = status === 'archived' ? (patch.status === 'archived' ? now : old.archive_seen_at) : null;
    const geoTouched = patch.geo_country_code !== undefined || patch.geo_country !== undefined || patch.geo_region !== undefined || patch.geo_city !== undefined;
    const geoChanged = geoTouched && (patch.geo_country_code !== undefined && patch.geo_country_code !== old.geo_country_code || patch.geo_country !== undefined && patch.geo_country !== old.geo_country || patch.geo_region !== undefined && patch.geo_region !== old.geo_region || patch.geo_city !== undefined && patch.geo_city !== old.geo_city);
    const geoSource = patch.geo_source === undefined ? (geoChanged ? 'manual' : old.geo_source) : patch.geo_source;
    const manualArchiveReason = status === 'archived' && archiveReason === 'manual' ? patch.manual_archive_reason ?? old.manual_archive_reason : null;
    const resultOutcome = manualArchiveReason ? (manualArchiveReason === 'rejection' ? 'rejected' : 'other') : patch.result_outcome === undefined ? old.result_outcome : patch.result_outcome;
    const changesHiringStage = status !== old.status || interviewStage !== old.interview_stage || resultOutcome !== old.result_outcome;
    const lastActivityAt = changesHiringStage ? now : old.last_activity_at;
    this.db.prepare('UPDATE jobs SET source_url=?, title=?, company=?, location=?, geo_country_code=?, geo_country=?, geo_region=?, geo_city=?, posting_language_code=?, geo_source=?, employment_type=?, workplace_type=?, application_id=?, result_outcome=?, status=?, interview_stage=?, archive_reason=?, manual_archive_reason=?, archive_seen_at=?, cover_letter_text=?, cover_letter_updated_at=?, outreach_contact_name=?, outreach_contact_email=?, outreach_summary=?, outreach_summary_edited=?, notes=?, created_at=?, updated_at=?, last_activity_at=? WHERE id=?').run(patch.source_url ?? old.source_url, patch.title ?? old.title, patch.company === undefined ? old.company : patch.company, patch.location === undefined ? old.location : patch.location, patch.geo_country_code === undefined ? old.geo_country_code : patch.geo_country_code, patch.geo_country === undefined ? old.geo_country : patch.geo_country, patch.geo_region === undefined ? old.geo_region : patch.geo_region, patch.geo_city === undefined ? old.geo_city : patch.geo_city, patch.posting_language_code === undefined ? old.posting_language_code : patch.posting_language_code, geoSource, patch.employment_type === undefined ? old.employment_type : patch.employment_type, patch.workplace_type === undefined ? old.workplace_type : patch.workplace_type, patch.application_id === undefined ? old.application_id : patch.application_id, resultOutcome, status, interviewStage, archiveReason, manualArchiveReason, archiveSeenAt, patch.cover_letter_text === undefined ? old.cover_letter_text : patch.cover_letter_text, patch.cover_letter_text === undefined ? old.cover_letter_updated_at : now, patch.outreach_contact_name === undefined ? old.outreach_contact_name : patch.outreach_contact_name, patch.outreach_contact_email === undefined ? old.outreach_contact_email : patch.outreach_contact_email, patch.outreach_summary === undefined ? old.outreach_summary : patch.outreach_summary, patch.outreach_summary === undefined ? old.outreach_summary_edited : 1, patch.notes ?? old.notes, patch.created_at ?? old.created_at, changesHiringStage ? now : old.updated_at, lastActivityAt, id);
    if (old.record_type === 'application' && status === 'interview' && interviewStage && interviewStage !== old.interview_stage) this.insertEvent(id, interviewStage, now);
    else if (old.record_type === 'application' && patch.status && patch.status !== old.status) { const eventType: Partial<Record<JobStatus, JobEventType>> = { sent: 'applied', result: 'result' }; const event = eventType[status]; if (event) this.insertEvent(id, event, now); }
    return this.get(id);
  }
  saveCoverLetter(id: string, text: string, model: string) {
    if (!this.get(id)) return undefined;
    const now = new Date().toISOString();
    this.db.prepare('UPDATE jobs SET cover_letter_text=?, cover_letter_model=?, cover_letter_updated_at=? WHERE id=?').run(text, model, now, id);
    return this.get(id);
  }
  updateParsedMetadata(id: string, patch: Partial<Pick<JobRow, 'title' | 'company' | 'location' | 'workplace_type' | 'employment_type' | 'description_html' | 'description_text'>>) {
    const old = this.get(id); if (!old) return undefined;
    this.db.prepare('UPDATE jobs SET title=?, company=?, location=?, workplace_type=?, employment_type=?, description_html=?, description_text=? WHERE id=?').run(patch.title === undefined ? old.title : patch.title, patch.company === undefined ? old.company : patch.company, patch.location === undefined ? old.location : patch.location, patch.workplace_type === undefined ? old.workplace_type : patch.workplace_type, patch.employment_type === undefined ? old.employment_type : patch.employment_type, patch.description_html === undefined ? old.description_html : patch.description_html, patch.description_text === undefined ? old.description_text : patch.description_text, id);
    return this.get(id);
  }
  delete(id: string) { return this.db.prepare('DELETE FROM jobs WHERE id=?').run(id).changes > 0; }
  listTags() { return this.db.prepare('SELECT * FROM tags ORDER BY name COLLATE NOCASE').all() as TagRow[]; }
  listTagsWithUsage() { return this.db.prepare('SELECT tags.*, COUNT(job_tags.job_id) AS job_count FROM tags LEFT JOIN job_tags ON job_tags.tag_id=tags.id GROUP BY tags.id ORDER BY job_count DESC, tags.name COLLATE NOCASE').all() as Array<TagRow & { job_count: number }>; }
  createTag(input: TagCreate) { const now = new Date().toISOString(); const tag = { id: crypto.randomUUID(), ...input, created_at: now, updated_at: now }; this.db.prepare('INSERT INTO tags (id,name,color,created_at,updated_at) VALUES (?,?,?,?,?)').run(tag.id, tag.name, tag.color, now, now); return tag; }
  updateTag(id: string, input: TagPatch) { const old = this.db.prepare('SELECT * FROM tags WHERE id=?').get(id) as TagRow | undefined; if (!old) return undefined; const now = new Date().toISOString(); this.db.prepare('UPDATE tags SET name=?, color=?, updated_at=? WHERE id=?').run(input.name ?? old.name, input.color ?? old.color, now, id); return this.db.prepare('SELECT * FROM tags WHERE id=?').get(id) as TagRow; }
  deleteTag(id: string) { return this.db.prepare('DELETE FROM tags WHERE id=?').run(id).changes > 0; }
  tagsForJob(id: string) { return this.db.prepare('SELECT tags.* FROM tags JOIN job_tags ON job_tags.tag_id=tags.id WHERE job_tags.job_id=? ORDER BY tags.name COLLATE NOCASE').all(id) as TagRow[]; }
  setTags(id: string, tagIds: string[]) { if (!this.get(id)) return undefined; const uniqueTagIds = [...new Set(tagIds)]; const existing = this.db.prepare(`SELECT id FROM tags WHERE id IN (${uniqueTagIds.map(() => '?').join(',') || "''"})`).all(...uniqueTagIds) as Array<{ id: string }>; if (existing.length !== uniqueTagIds.length) throw new Error('Unknown tag'); const transaction = this.db.transaction(() => { this.db.prepare('DELETE FROM job_tags WHERE job_id=?').run(id); const insert = this.db.prepare('INSERT INTO job_tags (job_id,tag_id) VALUES (?,?)'); uniqueTagIds.forEach(tagId => insert.run(id, tagId)); }); transaction(); return this.tagsForJob(id); }
  latestSnapshot(id: string) { return this.db.prepare('SELECT * FROM snapshots WHERE job_id=? ORDER BY created_at DESC,id DESC LIMIT 1').get(id) as { source: string; source_url: string; page_title: string | null; raw_html: string; raw_text: string | null; captured_at: string } | undefined; }
  snapshotSummaries(id: string) { return this.db.prepare('SELECT id,job_id,source,source_url,content_type,page_title,collector_version,parser_version,parse_status,captured_at,created_at,LENGTH(raw_html) AS html_length,LENGTH(COALESCE(raw_text,\'\')) AS text_length FROM snapshots WHERE job_id=? ORDER BY created_at DESC,id DESC').all(id) as SnapshotSummaryRow[]; }
  snapshot(id: string, snapshotId: string) { return this.db.prepare('SELECT * FROM snapshots WHERE job_id=? AND id=?').get(id, snapshotId) as SnapshotRow | undefined; }
  deleteOldSnapshot(id: string, snapshotId: string) { return this.db.transaction(() => { const snapshots = this.snapshotSummaries(id); const index = snapshots.findIndex(snapshot => snapshot.id === snapshotId); if (index < 0) return 'not_found' as const; if (index === 0) return 'latest' as const; this.db.prepare('DELETE FROM snapshots WHERE job_id=? AND id=?').run(id, snapshotId); return 'deleted' as const; })(); }
  private connectionSelect = `SELECT c.id, c.provider_id, c.sort_order, p.provider_type, p.display_name, p.base_url, p.encrypted_api_key,
    c.model, c.temperature, c.max_output_tokens, c.timeout_ms, p.requests_per_minute, p.tokens_per_minute,
    c.email_requests_per_minute, CASE WHEN c.enabled=1 AND p.enabled=1 THEN 1 ELSE 0 END AS enabled, c.enabled AS model_enabled,
    p.enabled AS provider_enabled, p.profile_consent_at, c.created_at, c.updated_at
    FROM ai_provider_connections c JOIN ai_providers p ON p.id=c.provider_id`;
  listConnections() { return (this.db.prepare(`${this.connectionSelect} ORDER BY p.created_at DESC, c.sort_order, c.created_at`).all() as AiConnectionRow[]).map(this.publicConnection); }
  private usageSummary(connectionId: string, model: string): AiUsageSummary { const row = this.db.prepare('SELECT COUNT(*) AS requests, SUM(input_tokens) AS input_tokens, SUM(output_tokens) AS output_tokens, SUM(total_tokens) AS total_tokens, MAX(created_at) AS last_used_at FROM ai_usage_events WHERE connection_id=? AND model=?').get(connectionId, model) as AiUsageSummary; return { requests: Number(row.requests), input_tokens: row.input_tokens === null ? null : Number(row.input_tokens), output_tokens: row.output_tokens === null ? null : Number(row.output_tokens), total_tokens: row.total_tokens === null ? null : Number(row.total_tokens), last_used_at: row.last_used_at }; }
  private publicConnection = ({ encrypted_api_key, email_requests_per_minute: _legacyEmailRequestsPerMinute, enabled, model_enabled, provider_enabled: _providerEnabled, ...row }: AiConnectionRow): AiConnectionPublic => ({ ...row, enabled: Boolean(enabled), model_enabled: Boolean(model_enabled), api_key_configured: Boolean(encrypted_api_key), usage: this.usageSummary(row.id, row.model) });
  recordAiUsage(input: { connection_id: string; model: string; purpose: string; input_tokens?: number; output_tokens?: number; total_tokens?: number }) { const safeCount = (value: number | undefined) => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? Math.round(value) : null; this.db.prepare('INSERT INTO ai_usage_events (id,connection_id,model,purpose,input_tokens,output_tokens,total_tokens,created_at) VALUES (?,?,?,?,?,?,?,?)').run(crypto.randomUUID(), input.connection_id, input.model, input.purpose, safeCount(input.input_tokens), safeCount(input.output_tokens), safeCount(input.total_tokens), new Date().toISOString()); }
  getConnection(id: string) { return this.db.prepare(`${this.connectionSelect} WHERE c.id=?`).get(id) as AiConnectionRow | undefined; }
  createConnection(input: { provider_type: ProviderType; display_name: string; base_url?: string; encrypted_api_key: string; model: string; temperature: number; max_output_tokens: number; timeout_ms: number; requests_per_minute: number; tokens_per_minute: number; enabled: boolean }) {
    const now = new Date().toISOString(); const providerId = crypto.randomUUID(); const modelId = crypto.randomUUID();
    const create = this.db.transaction(() => {
      this.db.prepare('INSERT INTO ai_providers (id,provider_type,display_name,base_url,encrypted_api_key,requests_per_minute,tokens_per_minute,enabled,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)').run(providerId, input.provider_type, input.display_name, input.base_url || null, input.encrypted_api_key, input.requests_per_minute, input.tokens_per_minute, input.enabled ? 1 : 0, now, now);
      this.db.prepare('INSERT INTO ai_provider_connections (id,provider_id,sort_order,provider_type,display_name,base_url,encrypted_api_key,model,temperature,max_output_tokens,timeout_ms,requests_per_minute,tokens_per_minute,enabled,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(modelId, providerId, 0, input.provider_type, input.display_name, input.base_url || null, '', input.model, input.temperature, input.max_output_tokens, input.timeout_ms, input.requests_per_minute, input.tokens_per_minute, input.enabled ? 1 : 0, now, now);
    });
    create(); return this.publicConnection(this.getConnection(modelId)!);
  }
  updateConnection(id: string, input: Partial<{ provider_type: ProviderType; display_name: string; base_url: string; encrypted_api_key: string; model: string; temperature: number; max_output_tokens: number; timeout_ms: number; requests_per_minute: number; tokens_per_minute: number; enabled: boolean }>) {
    const old = this.getConnection(id); if (!old || !old.provider_id) return undefined; const now = new Date().toISOString();
    const update = this.db.transaction(() => {
      this.db.prepare('UPDATE ai_providers SET provider_type=?, display_name=?, base_url=?, encrypted_api_key=?, requests_per_minute=?, tokens_per_minute=?, enabled=?, updated_at=? WHERE id=?').run(input.provider_type ?? old.provider_type, input.display_name ?? old.display_name, input.base_url === undefined ? old.base_url : input.base_url || null, input.encrypted_api_key ?? old.encrypted_api_key, input.requests_per_minute ?? old.requests_per_minute, input.tokens_per_minute ?? old.tokens_per_minute, input.enabled === undefined ? old.provider_enabled : input.enabled ? 1 : 0, now, old.provider_id);
      this.db.prepare('UPDATE ai_provider_connections SET provider_type=?, display_name=?, base_url=?, model=?, temperature=?, max_output_tokens=?, timeout_ms=?, requests_per_minute=?, tokens_per_minute=?, enabled=COALESCE(?,enabled), updated_at=? WHERE id=?').run(input.provider_type ?? old.provider_type, input.display_name ?? old.display_name, input.base_url === undefined ? old.base_url : input.base_url || null, input.model ?? old.model, input.temperature ?? old.temperature, input.max_output_tokens ?? old.max_output_tokens, input.timeout_ms ?? old.timeout_ms, input.requests_per_minute ?? old.requests_per_minute, input.tokens_per_minute ?? old.tokens_per_minute, input.enabled === undefined ? null : input.enabled ? 1 : 0, now, id);
    });
    update(); return this.publicConnection(this.getConnection(id)!);
  }
  deleteConnection(id: string) {
    const remove = this.db.transaction((connectionId: string) => {
      const connection = this.getConnection(connectionId); if (!connection) return false;
      this.db.prepare('UPDATE ai_settings SET default_connection_id=CASE WHEN default_connection_id=? THEN NULL ELSE default_connection_id END, tag_connection_id=CASE WHEN tag_connection_id=? THEN NULL ELSE tag_connection_id END, email_connection_id=CASE WHEN email_connection_id=? THEN NULL ELSE email_connection_id END, generic_parse_connection_id=CASE WHEN generic_parse_connection_id=? THEN NULL ELSE generic_parse_connection_id END, snapshot_parse_connection_id=CASE WHEN snapshot_parse_connection_id=? THEN NULL ELSE snapshot_parse_connection_id END WHERE id=1').run(connectionId, connectionId, connectionId, connectionId, connectionId);
      this.db.prepare("UPDATE ai_function_routes SET target_type=NULL, model_id=NULL, provider_id=NULL, updated_at=? WHERE target_type='model' AND model_id=?").run(new Date().toISOString(), connectionId);
      const changed = this.db.prepare('DELETE FROM ai_provider_connections WHERE id=?').run(connectionId).changes > 0;
      if (connection.provider_id && !this.db.prepare('SELECT 1 FROM ai_provider_connections WHERE provider_id=? LIMIT 1').get(connection.provider_id)) {
        this.db.prepare("UPDATE ai_function_routes SET target_type=NULL, provider_id=NULL, model_id=NULL, updated_at=? WHERE target_type='provider' AND provider_id=?").run(new Date().toISOString(), connection.provider_id);
        this.db.prepare('DELETE FROM ai_providers WHERE id=?').run(connection.provider_id);
      }
      return changed;
    });
    return remove(id);
  }
  private publicProvider = ({ encrypted_api_key, enabled, ...provider }: AiProviderRow): AiProviderPublic => ({ ...provider, enabled: Boolean(enabled), api_key_configured: Boolean(encrypted_api_key), models: this.listConnections().filter(model => model.provider_id === provider.id) });
  listProviders() {
    const providers = this.db.prepare('SELECT * FROM ai_providers ORDER BY created_at DESC').all() as AiProviderRow[];
    return providers.map(this.publicProvider);
  }
  getProvider(id: string) { return this.db.prepare('SELECT * FROM ai_providers WHERE id=?').get(id) as AiProviderRow | undefined; }
  createProvider(input: { provider_type: ProviderType; display_name: string; base_url?: string; encrypted_api_key: string; requests_per_minute: number; tokens_per_minute: number; enabled: boolean }) {
    const now = new Date().toISOString(); const id = crypto.randomUUID();
    this.db.prepare('INSERT INTO ai_providers (id,provider_type,display_name,base_url,encrypted_api_key,requests_per_minute,tokens_per_minute,enabled,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)').run(id, input.provider_type, input.display_name, input.base_url || null, input.encrypted_api_key, input.requests_per_minute, input.tokens_per_minute, input.enabled ? 1 : 0, now, now);
    return this.publicProvider(this.getProvider(id)!);
  }
  updateProvider(id: string, input: Partial<{ provider_type: ProviderType; display_name: string; base_url: string; encrypted_api_key: string; requests_per_minute: number; tokens_per_minute: number; enabled: boolean }>) {
    const old = this.getProvider(id); if (!old) return undefined; const now = new Date().toISOString();
    const providerType = input.provider_type ?? old.provider_type; const displayName = input.display_name ?? old.display_name; const baseUrl = input.base_url === undefined ? old.base_url : input.base_url || null; const rpm = input.requests_per_minute ?? old.requests_per_minute; const tpm = input.tokens_per_minute ?? old.tokens_per_minute;
    const update = this.db.transaction(() => {
      this.db.prepare('UPDATE ai_providers SET provider_type=?, display_name=?, base_url=?, encrypted_api_key=?, requests_per_minute=?, tokens_per_minute=?, enabled=?, updated_at=? WHERE id=?').run(providerType, displayName, baseUrl, input.encrypted_api_key ?? old.encrypted_api_key, rpm, tpm, input.enabled === undefined ? old.enabled : input.enabled ? 1 : 0, now, id);
      this.db.prepare('UPDATE ai_provider_connections SET provider_type=?, display_name=?, base_url=?, requests_per_minute=?, tokens_per_minute=?, updated_at=? WHERE provider_id=?').run(providerType, displayName, baseUrl, rpm, tpm, now, id);
    });
    update(); return this.publicProvider(this.getProvider(id)!);
  }
  deleteProvider(id: string) {
    if (!this.getProvider(id)) return false;
    this.listConnections().filter(model => model.provider_id === id).forEach(model => this.deleteConnection(model.id));
    if (!this.getProvider(id)) return true;
    this.db.prepare("UPDATE ai_function_routes SET target_type=NULL, provider_id=NULL, model_id=NULL, updated_at=? WHERE target_type='provider' AND provider_id=?").run(new Date().toISOString(), id);
    return this.db.prepare('DELETE FROM ai_providers WHERE id=?').run(id).changes > 0;
  }
  createModel(providerId: string, input: { model: string; temperature: number; max_output_tokens: number; timeout_ms: number; enabled: boolean }) {
    const provider = this.getProvider(providerId); if (!provider) return undefined; const now = new Date().toISOString(); const id = crypto.randomUUID();
    const nextOrder = Number((this.db.prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS value FROM ai_provider_connections WHERE provider_id=?').get(providerId) as { value: number }).value);
    this.db.prepare('INSERT INTO ai_provider_connections (id,provider_id,sort_order,provider_type,display_name,base_url,encrypted_api_key,model,temperature,max_output_tokens,timeout_ms,requests_per_minute,tokens_per_minute,enabled,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id, providerId, nextOrder, provider.provider_type, provider.display_name, provider.base_url, '', input.model, input.temperature, input.max_output_tokens, input.timeout_ms, provider.requests_per_minute, provider.tokens_per_minute, input.enabled ? 1 : 0, now, now);
    return this.publicConnection(this.getConnection(id)!);
  }
  updateModel(id: string, input: Partial<{ model: string; temperature: number; max_output_tokens: number; timeout_ms: number; sort_order: number; enabled: boolean }>) {
    const old = this.getConnection(id); if (!old) return undefined; const now = new Date().toISOString();
    this.db.prepare('UPDATE ai_provider_connections SET model=?, temperature=?, max_output_tokens=?, timeout_ms=?, sort_order=?, enabled=COALESCE(?,enabled), updated_at=? WHERE id=?').run(input.model ?? old.model, input.temperature ?? old.temperature, input.max_output_tokens ?? old.max_output_tokens, input.timeout_ms ?? old.timeout_ms, input.sort_order ?? old.sort_order, input.enabled === undefined ? null : input.enabled ? 1 : 0, now, id);
    return this.publicConnection(this.getConnection(id)!);
  }
  deleteModel(id: string) {
    const remove = this.db.transaction((modelId: string) => {
      if (!this.getConnection(modelId)) return false;
      this.db.prepare('UPDATE ai_settings SET default_connection_id=CASE WHEN default_connection_id=? THEN NULL ELSE default_connection_id END, tag_connection_id=CASE WHEN tag_connection_id=? THEN NULL ELSE tag_connection_id END, email_connection_id=CASE WHEN email_connection_id=? THEN NULL ELSE email_connection_id END, generic_parse_connection_id=CASE WHEN generic_parse_connection_id=? THEN NULL ELSE generic_parse_connection_id END, snapshot_parse_connection_id=CASE WHEN snapshot_parse_connection_id=? THEN NULL ELSE snapshot_parse_connection_id END WHERE id=1').run(modelId, modelId, modelId, modelId, modelId);
      this.db.prepare("UPDATE ai_function_routes SET target_type=NULL, model_id=NULL, provider_id=NULL, updated_at=? WHERE target_type='model' AND model_id=?").run(new Date().toISOString(), modelId);
      return this.db.prepare('DELETE FROM ai_provider_connections WHERE id=?').run(modelId).changes > 0;
    });
    return remove(id);
  }
  functionRoutes() { return this.db.prepare('SELECT * FROM ai_function_routes ORDER BY function_key').all() as AiFunctionRouteRow[]; }
  functionRoute(key: AiFunctionKey) { return this.db.prepare('SELECT * FROM ai_function_routes WHERE function_key=?').get(key) as AiFunctionRouteRow | undefined; }
  saveFunctionRoute(key: AiFunctionKey, input: { target_type: 'provider' | 'model' | null; provider_id?: string | null; model_id?: string | null; automatic_enabled?: boolean }) {
    const old = this.functionRoute(key); if (!old) return undefined;
    const targetType = input.target_type; const providerId = targetType === 'provider' ? input.provider_id ?? null : null; const modelId = targetType === 'model' ? input.model_id ?? null : null;
    if (providerId && !this.getProvider(providerId)) throw new Error('AI provider does not exist.');
    if (modelId && !this.getConnection(modelId)) throw new Error('AI model does not exist.');
    if (targetType === 'provider' && !providerId || targetType === 'model' && !modelId) throw new Error('Select a valid AI route target.');
    this.db.prepare('UPDATE ai_function_routes SET target_type=?, provider_id=?, model_id=?, automatic_enabled=?, updated_at=? WHERE function_key=?').run(targetType, providerId, modelId, input.automatic_enabled === undefined ? old.automatic_enabled : input.automatic_enabled ? 1 : 0, new Date().toISOString(), key);
    const representativeModelId = modelId ?? (providerId ? (this.db.prepare('SELECT id FROM ai_provider_connections WHERE provider_id=? AND enabled=1 ORDER BY sort_order, created_at LIMIT 1').get(providerId) as { id: string } | undefined)?.id ?? null : null);
    const assignmentColumn: Partial<Record<AiFunctionKey, string>> = { match: 'default_connection_id', tags: 'tag_connection_id', generic_parse: 'generic_parse_connection_id', snapshot_parse: 'snapshot_parse_connection_id', email: 'email_connection_id' };
    const automaticColumn: Partial<Record<AiFunctionKey, string>> = { match: 'auto_match_on_import', tags: 'auto_tags_on_import', location: 'auto_location_on_import', generic_parse: 'auto_generic_parse_on_import', email: 'auto_email_classification' };
    if (assignmentColumn[key]) this.db.prepare(`UPDATE ai_settings SET ${assignmentColumn[key]}=? WHERE id=1`).run(representativeModelId);
    if (input.automatic_enabled !== undefined && automaticColumn[key]) this.db.prepare(`UPDATE ai_settings SET ${automaticColumn[key]}=? WHERE id=1`).run(input.automatic_enabled ? 1 : 0);
    return this.functionRoute(key);
  }
  routeCandidates(key: AiFunctionKey, explicitModelId?: string) {
    if (explicitModelId) { const model = this.getConnection(explicitModelId); return model?.enabled ? [model] : []; }
    const route = this.functionRoute(key); if (!route?.target_type) return [];
    if (route.target_type === 'model') { const model = route.model_id ? this.getConnection(route.model_id) : undefined; return model?.enabled ? [model] : []; }
    return (this.db.prepare(`${this.connectionSelect} WHERE c.provider_id=? AND c.enabled=1 AND p.enabled=1 ORDER BY c.sort_order, c.created_at`).all(route.provider_id) as AiConnectionRow[]);
  }
  settings() { return this.db.prepare('SELECT default_connection_id, default_model, tag_connection_id, email_connection_id, generic_parse_connection_id, snapshot_parse_connection_id, auto_match_on_import, auto_tags_on_import, auto_generic_parse_on_import, auto_location_on_import, auto_email_classification FROM ai_settings WHERE id=1').get() as AiSettingsRow; }
  updateSettings(patch: Partial<AiSettingsRow>) {
    const old = this.settings();
    this.db.prepare('UPDATE ai_settings SET default_connection_id=?, default_model=?, tag_connection_id=?, email_connection_id=?, generic_parse_connection_id=?, snapshot_parse_connection_id=?, auto_match_on_import=?, auto_tags_on_import=?, auto_generic_parse_on_import=?, auto_location_on_import=?, auto_email_classification=? WHERE id=1').run(patch.default_connection_id === undefined ? old.default_connection_id : patch.default_connection_id, patch.default_model === undefined ? old.default_model : patch.default_model, patch.tag_connection_id === undefined ? old.tag_connection_id : patch.tag_connection_id, patch.email_connection_id === undefined ? old.email_connection_id : patch.email_connection_id, patch.generic_parse_connection_id === undefined ? old.generic_parse_connection_id : patch.generic_parse_connection_id, patch.snapshot_parse_connection_id === undefined ? old.snapshot_parse_connection_id : patch.snapshot_parse_connection_id, patch.auto_match_on_import === undefined ? old.auto_match_on_import : patch.auto_match_on_import ? 1 : 0, patch.auto_tags_on_import === undefined ? old.auto_tags_on_import : patch.auto_tags_on_import ? 1 : 0, patch.auto_generic_parse_on_import === undefined ? old.auto_generic_parse_on_import : patch.auto_generic_parse_on_import ? 1 : 0, patch.auto_location_on_import === undefined ? old.auto_location_on_import : patch.auto_location_on_import ? 1 : 0, patch.auto_email_classification === undefined ? old.auto_email_classification : patch.auto_email_classification ? 1 : 0);
    const setModelRoute = (key: AiFunctionKey, value: string | null | undefined) => { if (value === undefined) return; this.saveFunctionRoute(key, { target_type: value ? 'model' : null, model_id: value }); };
    setModelRoute('match', patch.default_connection_id); setModelRoute('tags', patch.tag_connection_id); setModelRoute('generic_parse', patch.generic_parse_connection_id); setModelRoute('snapshot_parse', patch.snapshot_parse_connection_id); setModelRoute('email', patch.email_connection_id);
    if (patch.tag_connection_id !== undefined && !this.functionRoute('location')?.target_type) setModelRoute('location', patch.tag_connection_id);
    const auto = (key: AiFunctionKey, value: number | undefined) => { if (value === undefined) return; const route = this.functionRoute(key)!; this.saveFunctionRoute(key, { target_type: route.target_type, provider_id: route.provider_id, model_id: route.model_id, automatic_enabled: Boolean(value) }); };
    auto('match', patch.auto_match_on_import); auto('tags', patch.auto_tags_on_import); auto('generic_parse', patch.auto_generic_parse_on_import); auto('location', patch.auto_location_on_import); auto('email', patch.auto_email_classification);
    return this.settings();
  }
  giveProfileConsent(id: string) { const connection = this.getConnection(id); if (!connection?.provider_id) return undefined; this.db.prepare('UPDATE ai_providers SET profile_consent_at=?, updated_at=? WHERE id=?').run(new Date().toISOString(), new Date().toISOString(), connection.provider_id); return this.getConnection(id); }
  startAnalysis(input: { job_id: string; provider_connection_id: string; provider_type: ProviderType; model: string; profile_hash: string; job_description_hash: string; prompt_version: string }) { const running = this.db.prepare("SELECT id FROM job_match_analyses WHERE job_id=? AND status='running'").get(input.job_id); if (running) throw new Error('Analysis is already running for this vacancy.'); const id = crypto.randomUUID(); const now = new Date().toISOString(); this.db.prepare('INSERT INTO job_match_analyses (id,job_id,provider_connection_id,provider_type,model,profile_hash,job_description_hash,prompt_version,status,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)').run(id, input.job_id, input.provider_connection_id, input.provider_type, input.model, input.profile_hash, input.job_description_hash, input.prompt_version, 'running', now); return id; }
  completeAnalysis(id: string, result: MatchResult) { const now = new Date().toISOString(); this.db.prepare("UPDATE job_match_analyses SET status='completed', classification=?, result_json=?, error_message=NULL, completed_at=? WHERE id=?").run(result.classification, JSON.stringify(result), now, id); return this.getAnalysis(id); }
  failAnalysis(id: string, message: string) { this.db.prepare("UPDATE job_match_analyses SET status='failed', error_message=?, completed_at=? WHERE id=?").run(message.slice(0, 500), new Date().toISOString(), id); }
  recoverInterruptedAnalyses() { return this.db.prepare("UPDATE job_match_analyses SET status='failed', error_message=?, completed_at=? WHERE status='running'").run('AI analysis interrupted by server restart.', new Date().toISOString()).changes; }
  getAnalysis(id: string) { return this.db.prepare('SELECT * FROM job_match_analyses WHERE id=?').get(id) as AiAnalysisRow | undefined; }
  latestAnalysis(jobId: string) { return this.db.prepare("SELECT * FROM job_match_analyses WHERE job_id=? AND status='completed' ORDER BY completed_at DESC LIMIT 1").get(jobId) as AiAnalysisRow | undefined; }
  latestAnalysesForJobs(ids: string[]) {
    const result = new Map<string, AiAnalysisRow>();
    for (const batch of this.chunks(ids)) {
      if (!batch.length) continue;
      const rows = this.db.prepare(`SELECT current.* FROM job_match_analyses AS current WHERE current.job_id IN (${batch.map(() => '?').join(',')}) AND current.status='completed' AND current.id=(SELECT candidate.id FROM job_match_analyses AS candidate WHERE candidate.job_id=current.job_id AND candidate.status='completed' ORDER BY candidate.completed_at DESC LIMIT 1)`).all(...batch) as AiAnalysisRow[];
      for (const row of rows) result.set(row.job_id, row);
    }
    return result;
  }
  analysisHistory(jobId: string) { return this.db.prepare('SELECT * FROM job_match_analyses WHERE job_id=? ORDER BY created_at DESC').all(jobId) as AiAnalysisRow[]; }
  strategyAnalysis(statsHash: string) { return this.db.prepare('SELECT * FROM ai_strategy_analyses WHERE stats_hash=?').get(statsHash) as AiStrategyAnalysisRow | undefined; }
  saveStrategyAnalysis(input: Omit<AiStrategyAnalysisRow, 'id' | 'created_at'>) { const id = crypto.randomUUID(); const createdAt = new Date().toISOString(); this.db.prepare('INSERT INTO ai_strategy_analyses (id,provider_connection_id,provider_type,model,stats_hash,prompt_version,range_from,range_to,result_json,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)').run(id, input.provider_connection_id, input.provider_type, input.model, input.stats_hash, input.prompt_version, input.range_from, input.range_to, input.result_json, createdAt); return this.db.prepare('SELECT * FROM ai_strategy_analyses WHERE id=?').get(id) as AiStrategyAnalysisRow; }
  imapSettings() { return this.db.prepare('SELECT * FROM imap_settings WHERE id=1').get() as ImapSettingsRow; }
  saveImapSettings(input: Partial<Pick<ImapSettingsRow, 'host' | 'port' | 'tls_mode' | 'username' | 'encrypted_password' | 'mailbox' | 'interview_mailbox' | 'rejection_mailbox' | 'outreach_mailbox' | 'inbox_mailbox' | 'sent_mailbox' | 'enabled' | 'sync_interval_minutes' | 'initial_sync_days' | 'rejection_handling' | 'ai_consent_at'>>) {
    const old = this.imapSettings(); const now = new Date().toISOString();
    this.db.prepare('UPDATE imap_settings SET host=?, port=?, tls_mode=?, username=?, encrypted_password=?, mailbox=?, interview_mailbox=?, rejection_mailbox=?, outreach_mailbox=?, inbox_mailbox=?, sent_mailbox=?, enabled=?, sync_interval_minutes=?, initial_sync_days=?, rejection_handling=?, ai_consent_at=?, updated_at=? WHERE id=1').run(
      input.host ?? old.host, input.port ?? old.port, input.tls_mode ?? old.tls_mode, input.username ?? old.username, input.encrypted_password ?? old.encrypted_password,
      input.mailbox ?? old.mailbox, input.interview_mailbox ?? old.interview_mailbox, input.rejection_mailbox ?? old.rejection_mailbox, input.outreach_mailbox ?? old.outreach_mailbox, input.inbox_mailbox ?? old.inbox_mailbox, input.sent_mailbox ?? old.sent_mailbox, input.enabled ?? old.enabled, input.sync_interval_minutes ?? old.sync_interval_minutes, input.initial_sync_days ?? old.initial_sync_days,
      input.rejection_handling ?? old.rejection_handling, input.ai_consent_at ?? old.ai_consent_at, now);
    return this.imapSettings();
  }
  updateImapSyncStatus(input: { status: string; error?: string | null; processed?: number; rejections?: number; reviews?: number }) {
    const now = new Date().toISOString();
    this.db.prepare('UPDATE imap_settings SET last_sync_at=?, last_sync_status=?, last_error=?, processed_count=processed_count+?, rejection_count=rejection_count+?, review_count=review_count+? WHERE id=1').run(now, input.status, input.error?.slice(0, 500) ?? null, input.processed ?? 0, input.rejections ?? 0, input.reviews ?? 0);
    return this.imapSettings();
  }
  markImapSyncRunning() { this.db.prepare("UPDATE imap_settings SET last_sync_status='running', last_error=NULL WHERE id=1").run(); return this.imapSettings(); }
  clearStaleImapSyncStatus() { this.db.prepare("UPDATE imap_settings SET last_sync_status='idle', last_error='Предыдущая синхронизация была остановлена. Запустите её вручную.' WHERE id=1 AND last_sync_status='running'").run(); return this.imapSettings(); }
  syncState(mailbox: string) { return this.db.prepare('SELECT * FROM imap_mailbox_sync_state WHERE mailbox=?').get(mailbox) as { uid_validity: string | null; last_processed_uid: number; updated_at: string } | undefined; }
  latestKnownEmailUid(uidValidity: string) { return (this.db.prepare('SELECT MAX(imap_uid) AS imap_uid FROM email_locations WHERE uid_validity=?').get(uidValidity) as { imap_uid: number | null }).imap_uid ?? (this.db.prepare('SELECT MAX(imap_uid) AS imap_uid FROM email_records WHERE uid_validity=?').get(uidValidity) as { imap_uid: number | null }).imap_uid ?? 0; }
  saveSyncState(mailbox: string, uidValidity: string, lastUid: number) { this.db.prepare(`INSERT INTO imap_mailbox_sync_state (mailbox, uid_validity, last_processed_uid, updated_at) VALUES (?,?,?,?)
    ON CONFLICT(mailbox) DO UPDATE SET uid_validity=excluded.uid_validity, last_processed_uid=excluded.last_processed_uid, updated_at=excluded.updated_at`).run(mailbox, uidValidity, lastUid, new Date().toISOString()); }
  resetSyncState(mailbox: string, uidValidity: string) { this.saveSyncState(mailbox, uidValidity, 0); }
  acquireImapSyncLease(milliseconds = 10 * 60_000) { const now = new Date(); const until = new Date(now.getTime() + milliseconds).toISOString(); return this.db.prepare("UPDATE imap_sync_lock SET locked_until=? WHERE id=1 AND (locked_until IS NULL OR locked_until < ?)").run(until, now.toISOString()).changes > 0; }
  releaseImapSyncLease() { this.db.prepare('UPDATE imap_sync_lock SET locked_until=NULL WHERE id=1').run(); }
  hasEmail(uidValidity: string, uid: number) { return Boolean(this.db.prepare('SELECT 1 FROM email_locations WHERE uid_validity=? AND imap_uid=?').get(uidValidity, uid) ?? this.db.prepare('SELECT 1 FROM email_records WHERE uid_validity=? AND imap_uid=?').get(uidValidity, uid)); }
  saveEmail(input: Omit<EmailRecordRow, 'id' | 'created_at' | 'updated_at' | 'job_title' | 'job_company' | 'reversible_effect' | 'body_source' | 'review_action' | 'body_html' | 'rfc_message_id' | 'in_reply_to' | 'references_json' | 'provider_message_id' | 'provider_thread_id' | 'subject' | 'sender_name' | 'sender_email' | 'recipients_json' | 'direction' | 'original_url'> & Partial<Pick<EmailRecordRow, 'body_source' | 'review_action' | 'body_html' | 'rfc_message_id' | 'in_reply_to' | 'references_json' | 'provider_message_id' | 'provider_thread_id' | 'subject' | 'sender_name' | 'sender_email' | 'recipients_json' | 'direction' | 'original_url'>>) {
    const now = new Date().toISOString(); const newId = crypto.randomUUID();
    const rfcMessageId = normalizeMessageId(input.rfc_message_id);
    const inReplyTo = normalizeMessageId(input.in_reply_to);
    const references = normalizeReferences(input.references_json);
    const providerMessageId = input.provider_message_id?.trim() || null;
    const providerThreadId = input.provider_thread_id?.trim() || null;
    let savedId: string = newId;
    const save = this.db.transaction(() => {
      const byLocation = this.db.prepare('SELECT email_id AS id FROM email_locations WHERE uid_validity=? AND imap_uid=?').get(input.uid_validity, input.imap_uid) as { id: string } | undefined;
      const byRfcId = rfcMessageId ? this.db.prepare('SELECT id FROM email_records WHERE rfc_message_id=?').get(rfcMessageId) as { id: string } | undefined : undefined;
      const byProviderId = providerMessageId ? this.db.prepare('SELECT id FROM email_records WHERE provider_message_id=? ORDER BY created_at LIMIT 1').get(providerMessageId) as { id: string } | undefined : undefined;
      const existing = byLocation ?? byRfcId ?? byProviderId;
      savedId = existing?.id ?? newId;
      if (existing) {
        this.db.prepare(`UPDATE email_records SET
          rfc_message_id=COALESCE(rfc_message_id,?), in_reply_to=COALESCE(in_reply_to,?),
          references_json=CASE WHEN references_json='[]' THEN ? ELSE references_json END,
          provider_message_id=COALESCE(provider_message_id,?), provider_thread_id=COALESCE(provider_thread_id,?),
          subject=COALESCE(subject,?), sender_name=COALESCE(sender_name,?), sender_email=COALESCE(sender_email,?),
          recipients_json=CASE WHEN recipients_json='[]' THEN ? ELSE recipients_json END,
          direction=CASE WHEN direction='unknown' THEN ? ELSE direction END,
          original_url=COALESCE(original_url,?), updated_at=? WHERE id=?`).run(
          rfcMessageId, inReplyTo, JSON.stringify(references), providerMessageId, providerThreadId,
          input.subject?.trim() || null, input.sender_name?.trim() || null, input.sender_email?.trim().toLowerCase() || null,
          input.recipients_json ?? '[]', input.direction ?? 'unknown', input.original_url ?? null, now, savedId);
      } else {
        this.db.prepare('INSERT INTO email_records (id,uid_validity,imap_uid,received_at,body_text,body_html,body_source,body_hash,rfc_message_id,in_reply_to,references_json,provider_message_id,provider_thread_id,subject,sender_name,sender_email,recipients_json,direction,original_url,category,classification_json,proposed_job_id,match_status,review_status,review_action,unresolved_reason,initial_import,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(savedId, input.uid_validity, input.imap_uid, input.received_at, input.body_text, input.body_html ?? null, input.body_source ?? 'plain', input.body_hash, rfcMessageId, inReplyTo, JSON.stringify(references), providerMessageId, providerThreadId, input.subject?.trim() || null, input.sender_name?.trim() || null, input.sender_email?.trim().toLowerCase() || null, input.recipients_json ?? '[]', input.direction ?? 'unknown', input.original_url ?? null, input.category, input.classification_json, input.proposed_job_id, input.match_status, input.review_status, input.review_action ?? null, input.unresolved_reason, input.initial_import, now, now);
      }
      const separator = input.uid_validity.indexOf('\u001f'); const mailbox = separator >= 0 ? input.uid_validity.slice(0, separator) : '';
      this.db.prepare(`INSERT INTO email_locations (id,email_id,mailbox,uid_validity,imap_uid,first_seen_at,last_seen_at) VALUES (?,?,?,?,?,?,?)
        ON CONFLICT(uid_validity,imap_uid) DO UPDATE SET last_seen_at=excluded.last_seen_at`).run(crypto.randomUUID(), savedId, mailbox, input.uid_validity, input.imap_uid, now, now);
      this.resolveEmailThread(savedId, now);
    });
    save();
    return this.email(savedId)!;
  }
  private resolveEmailThread(emailId: string, now = new Date().toISOString()) {
    const email = this.email(emailId); if (!email) throw new Error('Email not found.');
    const keys: Array<{ kind: 'provider_thread' | 'message_id'; value: string }> = [];
    if (email.provider_thread_id?.trim()) keys.push({ kind: 'provider_thread', value: email.provider_thread_id.trim() });
    for (const value of [normalizeMessageId(email.rfc_message_id), normalizeMessageId(email.in_reply_to), ...normalizeReferences(email.references_json)]) if (value) keys.push({ kind: 'message_id', value });
    const current = this.db.prepare('SELECT thread_id FROM email_thread_messages WHERE email_id=?').get(emailId) as { thread_id: string } | undefined;
    const threadIds = new Set<string>(current ? [current.thread_id] : []);
    for (const key of keys) {
      const found = this.db.prepare('SELECT thread_id FROM email_thread_keys WHERE kind=? AND value=?').get(key.kind, key.value) as { thread_id: string } | undefined;
      if (found) threadIds.add(found.thread_id);
    }
    let threadId = current?.thread_id ?? [...threadIds].sort()[0];
    if (!threadId) {
      threadId = crypto.randomUUID();
      this.db.prepare('INSERT INTO email_threads (id,created_at,updated_at) VALUES (?,?,?)').run(threadId, now, now);
    }
    for (const duplicateId of [...threadIds].filter(id => id !== threadId)) {
      const links = this.db.prepare('SELECT DISTINCT record_id FROM outreach_conversation_threads WHERE thread_id IN (?,?)').all(threadId, duplicateId) as Array<{ record_id: string }>;
      if (links.length > 1) throw new Error('Referenced email threads belong to different Cold Outreach conversations. Manual review is required.');
      this.db.prepare('UPDATE email_thread_messages SET thread_id=? WHERE thread_id=?').run(threadId, duplicateId);
      const duplicateKeys = this.db.prepare('SELECT kind,value,created_at FROM email_thread_keys WHERE thread_id=?').all(duplicateId) as Array<{ kind: string; value: string; created_at: string }>;
      for (const key of duplicateKeys) this.db.prepare('INSERT OR IGNORE INTO email_thread_keys (thread_id,kind,value,created_at) VALUES (?,?,?,?)').run(threadId, key.kind, key.value, key.created_at);
      const link = this.db.prepare('SELECT record_id,link_method,linked_at FROM outreach_conversation_threads WHERE thread_id=?').get(duplicateId) as { record_id: string; link_method: string; linked_at: string } | undefined;
      if (link) this.db.prepare('INSERT OR IGNORE INTO outreach_conversation_threads (record_id,thread_id,link_method,linked_at) VALUES (?,?,?,?)').run(link.record_id, threadId, link.link_method, link.linked_at);
      this.db.prepare('DELETE FROM email_threads WHERE id=?').run(duplicateId);
    }
    this.db.prepare(`INSERT INTO email_thread_messages (thread_id,email_id,link_method,linked_at) VALUES (?,?,?,?)
      ON CONFLICT(email_id) DO UPDATE SET thread_id=excluded.thread_id`).run(threadId, emailId, email.provider_thread_id ? 'provider_thread' : email.in_reply_to || normalizeReferences(email.references_json).length ? 'message_reference' : 'standalone', now);
    for (const key of keys) this.db.prepare('INSERT OR IGNORE INTO email_thread_keys (thread_id,kind,value,created_at) VALUES (?,?,?,?)').run(threadId, key.kind, key.value, now);
    this.db.prepare('UPDATE email_threads SET updated_at=? WHERE id=?').run(now, threadId);
    const conversation = this.conversationForThread(threadId);
    if (conversation) { this.clearLinkedOutreachReviews(threadId); this.touchOutreachActivity(conversation.record_id, email.received_at, now); this.recordEmailParticipants(conversation.record_id, email.id); }
    return threadId;
  }
  private clearLinkedOutreachReviews(threadId?: string) {
    // Only confirmed thread membership supersedes pending vacancy review.
    this.db.prepare(`UPDATE email_records SET review_status='ignored', review_action=NULL,
      unresolved_reason='outreach_linked', updated_at=?
      WHERE review_status='pending_review' AND id IN (
        SELECT m.email_id FROM email_thread_messages m
        JOIN outreach_conversation_threads c ON c.thread_id=m.thread_id
        ${threadId ? 'WHERE m.thread_id=?' : ''}
      )`).run(new Date().toISOString(), ...(threadId ? [threadId] : []));
  }
  private touchOutreachActivity(recordId: string, occurredAt: string, now = new Date().toISOString()) {
    this.db.prepare("UPDATE jobs SET last_activity_at=MAX(COALESCE(last_activity_at,created_at),?), updated_at=? WHERE id=? AND record_type='cold_outreach'").run(occurredAt, now, recordId);
  }
  threadForEmail(emailId: string) { return this.db.prepare('SELECT email_threads.* FROM email_threads JOIN email_thread_messages ON email_thread_messages.thread_id=email_threads.id WHERE email_thread_messages.email_id=?').get(emailId) as EmailThreadRow | undefined; }
  conversationForThread(threadId: string) { return this.db.prepare('SELECT record_id,thread_id,link_method,linked_at FROM outreach_conversation_threads WHERE thread_id=?').get(threadId) as { record_id: string; thread_id: string; link_method: string; linked_at: string } | undefined; }
  threadsForOutreach(recordId: string) { return this.db.prepare('SELECT email_threads.*,outreach_conversation_threads.link_method,outreach_conversation_threads.linked_at FROM email_threads JOIN outreach_conversation_threads ON outreach_conversation_threads.thread_id=email_threads.id WHERE outreach_conversation_threads.record_id=? ORDER BY email_threads.created_at').all(recordId) as Array<EmailThreadRow & { link_method: string; linked_at: string }>; }
  messagesForOutreach(recordId: string) { return this.db.prepare(`SELECT email_records.*,email_thread_messages.thread_id FROM email_records
    JOIN email_thread_messages ON email_thread_messages.email_id=email_records.id
    JOIN outreach_conversation_threads ON outreach_conversation_threads.thread_id=email_thread_messages.thread_id
    WHERE outreach_conversation_threads.record_id=? ORDER BY email_records.received_at,email_records.created_at`).all(recordId) as Array<EmailRecordRow & { thread_id: string }>; }
  outreachMessage(recordId: string, emailId: string) { return this.db.prepare(`SELECT email_records.* FROM email_records
    JOIN email_thread_messages ON email_thread_messages.email_id=email_records.id
    JOIN outreach_conversation_threads ON outreach_conversation_threads.thread_id=email_thread_messages.thread_id
    WHERE outreach_conversation_threads.record_id=? AND email_records.id=?`).get(recordId, emailId) as EmailRecordRow | undefined; }
  outreachRecordIdsForEmail(emailId: string) { return this.db.prepare(`SELECT outreach_conversation_threads.record_id FROM outreach_conversation_threads
    JOIN email_thread_messages ON email_thread_messages.thread_id=outreach_conversation_threads.thread_id
    WHERE email_thread_messages.email_id=?`).all(emailId) as Array<{ record_id: string }>; }
  outreachConversation(recordId: string, before?: string, limit = 50) {
    const safeLimit = Math.max(1, Math.min(Math.floor(limit) || 50, 100));
    const cursor = before ? this.db.prepare(`SELECT email_records.received_at,email_records.created_at,email_records.id FROM email_records
      JOIN email_thread_messages ON email_thread_messages.email_id=email_records.id
      JOIN outreach_conversation_threads ON outreach_conversation_threads.thread_id=email_thread_messages.thread_id
      WHERE outreach_conversation_threads.record_id=? AND email_records.id=?`).get(recordId, before) as { received_at: string; created_at: string; id: string } | undefined : undefined;
    const boundary = cursor ? 'AND (email_records.received_at < ? OR (email_records.received_at = ? AND email_records.created_at < ?) OR (email_records.received_at = ? AND email_records.created_at = ? AND email_records.id < ?))' : '';
    const values = cursor ? [recordId, cursor.received_at, cursor.received_at, cursor.created_at, cursor.received_at, cursor.created_at, cursor.id, safeLimit + 1] : [recordId, safeLimit + 1];
    const descending = this.db.prepare(`SELECT email_records.id,email_records.received_at,email_records.body_text,email_records.subject,email_records.sender_name,email_records.sender_email,email_records.direction,email_records.original_url,email_thread_messages.thread_id,
      (SELECT result_json FROM outreach_email_analyses WHERE content_hash=email_records.body_hash AND status='completed' ORDER BY completed_at DESC LIMIT 1) AS analysis_result_json,
      (SELECT model FROM outreach_email_analyses WHERE content_hash=email_records.body_hash AND status='completed' ORDER BY completed_at DESC LIMIT 1) AS ai_model,
      (SELECT completed_at FROM outreach_email_analyses WHERE content_hash=email_records.body_hash AND status='completed' ORDER BY completed_at DESC LIMIT 1) AS ai_completed_at
      FROM email_records
      JOIN email_thread_messages ON email_thread_messages.email_id=email_records.id
      JOIN outreach_conversation_threads ON outreach_conversation_threads.thread_id=email_thread_messages.thread_id
      WHERE outreach_conversation_threads.record_id=? ${boundary}
      ORDER BY email_records.received_at DESC,email_records.created_at DESC,email_records.id DESC LIMIT ?`).all(...values) as Array<Omit<OutreachConversationMessage, 'ai_summary'> & { analysis_result_json: string | null }>;
    const hasMore = descending.length > safeLimit;
    const page = hasMore ? descending.slice(0, safeLimit) : descending;
    const nextBefore = page.at(-1)?.id ?? null;
    const messages = page.reverse().map(({ analysis_result_json, ...message }) => {
      let ai_summary: string | null = null;
      try { const parsed = analysis_result_json ? JSON.parse(analysis_result_json) as { summary?: unknown } : null; if (typeof parsed?.summary === 'string') ai_summary = parsed.summary; } catch { /* invalid historic analysis stays hidden */ }
      return { ...message, ai_summary };
    });
    return { messages, has_more: hasMore, next_before: nextBefore };
  }
  outreachEmailAnalysis(contentHash: string, providerType: ProviderType, model: string, promptVersion: string) { return this.db.prepare('SELECT * FROM outreach_email_analyses WHERE content_hash=? AND provider_type=? AND model=? AND prompt_version=?').get(contentHash, providerType, model, promptVersion) as OutreachEmailAnalysisRow | undefined; }
  startOutreachEmailAnalysis(input: { email_id: string; content_hash: string; provider_connection_id: string; provider_type: ProviderType; model: string; prompt_version: string }) {
    const existing = this.outreachEmailAnalysis(input.content_hash, input.provider_type, input.model, input.prompt_version);
    if (existing?.status === 'completed' || existing?.status === 'running') return { analysis: existing, started: false };
    const now = new Date().toISOString();
    if (existing) this.db.prepare("UPDATE outreach_email_analyses SET email_id=?,provider_connection_id=?,status='running',result_json=NULL,error_message=NULL,created_at=?,completed_at=NULL WHERE id=?").run(input.email_id, input.provider_connection_id, now, existing.id);
    else this.db.prepare("INSERT INTO outreach_email_analyses (id,email_id,content_hash,provider_connection_id,provider_type,model,prompt_version,status,created_at) VALUES (?,?,?,?,?,?,?,?,?)").run(crypto.randomUUID(), input.email_id, input.content_hash, input.provider_connection_id, input.provider_type, input.model, input.prompt_version, 'running', now);
    return { analysis: this.outreachEmailAnalysis(input.content_hash, input.provider_type, input.model, input.prompt_version)!, started: true };
  }
  completeOutreachEmailAnalysis(id: string, result: { summary: string; contact_name?: string | null; contact_email?: string | null; company?: string | null }) { this.db.prepare("UPDATE outreach_email_analyses SET result_json=?,status='completed',error_message=NULL,completed_at=? WHERE id=?").run(JSON.stringify(result), new Date().toISOString(), id); return this.db.prepare('SELECT * FROM outreach_email_analyses WHERE id=?').get(id) as OutreachEmailAnalysisRow; }
  failOutreachEmailAnalysis(id: string, error: unknown) { this.db.prepare("UPDATE outreach_email_analyses SET status='failed',error_message=?,completed_at=? WHERE id=?").run((error instanceof Error ? error.message : String(error)).slice(0, 500), new Date().toISOString(), id); }
  outreachParticipants(recordId: string) { return this.db.prepare('SELECT record_id,email,name,first_seen_at,last_seen_at FROM outreach_participants WHERE record_id=? ORDER BY first_seen_at,email').all(recordId) as OutreachParticipantRow[]; }
  private upsertOutreachParticipant(recordId: string, rawEmail: string, rawName: string | null, seenAt: string) {
    const email = rawEmail.trim().toLowerCase(); if (!email || !email.includes('@')) return;
    const name = rawName?.trim() || null;
    this.db.prepare(`INSERT INTO outreach_participants (record_id,email,name,first_seen_at,last_seen_at) VALUES (?,?,?,?,?)
      ON CONFLICT(record_id,email) DO UPDATE SET name=COALESCE(outreach_participants.name,excluded.name), last_seen_at=MAX(outreach_participants.last_seen_at,excluded.last_seen_at)`).run(recordId, email, name, seenAt, seenAt);
  }
  private recordEmailParticipants(recordId: string, emailId: string) {
    const email = this.email(emailId); if (!email) return;
    if (email.sender_email) this.upsertOutreachParticipant(recordId, email.sender_email, email.sender_name, email.received_at);
    try {
      const recipients = JSON.parse(email.recipients_json);
      if (Array.isArray(recipients)) for (const recipient of recipients) if (typeof recipient?.address === 'string') this.upsertOutreachParticipant(recordId, recipient.address, typeof recipient.name === 'string' ? recipient.name : null, email.received_at);
    } catch { /* malformed optional metadata cannot add an identity */ }
  }
  linkThreadToOutreach(recordId: string, threadId: string, linkMethod: 'manual' | 'explicit' = 'manual') {
    const record = this.get(recordId); if (!record || record.record_type !== 'cold_outreach') throw new Error('Cold Outreach record not found.');
    if (!this.db.prepare('SELECT 1 FROM email_threads WHERE id=?').get(threadId)) throw new Error('Email thread not found.');
    const existing = this.conversationForThread(threadId);
    if (existing && existing.record_id !== recordId) throw new Error('Email thread is already linked to another Cold Outreach conversation.');
    const now = new Date().toISOString();
    this.db.prepare(`INSERT INTO outreach_conversation_threads (record_id,thread_id,link_method,linked_at) VALUES (?,?,?,?)
      ON CONFLICT(thread_id) DO UPDATE SET link_method=excluded.link_method`).run(recordId, threadId, linkMethod, now);
    this.clearLinkedOutreachReviews(threadId);
    const activity = this.db.prepare('SELECT MAX(email_records.received_at) AS received_at FROM email_records JOIN email_thread_messages ON email_thread_messages.email_id=email_records.id WHERE email_thread_messages.thread_id=?').get(threadId) as { received_at: string | null };
    if (activity.received_at) this.touchOutreachActivity(recordId, activity.received_at, now);
    const threadEmails = this.db.prepare('SELECT email_id FROM email_thread_messages WHERE thread_id=?').all(threadId) as Array<{ email_id: string }>;
    for (const email of threadEmails) this.recordEmailParticipants(recordId, email.email_id);
    return this.conversationForThread(threadId)!;
  }
  linkEmailToOutreach(recordId: string, emailId: string, linkMethod: 'manual' | 'explicit' = 'manual') {
    const threadId = this.threadForEmail(emailId)?.id ?? this.resolveEmailThread(emailId);
    return this.linkThreadToOutreach(recordId, threadId, linkMethod);
  }
  confirmOutreachEmailLink(recordId: string, emailId: string) {
    const threadId = this.threadForEmail(emailId)?.id ?? this.resolveEmailThread(emailId);
    const threadEmailIds = this.db.prepare('SELECT email_id FROM email_thread_messages WHERE thread_id=?').all(threadId) as Array<{ email_id: string }>;
    for (const item of threadEmailIds) if (this.email(item.email_id)?.review_status === 'applied') this.revertEmailEffect(item.email_id);
    const conversation = this.linkEmailToOutreach(recordId, emailId, 'manual');
    const now = new Date().toISOString();
    this.db.prepare(`UPDATE email_records SET review_status='ignored', review_action=NULL, unresolved_reason='outreach_linked', updated_at=?
      WHERE id IN (SELECT email_id FROM email_thread_messages WHERE thread_id=?)`).run(now, threadId);
    return { conversation, email: this.email(emailId) };
  }
  unlinkEmailFromOutreach(emailId: string) {
    const threadId = this.threadForEmail(emailId)?.id; if (!threadId) throw new Error('Email thread not found.');
    const link = this.conversationForThread(threadId); if (!link) throw new Error('Email is not linked to Cold Outreach.');
    const now = new Date().toISOString();
    const transaction = this.db.transaction(() => {
      this.db.prepare('DELETE FROM outreach_conversation_threads WHERE thread_id=?').run(threadId);
      this.db.prepare(`UPDATE email_records SET review_status='pending_review', unresolved_reason='outreach_unlinked', updated_at=?
        WHERE review_status='ignored' AND unresolved_reason='outreach_linked' AND id IN (SELECT email_id FROM email_thread_messages WHERE thread_id=?)`).run(now, threadId);
    }); transaction(); return { record_id: link.record_id, thread_id: threadId, email: this.email(emailId) };
  }
  createOutreachRecordsFromMailbox(mailbox: string, accountEmail: string) {
    const emails = this.db.prepare(`SELECT DISTINCT email_records.id FROM email_records
      JOIN email_locations ON email_locations.email_id=email_records.id
      WHERE email_locations.mailbox=? AND NOT EXISTS (
        SELECT 1 FROM email_thread_messages JOIN outreach_conversation_threads ON outreach_conversation_threads.thread_id=email_thread_messages.thread_id
        WHERE email_thread_messages.email_id=email_records.id
      ) ORDER BY email_records.received_at`).all(mailbox) as Array<{ id: string }>;
    const created: Array<{ record: JobRow; emailId: string }> = [];
    for (const { id } of emails) {
      const linked = this.createOrLinkOutreachForEmail(id, accountEmail); if (linked?.created) created.push({ record: linked.record, emailId: id });
    }
    return created;
  }
  createOrLinkOutreachForEmail(emailId: string, accountEmail: string) {
    const email = this.email(emailId); if (!email || this.outreachRecordIdsForEmail(emailId).length) return undefined;
    const account = accountEmail.trim().toLowerCase(); const contacts: Array<{ address: string; name: string | null }> = [];
    if (email.sender_email && email.sender_email.trim().toLowerCase() !== account) contacts.push({ address: email.sender_email.trim().toLowerCase(), name: email.sender_name });
    try { const recipients = JSON.parse(email.recipients_json); if (Array.isArray(recipients)) for (const recipient of recipients) if (typeof recipient?.address === 'string' && recipient.address.trim().toLowerCase() !== account) contacts.push({ address: recipient.address.trim().toLowerCase(), name: typeof recipient.name === 'string' ? recipient.name : null }); } catch { /* optional metadata */ }
    const contact = contacts[0];
    if (contact) {
      const existing = this.db.prepare(`SELECT id FROM jobs WHERE record_type='cold_outreach' AND (
        LOWER(TRIM(COALESCE(outreach_contact_email,'')))=? OR EXISTS (SELECT 1 FROM outreach_participants WHERE outreach_participants.record_id=jobs.id AND outreach_participants.email=?)
      ) ORDER BY created_at LIMIT 1`).get(contact.address, contact.address) as { id: string } | undefined;
      if (existing) { this.confirmOutreachEmailLink(existing.id, emailId); return { record: this.get(existing.id)!, created: false }; }
    }
    const record = this.createOutreachRecord({ contact_name: contact?.name ?? null, contact_email: contact?.address ?? null, occurred_at: email.received_at });
    this.confirmOutreachEmailLink(record.id, emailId); return { record, created: true };
  }
  applyOutreachAiDetails(recordId: string, emailId: string, details: { summary: string; contact_name: string | null; contact_email: string | null; company: string | null }) {
    const email = this.email(emailId); const now = new Date().toISOString();
    const knownAddresses = new Set<string>();
    if (email?.sender_email) knownAddresses.add(email.sender_email.trim().toLowerCase());
    try { const recipients = email ? JSON.parse(email.recipients_json) : []; if (Array.isArray(recipients)) for (const recipient of recipients) if (typeof recipient?.address === 'string') knownAddresses.add(recipient.address.trim().toLowerCase()); } catch { /* optional header metadata */ }
    const contactEmail = details.contact_email?.trim().toLowerCase() || null;
    const verifiedEmail = contactEmail && knownAddresses.has(contactEmail) ? contactEmail : null;
    const contactName = verifiedEmail ? details.contact_name?.trim() || null : null;
    this.db.prepare(`UPDATE jobs SET
      outreach_summary=CASE WHEN outreach_summary_edited=0 THEN ? ELSE outreach_summary END,
      outreach_contact_name=COALESCE(outreach_contact_name, ?),
      outreach_contact_email=COALESCE(outreach_contact_email, ?),
      company=COALESCE(company, ?), updated_at=?
      WHERE id=? AND record_type='cold_outreach'`).run(details.summary, contactName, verifiedEmail, details.company?.trim() || null, now, recordId);
    if (verifiedEmail) this.upsertOutreachParticipant(recordId, verifiedEmail, contactName, email?.received_at ?? now);
    return this.get(recordId);
  }
  applyOutreachCardAiDetails(recordId: string, details: { company: string | null; contacts: Array<{ name: string | null; email: string }> }) {
    const now = new Date().toISOString(); const known = new Set(this.outreachParticipants(recordId).map(participant => participant.email.trim().toLowerCase()));
    const verified = details.contacts.map(contact => ({ email: contact.email.trim().toLowerCase(), name: contact.name?.trim() || null })).filter(contact => known.has(contact.email));
    const primary = verified[0];
    this.db.prepare(`UPDATE jobs SET company=COALESCE(company, ?), outreach_contact_name=COALESCE(outreach_contact_name, ?), outreach_contact_email=COALESCE(outreach_contact_email, ?), updated_at=? WHERE id=? AND record_type='cold_outreach'`).run(details.company?.trim() || null, primary?.name ?? null, primary?.email ?? null, now, recordId);
    for (const contact of verified) this.upsertOutreachParticipant(recordId, contact.email, contact.name, now);
    return this.get(recordId);
  }
  mergeOutreachRecords(canonicalId: string, sourceId: string, fields: { company?: 'canonical' | 'source'; contact_name?: 'canonical' | 'source'; contact_email?: 'canonical' | 'source'; summary?: 'canonical' | 'source' } = {}) {
    if (canonicalId === sourceId) throw new Error('Choose two different Cold Outreach records.');
    const transaction = this.db.transaction(() => {
      const canonical = this.get(canonicalId); const source = this.get(sourceId);
      if (!canonical || canonical.record_type !== 'cold_outreach' || !source || source.record_type !== 'cold_outreach') throw new Error('Cold Outreach record not found.');
      if (source.status === 'archived') throw new Error('The source record is already archived or merged.');
      const threads = this.db.prepare('SELECT thread_id FROM outreach_conversation_threads WHERE record_id=?').all(sourceId) as Array<{ thread_id: string }>;
      const now = new Date().toISOString(); const choose = <T>(key: keyof typeof fields, current: T, incoming: T) => fields[key] === 'source' ? incoming : current;
      this.db.prepare('UPDATE outreach_conversation_threads SET record_id=? WHERE record_id=?').run(canonicalId, sourceId);
      this.db.prepare(`INSERT INTO outreach_participants (record_id,email,name,first_seen_at,last_seen_at)
        SELECT ?,email,name,first_seen_at,last_seen_at FROM outreach_participants WHERE record_id=?
        ON CONFLICT(record_id,email) DO UPDATE SET name=COALESCE(outreach_participants.name,excluded.name), first_seen_at=MIN(outreach_participants.first_seen_at,excluded.first_seen_at), last_seen_at=MAX(outreach_participants.last_seen_at,excluded.last_seen_at)`).run(canonicalId, sourceId);
      const sourceTags = this.tagsForJob(sourceId).map(tag => tag.id); const canonicalTags = this.tagsForJob(canonicalId).map(tag => tag.id); this.setTags(canonicalId, [...canonicalTags, ...sourceTags]);
      this.db.prepare('UPDATE jobs SET company=?,outreach_contact_name=?,outreach_contact_email=?,outreach_summary=?,outreach_summary_edited=?,updated_at=? WHERE id=?').run(
        choose('company', canonical.company, source.company), choose('contact_name', canonical.outreach_contact_name, source.outreach_contact_name), choose('contact_email', canonical.outreach_contact_email, source.outreach_contact_email), choose('summary', canonical.outreach_summary, source.outreach_summary), fields.summary === 'source' ? source.outreach_summary_edited : canonical.outreach_summary_edited, now, canonicalId);
      this.db.prepare("UPDATE jobs SET status='archived',archive_reason='manual',archive_seen_at=?,updated_at=? WHERE id=?").run(now, now, sourceId);
      const operationId = crypto.randomUUID(); this.db.prepare('INSERT INTO outreach_merge_operations (id,canonical_record_id,source_record_id,moved_thread_ids_json,source_status,source_archive_reason,source_archive_seen_at,created_at) VALUES (?,?,?,?,?,?,?,?)').run(operationId, canonicalId, sourceId, JSON.stringify(threads.map(thread => thread.thread_id)), source.status, source.archive_reason, source.archive_seen_at, now);
      return { operation_id: operationId, canonical: this.get(canonicalId)!, source: this.get(sourceId)!, moved_threads: threads.length };
    });
    return transaction();
  }
  latestOutreachMerge(recordId: string) { return this.db.prepare('SELECT * FROM outreach_merge_operations WHERE canonical_record_id=? AND undone_at IS NULL ORDER BY created_at DESC LIMIT 1').get(recordId) as { id: string; source_record_id: string; moved_thread_ids_json: string; created_at: string } | undefined; }
  undoOutreachMerge(canonicalId: string, operationId: string) {
    const transaction = this.db.transaction(() => {
      const operation = this.db.prepare('SELECT * FROM outreach_merge_operations WHERE id=? AND canonical_record_id=? AND undone_at IS NULL').get(operationId, canonicalId) as { id: string; source_record_id: string; moved_thread_ids_json: string; source_status: JobStatus; source_archive_reason: JobRow['archive_reason']; source_archive_seen_at: string | null } | undefined;
      if (!operation) throw new Error('Merge recovery is not available.');
      const threadIds = JSON.parse(operation.moved_thread_ids_json) as string[]; const now = new Date().toISOString();
      if (threadIds.length) this.db.prepare(`UPDATE outreach_conversation_threads SET record_id=? WHERE record_id=? AND thread_id IN (${threadIds.map(() => '?').join(',')})`).run(operation.source_record_id, canonicalId, ...threadIds);
      this.db.prepare('UPDATE jobs SET status=?,archive_reason=?,archive_seen_at=?,updated_at=? WHERE id=?').run(operation.source_status, operation.source_archive_reason, operation.source_archive_seen_at, now, operation.source_record_id);
      this.db.prepare('UPDATE outreach_merge_operations SET undone_at=? WHERE id=?').run(now, operation.id);
      return { canonical: this.get(canonicalId)!, source: this.get(operation.source_record_id)! };
    });
    return transaction();
  }
  outreachCandidatesForEmail(emailId: string): OutreachEmailCandidate[] {
    const email = this.email(emailId); if (!email) return [];
    const thread = this.threadForEmail(emailId); const linked = thread ? this.conversationForThread(thread.id) : undefined;
    if (linked) return [{ record_id: linked.record_id, match_status: 'exact', reasons: ['linked_thread'] }];
    const addresses = new Set<string>();
    if (email.sender_email) addresses.add(email.sender_email.trim().toLowerCase());
    try {
      const recipients = JSON.parse(email.recipients_json);
      if (Array.isArray(recipients)) for (const recipient of recipients) if (typeof recipient?.address === 'string') addresses.add(recipient.address.trim().toLowerCase());
    } catch { /* malformed optional metadata cannot create a match */ }
    if (!addresses.size) return [];
    const placeholders = [...addresses].map(() => '?').join(',');
    const rows = this.db.prepare(`SELECT id AS record_id FROM jobs WHERE record_type='cold_outreach' AND (
      LOWER(TRIM(COALESCE(outreach_contact_email,''))) IN (${placeholders}) OR EXISTS (
        SELECT 1 FROM outreach_participants WHERE outreach_participants.record_id=jobs.id AND outreach_participants.email IN (${placeholders})
      )) ORDER BY created_at`).all(...addresses, ...addresses) as Array<{ record_id: string }>;
    return rows.map(row => ({ record_id: row.record_id, match_status: 'probable', reasons: ['contact_email'] }));
  }
  emailMailboxes(emailId: string) { return (this.db.prepare('SELECT mailbox FROM email_locations WHERE email_id=? ORDER BY mailbox COLLATE NOCASE').all(emailId) as Array<{ mailbox: string }>).map(row => row.mailbox); }
  email(id: string) { return this.db.prepare("SELECT email_records.*, jobs.title AS job_title, jobs.company AS job_company, CASE WHEN email_records.review_status='applied' THEN 1 ELSE 0 END AS reversible_effect FROM email_records LEFT JOIN jobs ON jobs.id=email_records.proposed_job_id WHERE email_records.id=?").get(id) as EmailRecordRow | undefined; }
  classifyEmail(id: string, input: Pick<EmailRecordRow, 'category' | 'classification_json' | 'proposed_job_id' | 'match_status' | 'unresolved_reason' | 'review_status'>) {
    if (this.outreachRecordIdsForEmail(id).length) return this.email(id);
    this.db.prepare('UPDATE email_records SET category=?, classification_json=?, proposed_job_id=?, match_status=?, unresolved_reason=?, review_status=?, updated_at=? WHERE id=?').run(input.category, input.classification_json, input.proposed_job_id, input.match_status, input.unresolved_reason, input.review_status, new Date().toISOString(), id);
    return this.email(id);
  }
  reviewEmails() { return this.db.prepare("SELECT email_records.*, jobs.title AS job_title, jobs.company AS job_company, CASE WHEN email_records.review_status='applied' THEN 1 ELSE 0 END AS reversible_effect FROM email_records LEFT JOIN jobs ON jobs.id=email_records.proposed_job_id WHERE email_records.review_status IN ('pending_review', 'applied') ORDER BY CASE email_records.review_status WHEN 'pending_review' THEN 0 ELSE 1 END, email_records.received_at DESC").all() as EmailRecordRow[]; }
  outreachOptions() { return this.db.prepare("SELECT id, company, outreach_contact_name, outreach_contact_email, status FROM jobs WHERE record_type='cold_outreach' AND status<>'archived' ORDER BY company COLLATE NOCASE, created_at DESC").all() as Array<Pick<JobRow, 'id' | 'company' | 'outreach_contact_name' | 'outreach_contact_email' | 'status'>>; }
  emailLog(limit = 50, offset = 0, scope?: 'outreach') {
    const safeLimit = Math.max(1, Math.min(Math.floor(limit) || 50, 100)); const safeOffset = Math.max(0, Math.floor(offset) || 0);
    const outreachMailbox = this.imapSettings().outreach_mailbox;
    const where = scope === 'outreach' ? 'WHERE EXISTS (SELECT 1 FROM email_locations WHERE email_locations.email_id=email_records.id AND email_locations.mailbox=?)' : '';
    const params = scope === 'outreach' ? [outreachMailbox] : [];
    const items = this.db.prepare(`SELECT email_records.id, email_records.uid_validity, email_records.imap_uid, email_records.received_at, email_records.subject, email_records.direction, email_records.category, email_records.proposed_job_id, email_records.match_status, email_records.review_status, email_records.unresolved_reason, email_records.initial_import, email_records.created_at, email_records.updated_at, jobs.title AS job_title, jobs.company AS job_company FROM email_records LEFT JOIN jobs ON jobs.id=email_records.proposed_job_id ${where} ORDER BY email_records.received_at DESC, email_records.id DESC LIMIT ? OFFSET ?`).all(...params, safeLimit, safeOffset) as EmailLogRow[];
    const total = (this.db.prepare(`SELECT COUNT(*) AS count FROM email_records ${where}`).get(...params) as { count: number }).count;
    const counts = this.db.prepare("SELECT SUM(CASE WHEN proposed_job_id IS NULL OR match_status IS NULL OR match_status='no_match' THEN 1 ELSE 0 END) AS unlinked, SUM(CASE WHEN proposed_job_id IS NOT NULL AND match_status='probable' THEN 1 ELSE 0 END) AS uncertain, SUM(CASE WHEN proposed_job_id IS NOT NULL AND match_status='exact' THEN 1 ELSE 0 END) AS exact, SUM(CASE WHEN ?<>'' AND EXISTS (SELECT 1 FROM email_locations WHERE email_locations.email_id=email_records.id AND email_locations.mailbox=?) THEN 1 ELSE 0 END) AS outreach FROM email_records").get(outreachMailbox, outreachMailbox) as { unlinked: number | null; uncertain: number | null; exact: number | null; outreach: number | null };
    return { items: items.map(item => ({ ...item, ...this.db.prepare(`SELECT email_thread_messages.thread_id, outreach_conversation_threads.record_id AS outreach_record_id, jobs.company AS outreach_company FROM email_thread_messages LEFT JOIN outreach_conversation_threads ON outreach_conversation_threads.thread_id=email_thread_messages.thread_id LEFT JOIN jobs ON jobs.id=outreach_conversation_threads.record_id WHERE email_thread_messages.email_id=?`).get(item.id) as { thread_id?: string; outreach_record_id?: string; outreach_company?: string }, mailboxes: this.emailMailboxes(item.id), is_outreach_mailbox: Boolean(outreachMailbox && this.emailMailboxes(item.id).includes(outreachMailbox)) })), total, counts: { unlinked: counts.unlinked ?? 0, uncertain: counts.uncertain ?? 0, exact: counts.exact ?? 0, outreach: counts.outreach ?? 0 }, limit: safeLimit, offset: safeOffset };
  }
  exactEmailDuplicates() {
    const rows = this.db.prepare("SELECT email_records.id, email_records.uid_validity, email_records.imap_uid, email_records.received_at, email_records.subject, email_records.direction, email_records.category, email_records.proposed_job_id, email_records.match_status, email_records.review_status, email_records.unresolved_reason, email_records.initial_import, email_records.created_at, email_records.updated_at, email_records.body_hash, jobs.title AS job_title, jobs.company AS job_company FROM email_records LEFT JOIN jobs ON jobs.id=email_records.proposed_job_id WHERE email_records.body_hash IN (SELECT body_hash FROM email_records GROUP BY body_hash HAVING COUNT(*) > 1) ORDER BY email_records.body_hash, email_records.received_at ASC").all() as Array<EmailLogRow & { body_hash: string }>;
    const groups = new Map<string, EmailLogRow[]>();
    rows.forEach(({ body_hash, ...email }) => groups.set(body_hash, [...(groups.get(body_hash) ?? []), email]));
    const outreachMailbox = this.imapSettings().outreach_mailbox;
    const withMailboxes = (email: EmailLogRow) => ({ ...email, mailboxes: this.emailMailboxes(email.id), is_outreach_mailbox: Boolean(outreachMailbox && this.emailMailboxes(email.id).includes(outreachMailbox)) });
    return { groups: [...groups.values()].map(group => group.map(withMailboxes)), copies: rows.length, groupsCount: groups.size };
  }
  emailLogForJob(jobId: string) {
    const item = this.db.prepare("SELECT email_records.id, email_records.uid_validity, email_records.imap_uid, email_records.received_at, email_records.subject, email_records.direction, email_records.category, email_records.proposed_job_id, email_records.match_status, email_records.review_status, email_records.unresolved_reason, email_records.initial_import, email_records.created_at, email_records.updated_at, jobs.title AS job_title, jobs.company AS job_company FROM email_records LEFT JOIN jobs ON jobs.id=email_records.proposed_job_id WHERE email_records.proposed_job_id=? AND email_records.match_status IN ('exact', 'probable') ORDER BY CASE email_records.match_status WHEN 'exact' THEN 0 ELSE 1 END, email_records.received_at DESC LIMIT 1").get(jobId) as EmailLogRow | undefined;
    const outreachMailbox = this.imapSettings().outreach_mailbox; return item ? { ...item, mailboxes: this.emailMailboxes(item.id), is_outreach_mailbox: Boolean(outreachMailbox && this.emailMailboxes(item.id).includes(outreachMailbox)) } : undefined;
  }
  pendingEmailReviewCount() { return (this.db.prepare("SELECT COUNT(*) AS count FROM email_records WHERE review_status='pending_review'").get() as { count: number }).count; }
  archiveNotificationCount() { return (this.db.prepare("SELECT COUNT(*) AS count FROM jobs WHERE status='archived' AND archive_reason IN ('email_exact','email_review') AND archive_seen_at IS NULL").get() as { count: number }).count; }
  markArchiveNotificationsSeen() { this.db.prepare("UPDATE jobs SET archive_seen_at=? WHERE status='archived' AND archive_reason IN ('email_exact','email_review') AND archive_seen_at IS NULL").run(new Date().toISOString()); }
  moveArchiveEmailReview(jobId: string, archiveReason: 'email_exact' | 'email_review') {
    const job = this.get(jobId);
    if (!job || job.status !== 'archived' || !['email_exact', 'email_review'].includes(job.archive_reason ?? '')) return undefined;
    const email = this.db.prepare("SELECT email_records.* FROM email_records JOIN email_effects ON email_effects.email_id=email_records.id WHERE email_effects.job_id=? AND (email_records.category='rejection' OR email_records.review_action='rejection') ORDER BY email_effects.applied_at DESC LIMIT 1").get(jobId) as EmailRecordRow | undefined;
    if (!email) throw new Error('No rejection email is linked to this archived vacancy.');
    const now = new Date().toISOString();
    const transaction = this.db.transaction(() => {
      this.db.prepare('UPDATE jobs SET archive_reason=?, archive_seen_at=? WHERE id=?').run(archiveReason, now, jobId);
      if (archiveReason === 'email_exact') {
        this.db.prepare("UPDATE email_records SET review_status='applied', unresolved_reason=NULL, updated_at=? WHERE id=?").run(now, email.id);
        this.insertEvent(jobId, 'email_status_changed', now, 'Email rejection confirmed from archive');
      } else {
        this.db.prepare("UPDATE email_records SET review_status='pending_review', unresolved_reason='manual_review', updated_at=? WHERE id=?").run(now, email.id);
        this.insertEvent(jobId, 'email_status_changed', now, 'Email rejection returned to review from archive');
      }
    });
    transaction(); return this.get(jobId);
  }
  private applyEmailEffect(email: EmailRecordRow, jobId: string, automatic: boolean, action: 'none' | 'rejection' = email.category === 'rejection' ? 'rejection' : 'none') {
    const job = this.get(jobId); if (!job) return undefined;
    const now = new Date().toISOString(); const rejection = action === 'rejection';
    const transaction = this.db.transaction(() => {
      this.db.prepare('UPDATE email_records SET proposed_job_id=?, review_status=?, review_action=?, unresolved_reason=NULL, updated_at=? WHERE id=?').run(jobId, 'applied', action, now, email.id);
      this.insertEvent(jobId, rejection ? 'rejection_received' : 'email_detected', email.received_at, rejection ? 'Email review action: rejection' : 'Email review action: none');
      if (rejection && !(job.status === 'result' && job.result_outcome === 'offer')) {
        const archiveReason = automatic && email.match_status === 'exact' ? 'email_exact' : 'email_review';
        this.db.prepare('UPDATE jobs SET status=?, result_outcome=?, interview_stage=NULL, archive_reason=?, archive_seen_at=?, updated_at=?, last_activity_at=MAX(COALESCE(last_activity_at, created_at), ?) WHERE id=?').run('archived', 'rejected', archiveReason, automatic ? null : now, now, now, jobId);
        this.insertEvent(jobId, 'email_status_changed', now, `${automatic ? 'Automatic' : 'Confirmed'} email update: ${job.status} → archive (rejected)`);
        this.db.prepare('INSERT INTO email_effects (id,email_id,job_id,previous_status,previous_result_outcome,previous_interview_stage,next_status,next_result_outcome,next_interview_stage,automatic,applied_at,reverted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,NULL) ON CONFLICT(email_id,job_id) DO UPDATE SET previous_status=excluded.previous_status, previous_result_outcome=excluded.previous_result_outcome, previous_interview_stage=excluded.previous_interview_stage, next_status=excluded.next_status, next_result_outcome=excluded.next_result_outcome, next_interview_stage=excluded.next_interview_stage, automatic=excluded.automatic, applied_at=excluded.applied_at, reverted_at=NULL').run(crypto.randomUUID(), email.id, jobId, job.status, job.result_outcome, job.interview_stage, 'archived', 'rejected', null, automatic ? 1 : 0, now);
      }
    }); transaction(); return this.email(email.id);
  }
  confirmEmail(id: string, jobId?: string, action?: 'none' | 'rejection') { const email = this.email(id); if (!email) return undefined; return this.applyEmailEffect(email, jobId ?? email.proposed_job_id ?? '', false, action ?? (email.category === 'rejection' ? 'rejection' : 'none')); }
  confirmInterview(id: string, jobId: string) {
    const email = this.email(id); const job = this.get(jobId); if (!email || !job) return undefined;
    const now = new Date().toISOString(); const transaction = this.db.transaction(() => {
      this.db.prepare('UPDATE email_records SET proposed_job_id=?, review_status=?, review_action=?, unresolved_reason=NULL, updated_at=? WHERE id=?').run(jobId, 'applied', 'interview', now, id);
      this.insertEvent(jobId, 'email_detected', email.received_at, 'Email review action: interview');
      if (job.status !== 'interview') {
        this.db.prepare('UPDATE jobs SET status=?, interview_stage=?, result_outcome=NULL, archive_reason=NULL, archive_seen_at=NULL, updated_at=?, last_activity_at=MAX(COALESCE(last_activity_at, created_at), ?) WHERE id=?').run('interview', 'interview', now, now, jobId);
        this.insertEvent(jobId, 'interview', now, 'Interview confirmed from email');
        this.db.prepare('INSERT INTO email_effects (id,email_id,job_id,previous_status,previous_result_outcome,previous_interview_stage,next_status,next_result_outcome,next_interview_stage,automatic,applied_at,reverted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,NULL) ON CONFLICT(email_id,job_id) DO UPDATE SET previous_status=excluded.previous_status, previous_result_outcome=excluded.previous_result_outcome, previous_interview_stage=excluded.previous_interview_stage, next_status=excluded.next_status, next_result_outcome=excluded.next_result_outcome, next_interview_stage=excluded.next_interview_stage, automatic=excluded.automatic, applied_at=excluded.applied_at, reverted_at=NULL').run(crypto.randomUUID(), id, jobId, job.status, job.result_outcome, job.interview_stage, 'interview', null, 'interview', 0, now);
      }
    }); transaction(); return this.email(id);
  }
  confirmInterviewInvitation(id: string, jobId: string, appointment: Pick<InterviewAppointmentRow, 'stage' | 'starts_at' | 'time_zone' | 'format' | 'meeting_url' | 'note'>) {
    const email = this.email(id); const job = this.get(jobId); if (!email || !job) return undefined;
    const now = new Date().toISOString(); const transaction = this.db.transaction(() => {
      this.db.prepare('UPDATE email_records SET proposed_job_id=?, review_status=?, review_action=?, unresolved_reason=NULL, updated_at=? WHERE id=?').run(jobId, 'applied', 'interview', now, id);
      this.insertEvent(jobId, 'email_detected', email.received_at, 'Email review action: interview');
      if (job.status !== 'interview') {
        this.db.prepare('UPDATE jobs SET status=?, interview_stage=?, result_outcome=NULL, archive_reason=NULL, archive_seen_at=NULL, updated_at=?, last_activity_at=MAX(COALESCE(last_activity_at, created_at), ?) WHERE id=?').run('interview', appointment.stage, now, now, jobId);
        this.insertEvent(jobId, appointment.stage, now, 'Interview invitation confirmed from email');
        this.db.prepare('INSERT INTO email_effects (id,email_id,job_id,previous_status,previous_result_outcome,previous_interview_stage,next_status,next_result_outcome,next_interview_stage,automatic,applied_at,reverted_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,NULL) ON CONFLICT(email_id,job_id) DO UPDATE SET previous_status=excluded.previous_status, previous_result_outcome=excluded.previous_result_outcome, previous_interview_stage=excluded.previous_interview_stage, next_status=excluded.next_status, next_result_outcome=excluded.next_result_outcome, next_interview_stage=excluded.next_interview_stage, automatic=excluded.automatic, applied_at=excluded.applied_at, reverted_at=NULL').run(crypto.randomUUID(), id, jobId, job.status, job.result_outcome, job.interview_stage, 'interview', null, appointment.stage, 0, now);
      }
      const existing = this.db.prepare('SELECT id FROM interview_appointments WHERE source_email_id=?').get(id) as { id: string } | undefined;
      if (!existing) this.createAppointment(jobId, { ...appointment, source_email_id: id, status: 'proposed' });
    }); transaction(); return this.email(id);
  }
  autoApplyRejection(id: string) { const email = this.email(id); if (!email || this.outreachRecordIdsForEmail(id).length || email.initial_import || !['exact', 'probable'].includes(email.match_status ?? '') || email.category !== 'rejection' || !email.proposed_job_id) return undefined; return this.applyEmailEffect(email, email.proposed_job_id, true, 'rejection'); }
  ignoreEmail(id: string) { const email = this.email(id); if (!email) return undefined; this.db.prepare("UPDATE email_records SET review_status='ignored', updated_at=? WHERE id=?").run(new Date().toISOString(), id); return this.email(id); }
  revertEmailEffect(id: string) {
    const email = this.email(id); if (!email || email.review_status !== 'applied') return undefined;
    const effect = this.db.prepare('SELECT * FROM email_effects WHERE email_id=? AND reverted_at IS NULL ORDER BY applied_at DESC LIMIT 1').get(id) as { email_id: string; job_id: string; previous_status: JobStatus; previous_result_outcome: JobRow['result_outcome']; previous_interview_stage: InterviewStage | null; next_status: JobStatus; next_result_outcome: JobRow['result_outcome']; next_interview_stage: InterviewStage | null; automatic: number; applied_at: string } | undefined;
    const appointment = this.db.prepare('SELECT * FROM interview_appointments WHERE source_email_id=?').get(id) as InterviewAppointmentRow | undefined;
    const jobId = effect?.job_id ?? appointment?.job_id ?? email.proposed_job_id; const job = jobId ? this.get(jobId) : undefined;
    const canRestore = Boolean(effect && job && job.status === effect.next_status && job.result_outcome === effect.next_result_outcome && job.interview_stage === effect.next_interview_stage);
    const now = new Date().toISOString(); const transaction = this.db.transaction(() => {
      this.db.prepare('DELETE FROM interview_appointments WHERE source_email_id=?').run(id);
      if (jobId) {
        const action = email.review_action ?? (email.category === 'rejection' ? 'rejection' : 'none'); const classificationEvent = action === 'rejection' ? 'rejection_received' : 'email_detected'; const classificationNote = action === 'rejection' ? 'Email review action: rejection' : action === 'interview' ? 'Email review action: interview' : 'Email review action: none';
        this.db.prepare('DELETE FROM job_events WHERE id=(SELECT id FROM job_events WHERE job_id=? AND type=? AND occurred_at=? AND note=? ORDER BY created_at DESC LIMIT 1)').run(jobId, classificationEvent, email.received_at, classificationNote);
        if (effect?.next_status === 'interview' && effect.next_interview_stage) { this.db.prepare("DELETE FROM job_events WHERE id=(SELECT id FROM job_events WHERE job_id=? AND type=? AND occurred_at=? AND note='Interview invitation confirmed from email' ORDER BY created_at DESC LIMIT 1)").run(jobId, effect.next_interview_stage, effect.applied_at); this.db.prepare("DELETE FROM job_events WHERE id=(SELECT id FROM job_events WHERE job_id=? AND type=? AND occurred_at=? AND note='Interview confirmed from email' ORDER BY created_at DESC LIMIT 1)").run(jobId, effect.next_interview_stage, effect.applied_at); }
        if (effect?.next_status === 'archived') this.db.prepare('DELETE FROM job_events WHERE id=(SELECT id FROM job_events WHERE job_id=? AND type=? AND occurred_at=? ORDER BY created_at DESC LIMIT 1)').run(jobId, 'email_status_changed', effect.applied_at);
      }
      if (effect && job && canRestore) {
        const activity = this.db.prepare(`SELECT MAX(occurred_at) AS occurred_at FROM job_events WHERE job_id=? AND type IN (${hiringStageEventSql})`).get(job.id) as { occurred_at: string | null };
        const lastActivityAt = [job.created_at, job.captured_at, activity.occurred_at].filter((value): value is string => Boolean(value)).sort().at(-1)!;
        this.db.prepare('UPDATE jobs SET status=?, result_outcome=?, interview_stage=?, archive_reason=NULL, archive_seen_at=NULL, updated_at=?, last_activity_at=? WHERE id=?').run(effect.previous_status, effect.previous_result_outcome, effect.previous_interview_stage ?? (effect.previous_status === 'interview' ? 'interview' : null), now, lastActivityAt, job.id);
      }
      this.db.prepare('UPDATE email_effects SET reverted_at=? WHERE email_id=? AND reverted_at IS NULL').run(now, id);
      this.db.prepare("UPDATE email_records SET review_status='pending_review', review_action=NULL, unresolved_reason='reverted_action', updated_at=? WHERE id=?").run(now, id);
      if (jobId && this.get(jobId)) this.insertEvent(jobId, 'email_status_changed', now, canRestore ? 'Email match reverted; vacancy restored and email returned to review' : 'Email match reverted and returned to review');
    }); transaction(); return this.email(id);
  }
  backupSettings() { return this.db.prepare('SELECT * FROM backup_settings WHERE id=1').get() as BackupSettingsRow; }
  jobOpsSettings() { return this.db.prepare('SELECT * FROM jobops_settings WHERE id=1').get() as JobOpsSettingsRow; }
  saveJobOpsSettings(input: Partial<Pick<JobOpsSettingsRow, 'enabled' | 'base_url' | 'username' | 'encrypted_password' | 'auto_sync'>>) { const old = this.jobOpsSettings(); this.db.prepare('UPDATE jobops_settings SET enabled=?,base_url=?,username=?,encrypted_password=?,auto_sync=?,updated_at=? WHERE id=1').run(input.enabled ?? old.enabled, input.base_url ?? old.base_url, input.username ?? old.username, input.encrypted_password ?? old.encrypted_password, input.auto_sync ?? old.auto_sync, new Date().toISOString()); return this.jobOpsSettings(); }
  updateJobOpsSyncStatus(input: { status: string; error?: string | null; synced?: number; skipped?: number }) { this.db.prepare('UPDATE jobops_settings SET last_sync_at=?,last_sync_status=?,last_error=?,synced_count=?,skipped_count=? WHERE id=1').run(new Date().toISOString(), input.status, input.error?.slice(0, 500) ?? null, input.synced ?? 0, input.skipped ?? 0); return this.jobOpsSettings(); }
  jobOpsSync(jobId: string) { return this.db.prepare('SELECT * FROM jobops_sync WHERE job_id=?').get(jobId) as JobOpsSyncRow | undefined; }
  saveJobOpsSync(jobId: string, input: Partial<Omit<JobOpsSyncRow, 'job_id'>>) { const old = this.jobOpsSync(jobId); const now = new Date().toISOString(); this.db.prepare(`INSERT INTO jobops_sync (job_id,jobops_job_id,status,excluded,last_error,synced_at,updated_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(job_id) DO UPDATE SET jobops_job_id=excluded.jobops_job_id,status=excluded.status,excluded=excluded.excluded,last_error=excluded.last_error,synced_at=excluded.synced_at,updated_at=excluded.updated_at`).run(jobId, input.jobops_job_id ?? old?.jobops_job_id ?? null, input.status ?? old?.status ?? 'pending', input.excluded ?? old?.excluded ?? 0, input.last_error ?? old?.last_error ?? null, input.synced_at ?? old?.synced_at ?? null, now); return this.jobOpsSync(jobId)!; }
  jobOpsCandidates() { return this.db.prepare(`SELECT jobs.* FROM jobs LEFT JOIN jobops_sync ON jobops_sync.job_id=jobs.id WHERE jobs.record_type='application' AND jobs.status IN ('sent','interview','result') AND TRIM(jobs.source_url)<>'' AND COALESCE(jobops_sync.excluded,0)=0 AND COALESCE(jobops_sync.status,'pending')<>'synced' ORDER BY jobs.created_at`).all() as JobRow[]; }
  displaySettings() { return this.db.prepare('SELECT inactive_after_days, updated_at FROM display_settings WHERE id=1').get() as DisplaySettingsRow; }
  saveDisplaySettings(input: Pick<DisplaySettingsRow, 'inactive_after_days'>) { this.db.prepare('UPDATE display_settings SET inactive_after_days=?, updated_at=? WHERE id=1').run(input.inactive_after_days, new Date().toISOString()); return this.displaySettings(); }
  parserSourceSettings() { return this.db.prepare('SELECT source, mode, updated_at FROM parser_source_settings ORDER BY source').all() as ParserSourceSettingsRow[]; }
  parserSourceSetting(source: string) { return this.db.prepare('SELECT source, mode, updated_at FROM parser_source_settings WHERE source=?').get(source) as ParserSourceSettingsRow | undefined; }
  updateParserSourceSetting(source: string, mode: ParserSourceMode) { if (!(ParserSourcePresets as readonly string[]).includes(source)) return undefined; this.db.prepare('UPDATE parser_source_settings SET mode=?, updated_at=? WHERE source=?').run(mode, new Date().toISOString(), source); return this.parserSourceSetting(source); }
  saveBackupSettings(input: Partial<Pick<BackupSettingsRow, 'webhook_url' | 'encrypted_webhook_secret' | 'automatic_enabled' | 'interval_hours'>>) { const old = this.backupSettings(); const now = new Date().toISOString(); this.db.prepare('UPDATE backup_settings SET webhook_url=?, encrypted_webhook_secret=?, automatic_enabled=?, interval_hours=?, updated_at=? WHERE id=1').run(input.webhook_url ?? old.webhook_url, input.encrypted_webhook_secret ?? old.encrypted_webhook_secret, input.automatic_enabled ?? old.automatic_enabled, input.interval_hours ?? old.interval_hours, now); return this.backupSettings(); }
  updateBackupSyncStatus(input: { status: string; error?: string | null }) { const now = new Date().toISOString(); this.db.prepare('UPDATE backup_settings SET last_sync_at=?, last_sync_status=?, last_error=? WHERE id=1').run(now, input.status, input.error?.slice(0, 500) ?? null); return this.backupSettings(); }
  portableBackup() {
    const select = (table: string) => this.db.prepare(`SELECT * FROM ${table}`).all() as Record<string, unknown>[];
    return { schema_version: 1, exported_at: new Date().toISOString(), data: { jobs: select('jobs'), snapshots: select('snapshots'), job_events: select('job_events'), interview_appointments: select('interview_appointments'), tags: select('tags'), job_tags: select('job_tags'), job_match_analyses: select('job_match_analyses'), ai_strategy_analyses: select('ai_strategy_analyses'), email_records: select('email_records'), email_locations: select('email_locations'), email_threads: select('email_threads'), email_thread_keys: select('email_thread_keys'), email_thread_messages: select('email_thread_messages'), outreach_conversation_threads: select('outreach_conversation_threads'), outreach_merge_operations: select('outreach_merge_operations'), outreach_application_links: select('outreach_application_links'), outreach_participants: select('outreach_participants'), outreach_email_analyses: select('outreach_email_analyses'), email_effects: select('email_effects'), ai_providers: this.db.prepare('SELECT id, provider_type, display_name, base_url, requests_per_minute, tokens_per_minute, 0 AS enabled, NULL AS profile_consent_at, created_at, updated_at FROM ai_providers').all(), ai_provider_connections: select('ai_provider_connections'), ai_function_routes: select('ai_function_routes'), ai_settings: select('ai_settings'), imap_settings: this.db.prepare('SELECT id, host, port, tls_mode, username, mailbox, interview_mailbox, rejection_mailbox, outreach_mailbox, inbox_mailbox, sent_mailbox, enabled, sync_interval_minutes, initial_sync_days, rejection_handling, ai_consent_at, last_sync_at, last_sync_status, last_error, processed_count, rejection_count, review_count, updated_at FROM imap_settings').all(), imap_mailbox_sync_state: select('imap_mailbox_sync_state') } };
  }
  sheetSyncPayload() {
    const jobs = this.db.prepare(`SELECT jobs.id, jobs.title, jobs.company, jobs.location, jobs.source, jobs.source_url, jobs.status, jobs.interview_stage, jobs.application_id, jobs.result_outcome, jobs.archive_reason, jobs.captured_at, jobs.created_at, jobs.updated_at, (SELECT MAX(occurred_at) FROM job_events WHERE job_id=jobs.id AND type IN (${hiringStageEventSql})) AS last_event_at, GROUP_CONCAT(tags.name, ', ') AS tags FROM jobs LEFT JOIN job_tags ON job_tags.job_id=jobs.id LEFT JOIN tags ON tags.id=job_tags.tag_id GROUP BY jobs.id ORDER BY jobs.created_at DESC`).all();
    const events = this.db.prepare('SELECT id, job_id, type, occurred_at, note, created_at FROM job_events ORDER BY occurred_at DESC').all();
    const tags = this.db.prepare('SELECT id, name, color, created_at, updated_at FROM tags ORDER BY name COLLATE NOCASE').all();
    const emails = this.db.prepare('SELECT id, received_at, category, proposed_job_id, match_status, review_status, unresolved_reason, initial_import, created_at, updated_at FROM email_records ORDER BY received_at DESC').all();
    return { schema_version: 1, exported_at: new Date().toISOString(), sheets: { Jobs: jobs, Events: events, Tags: tags, Emails: emails } };
  }
  csvJobs() { return this.db.prepare("SELECT jobs.id, jobs.title, jobs.company, jobs.location, jobs.source, jobs.source_url, jobs.status, jobs.interview_stage, jobs.result_outcome, jobs.archive_reason, jobs.created_at, jobs.updated_at, GROUP_CONCAT(tags.name, ', ') AS tags FROM jobs LEFT JOIN job_tags ON job_tags.job_id=jobs.id LEFT JOIN tags ON tags.id=job_tags.tag_id GROUP BY jobs.id ORDER BY jobs.created_at DESC").all() as Array<Record<string, string | null>>; }
  restorePortableBackup(data: { jobs: Record<string, unknown>[]; snapshots: Record<string, unknown>[]; job_events: Record<string, unknown>[]; interview_appointments?: Record<string, unknown>[]; tags: Record<string, unknown>[]; job_tags: Record<string, unknown>[]; job_match_analyses: Record<string, unknown>[]; ai_strategy_analyses?: Record<string, unknown>[]; email_records: Record<string, unknown>[]; email_locations?: Record<string, unknown>[]; email_threads?: Record<string, unknown>[]; email_thread_keys?: Record<string, unknown>[]; email_thread_messages?: Record<string, unknown>[]; outreach_conversation_threads?: Record<string, unknown>[]; outreach_merge_operations?: Record<string, unknown>[]; outreach_application_links?: Record<string, unknown>[]; outreach_participants?: Record<string, unknown>[]; outreach_email_analyses?: Record<string, unknown>[]; email_effects: Record<string, unknown>[]; ai_providers?: Record<string, unknown>[]; ai_provider_connections?: Record<string, unknown>[]; ai_function_routes?: Record<string, unknown>[]; imap_mailbox_sync_state?: Record<string, unknown>[] }) {
    const tableColumns = (table: string) => new Set((this.db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>).map(column => column.name));
    const insertRows = (table: string, rows: Record<string, unknown>[], mode: 'insert' | 'ignore' | 'replace' = 'insert') => { const allowed = tableColumns(table); for (const row of rows) { const columns = Object.keys(row).filter(column => allowed.has(column)); if (!columns.length) continue; const values = columns.map(column => row[column]); const conflict = mode === 'ignore' ? 'OR IGNORE ' : mode === 'replace' ? 'OR REPLACE ' : ''; this.db.prepare(`INSERT ${conflict}INTO ${table} (${columns.join(',')}) VALUES (${columns.map(() => '?').join(',')})`).run(...values); } };
    const transaction = this.db.transaction(() => {
      this.db.exec('DELETE FROM email_effects; DELETE FROM outreach_email_analyses; DELETE FROM outreach_participants; DELETE FROM outreach_application_links; DELETE FROM outreach_merge_operations; DELETE FROM outreach_conversation_threads; DELETE FROM email_thread_messages; DELETE FROM email_thread_keys; DELETE FROM email_threads; DELETE FROM email_locations; DELETE FROM email_records; DELETE FROM interview_appointments; DELETE FROM job_match_analyses; DELETE FROM ai_strategy_analyses; DELETE FROM snapshots; DELETE FROM job_events; DELETE FROM job_tags; DELETE FROM jobs; DELETE FROM tags;');
      const providerRows = (data.ai_providers ?? []).map(row => ({ ...row, encrypted_api_key: '', enabled: 0, profile_consent_at: null }));
      insertRows('ai_providers', providerRows, 'ignore');
      const models = (data.ai_provider_connections ?? []).map(row => {
        if (row.provider_id || data.ai_providers?.length) return { ...row, encrypted_api_key: '', enabled: 0, profile_consent_at: null };
        const providerId = crypto.randomUUID();
        insertRows('ai_providers', [{ id: providerId, provider_type: row.provider_type, display_name: row.display_name, base_url: row.base_url, encrypted_api_key: '', requests_per_minute: row.requests_per_minute ?? 10, tokens_per_minute: row.tokens_per_minute ?? 60_000, enabled: 0, profile_consent_at: null, created_at: row.created_at, updated_at: row.updated_at }], 'ignore');
        return { ...row, provider_id: providerId, sort_order: 0, encrypted_api_key: '', enabled: 0, profile_consent_at: null };
      });
      insertRows('ai_provider_connections', models, 'ignore');
      insertRows('ai_function_routes', data.ai_function_routes ?? [], 'replace');
      insertRows('tags', data.tags); insertRows('jobs', data.jobs); insertRows('job_tags', data.job_tags); insertRows('snapshots', data.snapshots); insertRows('job_events', data.job_events); insertRows('outreach_application_links', data.outreach_application_links ?? []); insertRows('job_match_analyses', data.job_match_analyses); insertRows('ai_strategy_analyses', data.ai_strategy_analyses ?? []); insertRows('email_records', data.email_records); insertRows('email_locations', data.email_locations ?? []); this.db.exec(`INSERT OR IGNORE INTO email_locations (id,email_id,mailbox,uid_validity,imap_uid,first_seen_at,last_seen_at) SELECT lower(hex(randomblob(16))), id, CASE WHEN instr(uid_validity, char(31)) > 0 THEN substr(uid_validity, 1, instr(uid_validity, char(31)) - 1) ELSE '' END, uid_validity, imap_uid, created_at, updated_at FROM email_records`); insertRows('imap_mailbox_sync_state', data.imap_mailbox_sync_state ?? [], 'replace'); insertRows('email_threads', data.email_threads ?? []); insertRows('email_thread_keys', data.email_thread_keys ?? []); insertRows('email_thread_messages', data.email_thread_messages ?? []); insertRows('outreach_conversation_threads', data.outreach_conversation_threads ?? []); insertRows('outreach_merge_operations', data.outreach_merge_operations ?? []); insertRows('outreach_participants', data.outreach_participants ?? []); insertRows('outreach_email_analyses', data.outreach_email_analyses ?? []); this.db.exec(`INSERT OR IGNORE INTO outreach_participants (record_id,email,name,first_seen_at,last_seen_at) SELECT id, LOWER(TRIM(outreach_contact_email)), outreach_contact_name, created_at, updated_at FROM jobs WHERE record_type='cold_outreach' AND TRIM(COALESCE(outreach_contact_email,''))<>''`); const linkedEmails = this.db.prepare(`SELECT outreach_conversation_threads.record_id,email_records.id AS email_id FROM outreach_conversation_threads JOIN email_thread_messages ON email_thread_messages.thread_id=outreach_conversation_threads.thread_id JOIN email_records ON email_records.id=email_thread_messages.email_id`).all() as Array<{ record_id: string; email_id: string }>; for (const item of linkedEmails) this.recordEmailParticipants(item.record_id, item.email_id); insertRows('interview_appointments', data.interview_appointments ?? []); insertRows('email_effects', data.email_effects);
      this.clearLinkedOutreachReviews();
    });
    transaction(); return { jobs: data.jobs.length, snapshots: data.snapshots.length, events: data.job_events.length, interviews: data.interview_appointments?.length ?? 0, tags: data.tags.length, emails: data.email_records.length };
  }
}
