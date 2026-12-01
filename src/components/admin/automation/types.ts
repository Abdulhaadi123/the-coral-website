/* The shape of GET /api/admin/automation. */
import type { ReviewablePost } from '@/components/admin/ReviewActions';

export interface QueuePost extends ReviewablePost {
  slug: string;
  category: string;
  focusKeyword: string;
  source: string;
  reviewNote: string;
  reviewedBy: string;
  createdAt: string;
}

export interface Connection {
  id: string;
  appName: string;
  returnsTo: string;
  approvedBy: string;
  connectedAt: string;
  lastUsedAt: string | null;
  working: boolean;
}

export interface LogRow {
  id: string;
  createdAt: string;
  actorType: string;
  actor: string;
  action: string;
  postId: string;
  postSlug: string;
  ok: boolean;
  detail: string;
}

export interface Settings {
  enabled: boolean;
  requireApproval: boolean;
  dailyLimit: number;
  defaultCover: string;
}

export interface Overview {
  settings: Settings;
  canManage: boolean;
  connectorUrl: string;
  connections: Connection[];
  queue: QueuePost[];
  scheduledByClaude: number;
  usedToday: number;
  log: LogRow[];
}

export type Notify = (message: string, kind?: 'success' | 'error') => void;

export const cardClass = 'bg-white rounded-3xl border border-gray-200/80 shadow-sm p-5 sm:p-7';
