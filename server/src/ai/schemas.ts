import { z } from 'zod';

export const ProviderTypeSchema = z.enum(['openai', 'gemini', 'mistral', 'ollama', 'openrouter', 'openai_compatible']);
export type ProviderType = z.infer<typeof ProviderTypeSchema>;
export const ProviderCreateSchema = z.object({ provider_type: ProviderTypeSchema, display_name: z.string().trim().min(1).max(100), base_url: z.string().trim().max(500).optional(), api_key: z.string().max(1000).optional().default(''), requests_per_minute: z.number().int().min(1).max(600).optional().default(10), tokens_per_minute: z.number().int().min(1_000).max(2_000_000).optional().default(60_000), enabled: z.boolean().optional().default(true) });
export const ProviderPatchSchema = ProviderCreateSchema.partial().refine(value => Object.keys(value).length > 0, 'At least one field is required');
export const ConnectionCreateSchema = z.object({ provider_type: ProviderTypeSchema, display_name: z.string().trim().min(1).max(100), base_url: z.string().trim().max(500).optional(), api_key: z.string().max(1000).optional().default(''), model: z.string().trim().min(1).max(200), temperature: z.number().min(0).max(2).optional().default(0.1), max_output_tokens: z.number().int().min(128).max(16_384).optional().default(1200), timeout_ms: z.number().int().min(5_000).max(180_000).optional().default(60_000), requests_per_minute: z.number().int().min(1).max(600).optional().default(10), tokens_per_minute: z.number().int().min(1_000).max(2_000_000).optional().default(60_000), enabled: z.boolean().optional().default(true) });
export const ConnectionPatchSchema = ConnectionCreateSchema.partial().refine(value => Object.keys(value).length > 0, 'At least one field is required');
export const ModelCreateSchema = z.object({ model: z.string().trim().min(1).max(200), temperature: z.number().min(0).max(2).optional().default(0.1), max_output_tokens: z.number().int().min(128).max(16_384).optional().default(1200), timeout_ms: z.number().int().min(5_000).max(180_000).optional().default(60_000), enabled: z.boolean().optional().default(true) });
export const ModelPatchSchema = ModelCreateSchema.partial().extend({ sort_order: z.number().int().min(0).max(10_000).optional() }).refine(value => Object.keys(value).length > 0, 'At least one field is required');
export const AiFunctionKeySchema = z.enum(['match', 'tags', 'location', 'generic_parse', 'snapshot_parse', 'email', 'outreach_email', 'cover_letter', 'strategy']);
export const AiFunctionRoutePatchSchema = z.object({ target_type: z.enum(['provider', 'model']).nullable(), provider_id: z.string().uuid().nullable().optional(), model_id: z.string().uuid().nullable().optional(), automatic_enabled: z.boolean().optional() });
export const AiSettingsPatchSchema = z.object({ default_connection_id: z.string().uuid().nullable().optional(), default_model: z.string().trim().max(200).nullable().optional(), tag_connection_id: z.string().uuid().nullable().optional(), email_connection_id: z.string().uuid().nullable().optional(), generic_parse_connection_id: z.string().uuid().nullable().optional(), snapshot_parse_connection_id: z.string().uuid().nullable().optional(), auto_match_on_import: z.boolean().optional(), auto_tags_on_import: z.boolean().optional(), auto_generic_parse_on_import: z.boolean().optional(), auto_location_on_import: z.boolean().optional(), auto_email_classification: z.boolean().optional() }).refine(value => Object.keys(value).length > 0, 'At least one field is required');
export const DisplaySettingsSchema = z.object({ inactive_after_days: z.number().int().min(1).max(365) });
export const ParserSourceModeSchema = z.enum(['preset', 'ai_manual', 'ai_auto']);
export const ParserSourceSettingsPatchSchema = z.object({ mode: ParserSourceModeSchema });
export const MatchRequestSchema = z.object({ connection_id: z.string().uuid().optional(), model: z.string().trim().max(200).optional(), consent: z.boolean().optional().default(false) });
export const CoverLetterRequestSchema = z.object({ connection_id: z.string().uuid().optional(), model: z.string().trim().max(200).optional(), consent: z.boolean().optional().default(false) });
export const CoverLetterResultSchema = z.object({ letter: z.string().trim().min(40).max(8_000) });
export type CoverLetterResult = z.infer<typeof CoverLetterResultSchema>;
export const TagSuggestionsRequestSchema = z.object({ connection_id: z.string().uuid().optional(), model: z.string().trim().max(200).optional() });
export const GenericParseRequestSchema = z.object({ connection_id: z.string().uuid().optional(), model: z.string().trim().max(200).optional() });
export const LocationNormalizeRequestSchema = z.object({ model: z.string().trim().max(200).optional() });
export const StrategyRequestSchema = z.object({ connection_id: z.string().uuid() });
const AiTagNameSchema = z.string().trim().max(60).transform(value => value.replace(/_+/g, ' ').replace(/\s+/g, ' ').trim()).pipe(z.string().min(1).max(60));
// Models occasionally return an existing tag name instead of its UUID. The
// caller resolves names against the supplied registry and ignores unknowns.
export const TagSuggestionsResultSchema = z.object({ tag_ids: z.array(z.string().trim().min(1).max(100)).max(20).default([]), new_tags: z.array(AiTagNameSchema).max(20).default([]) });
const GenericParseTextSchema = z.string().trim().max(500).nullable().optional().catch(null).transform(value => value || null);
export const GenericParseResultSchema = z.object({
  title: GenericParseTextSchema,
  company: GenericParseTextSchema,
  location: GenericParseTextSchema,
  workplace_type: GenericParseTextSchema,
  employment_type: GenericParseTextSchema,
});
export type GenericParseResult = z.infer<typeof GenericParseResultSchema>;
export const LocationNormalizationResultSchema = z.object({
  country_code: z.string().trim().regex(/^[A-Za-z]{2}$/).nullable().optional().catch(null).transform(value => value ? value.toUpperCase() : null),
  country: GenericParseTextSchema,
  region: GenericParseTextSchema,
  city: GenericParseTextSchema,
  language_code: z.string().trim().regex(/^[A-Za-z]{2}$/).nullable().optional().catch(null).transform(value => value ? value.toLowerCase() : null),
});
export type LocationNormalizationResult = z.infer<typeof LocationNormalizationResultSchema>;

export type MatchClassification = 'strong' | 'potential' | 'weak' | 'insufficient_data';
const MatchClassificationSchema = z.enum(['strong', 'potential', 'weak', 'insufficient_data']);
const MatchTextSchema = z.string().trim().max(2_000).catch('');
const MatchListSchema = z.array(z.string().trim().min(1).max(600)).max(8).catch([]);

/**
 * This is intentionally a compact opinion, not an evidence-audit protocol.
 * The classification remains constrained because the UI uses it for the
 * visible match state; narrative fields may be omitted by a weaker model.
 */
export const MatchMatrixSchema = z.object({
  classification: MatchClassificationSchema,
  score: z.number().int().min(0).max(100).nullable().optional(),
  vacancy_summary: MatchTextSchema,
  fit_summary: MatchTextSchema,
  fit_reasons: MatchListSchema,
  concerns: MatchListSchema,
  recommendations: MatchListSchema,
}).transform(result => {
  if (result.classification === 'insufficient_data') return { ...result, score: null };
  if (result.score == null) return result;
  const classification: z.infer<typeof MatchClassificationSchema> =
    result.score >= 70 ? 'strong' : result.score >= 40 ? 'potential' : 'weak';
  return { ...result, classification };
});
export type MatchMatrix = z.infer<typeof MatchMatrixSchema>;
export type MatchResult = MatchMatrix;

const StrategyTextSchema = z.string().trim().min(1).max(500);
export const StrategyAdviceSchema = z.object({
  headline: StrategyTextSchema,
  actions: z.array(StrategyTextSchema).min(1).max(3),
  caveat: StrategyTextSchema,
});
export type StrategyAdvice = z.infer<typeof StrategyAdviceSchema>;

export const OutreachEmailAnalysisSchema = z.object({
  summary: z.string().trim().min(1).max(360),
  contact_name: z.string().trim().min(1).max(240).nullable().optional().default(null),
  contact_email: z.string().trim().email().max(320).nullable().optional().default(null),
  company: z.string().trim().min(1).max(240).nullable().optional().default(null),
});
export type OutreachEmailAnalysis = z.infer<typeof OutreachEmailAnalysisSchema>;

export const OutreachCardAnalysisSchema = z.object({
  company: z.string().trim().min(1).max(240).nullable().optional().default(null),
  contacts: z.array(z.object({ name: z.string().trim().min(1).max(240).nullable().optional().default(null), email: z.string().trim().email().max(320) })).max(20).default([]),
  tag_ids: z.array(z.string().trim().min(1).max(100)).max(5).default([]),
  new_tags: z.array(AiTagNameSchema).max(5).default([]),
});
export type OutreachCardAnalysis = z.infer<typeof OutreachCardAnalysisSchema>;
