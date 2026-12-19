/** Data model shared by the field app, the web portal and the Cloud Functions. */

export const ROLES = ["admin", "pm", "engineer", "client"] as const;
export type Role = (typeof ROLES)[number];

/** Custom claims set on every Firebase Auth user by the inviteUser function. */
export interface Claims {
  orgId: string;
  role: Role;
}

export interface Org {
  id: string;
  name: string;
  nameAr: string;
}

export interface UserProfile {
  uid: string;
  orgId: string;
  email: string;
  displayName: string;
  role: Role;
  lang: "ar" | "en";
  active: boolean;
}

export type ProjectPhase = "design" | "construction" | "handover" | "closed";

export interface Project {
  id: string;
  orgId: string;
  code: string;
  name: string;
  nameAr: string;
  clientName: string;
  city: string;
  location?: { lat: number; lng: number };
  phase: ProjectPhase;
  /** Physical progress, 0-100. Updated by the project manager. */
  progress: number;
  startDate: string; // ISO date
  endDate: string; // ISO date
  /** uids of everyone who may see the project (engineers, PMs, client users). */
  memberIds: string[];
  /** uids of client users only, so rules can hide drafts from them. */
  clientIds: string[];
  createdAt: number;
}

export const WEATHER = ["sunny", "cloudy", "windy", "dusty", "rainy", "hot"] as const;
export type Weather = (typeof WEATHER)[number];

export interface ManpowerLine {
  trade: string;
  count: number;
}

export interface DailyReport {
  id: string;
  orgId: string;
  projectId: string;
  /** ISO date of the site day the report covers. */
  date: string;
  authorId: string;
  authorName: string;
  weather: Weather;
  temperatureC?: number;
  manpower: ManpowerLine[];
  equipment: string[];
  worksDone: string;
  issues: string;
  photoIds: string[];
  /** Copied from the project when the draft is created; lets clients query their reports. */
  clientIds: string[];
  status: ReportStatus;
  reviewNote?: string;
  /** Version number, bumped every time the report is published. */
  version: number;
  /** SHA-256 of the published content, so a published report can be checked later. */
  contentHash?: string;
  createdAt: number;
  updatedAt: number;
  publishedAt?: number;
}

export interface Photo {
  id: string;
  orgId: string;
  projectId: string;
  reportId?: string;
  ncrId?: string;
  storagePath: string;
  caption: string;
  takenAt: number;
  takenBy: string;
  location?: { lat: number; lng: number };
  /** Copied from the project so client access can be checked without extra reads. */
  clientIds: string[];
  /** Set by the server when the photo's report is published or it is attached to an NCR. */
  clientVisible: boolean;
}

/** Path of a photo file in Cloud Storage. */
export function photoPath(orgId: string, projectId: string, photoId: string): string {
  return `orgs/${orgId}/projects/${projectId}/photos/${photoId}`;
}

export type InspectionResult = "approved" | "approved_with_comments" | "rejected";

export interface Inspection {
  id: string;
  orgId: string;
  projectId: string;
  /** Running number per project, e.g. IR-012. */
  ref: string;
  activity: string;
  area: string;
  requestedBy: string; // usually the contractor
  scheduledFor: string; // ISO datetime
  status: InspectionStatus;
  result?: InspectionResult;
  comments?: string;
  inspectedBy?: string;
  inspectedAt?: number;
  clientIds: string[];
  createdAt: number;
}

export type NcrSeverity = "minor" | "major" | "critical";

export interface Ncr {
  id: string;
  orgId: string;
  projectId: string;
  ref: string;
  title: string;
  description: string;
  severity: NcrSeverity;
  location: string;
  raisedBy: string;
  raisedByName: string;
  responsibleParty: string;
  dueDate: string; // ISO date
  status: NcrStatus;
  photoIds: string[];
  history: { at: number; by: string; from: NcrStatus | null; to: NcrStatus; note?: string }[];
  clientIds: string[];
  createdAt: number;
  closedAt?: number;
}

export interface AuditEntry {
  orgId: string;
  at: number;
  by: string;
  action: string;
  target: string;
  details?: Record<string, unknown>;
}

// ---- statuses ----

export const REPORT_STATUSES = ["draft", "submitted", "approved", "published", "returned"] as const;
export type ReportStatus = (typeof REPORT_STATUSES)[number];

export const INSPECTION_STATUSES = ["requested", "scheduled", "inspected", "reinspection"] as const;
export type InspectionStatus = (typeof INSPECTION_STATUSES)[number];

export const NCR_STATUSES = ["open", "awaiting_action", "awaiting_verification", "closed"] as const;
export type NcrStatus = (typeof NCR_STATUSES)[number];
