import { z } from 'zod';

export const JobOpsSettingsSchema = z.object({
  enabled: z.boolean(), base_url: z.string().trim().url().max(2048), username: z.string().trim().max(500), password: z.string().max(2_000).optional(), auto_sync: z.boolean().optional().default(false)
}).refine(value => ['http:', 'https:'].includes(new URL(value.base_url).protocol), 'JobOps URL must use HTTP or HTTPS.');
export const JobOpsSyncRequestSchema = z.object({ job_ids: z.array(z.string().uuid()).max(500).optional() });
