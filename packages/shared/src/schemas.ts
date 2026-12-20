import { z } from "zod";
import { NCR_STATUSES, ROLES, WEATHER } from "./model";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Expected YYYY-MM-DD");

export const reportDraftSchema = z.object({
  projectId: z.string().min(1),
  date: isoDate,
  weather: z.enum(WEATHER),
  temperatureC: z.number().min(-10).max(60).optional(),
  manpower: z.array(z.object({ trade: z.string().trim().min(1).max(60), count: z.number().int().min(0).max(5000) })).max(40),
  equipment: z.array(z.string().trim().min(1).max(80)).max(40),
  worksDone: z.string().trim().min(3).max(4000),
  issues: z.string().trim().max(4000),
  photoIds: z.array(z.string()).max(60),
});
export type ReportDraftInput = z.infer<typeof reportDraftSchema>;

export const reportActionSchema = z.object({
  reportId: z.string().min(1),
  action: z.enum(["submit", "approve", "return", "publish", "reopen"]),
  note: z.string().trim().max(1000).optional(),
});

export const createNcrSchema = z.object({
  projectId: z.string().min(1),
  title: z.string().trim().min(3).max(140),
  description: z.string().trim().min(3).max(4000),
  severity: z.enum(["minor", "major", "critical"]),
  location: z.string().trim().min(1).max(140),
  responsibleParty: z.string().trim().min(1).max(140),
  dueDate: isoDate,
  photoIds: z.array(z.string()).max(30).default([]),
});
export type CreateNcrInput = z.infer<typeof createNcrSchema>;

export const ncrActionSchema = z.object({
  ncrId: z.string().min(1),
  action: z.enum(["send_to_contractor", "contractor_done", "verify_close", "reject_fix", "reopen"]),
  note: z.string().trim().max(1000).optional(),
});

export const createInspectionSchema = z.object({
  projectId: z.string().min(1),
  activity: z.string().trim().min(2).max(140),
  area: z.string().trim().min(1).max(140),
  requestedBy: z.string().trim().min(1).max(140),
  scheduledFor: z.string().min(10),
});
export type CreateInspectionInput = z.infer<typeof createInspectionSchema>;

export const recordInspectionSchema = z.object({
  inspectionId: z.string().min(1),
  result: z.enum(["approved", "approved_with_comments", "rejected"]),
  comments: z.string().trim().max(2000).optional(),
});

export const inviteUserSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  displayName: z.string().trim().min(2).max(80),
  role: z.enum(ROLES),
  lang: z.enum(["ar", "en"]).default("ar"),
});
export type InviteUserInput = z.infer<typeof inviteUserSchema>;

export const ncrStatusSchema = z.enum(NCR_STATUSES);

export const submitChecklistSchema = z.object({
  projectId: z.string().min(1),
  templateId: z.string().min(1),
  area: z.string().trim().min(1).max(140),
  inspectionId: z.string().min(1).optional(),
  answers: z.record(z.string(), z.enum(["pass", "fail", "na"])),
  note: z.string().trim().max(2000).default(""),
  photoIds: z.array(z.string()).max(30).default([]),
});
export type SubmitChecklistInput = z.infer<typeof submitChecklistSchema>;
