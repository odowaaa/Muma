import type { ContentCategory, MediaPurpose, Platform, ResearchType } from "./enums";

/** Input to the Research Agent's daily (or on-demand) run. */
export interface ResearchAgentInput {
  teamId: string;
  /** Free-text niches/topics to focus discovery on, e.g. ["AI tools", "productivity"]. */
  focusTopics: string[];
  /** Which categories of research to run; defaults to all if omitted. */
  types?: ResearchType[];
  /** Max findings to return per type. */
  limitPerType?: number;
}

export interface ResearchFindingDraft {
  type: ResearchType;
  topic: string;
  summary: string;
  sourceUrl?: string;
  platform?: Platform;
  category?: ContentCategory;
  score: number;
}

export interface ResearchAgentOutput {
  findings: ResearchFindingDraft[];
}

/** Input to the Content Planning Agent. */
export interface ContentPlanningAgentInput {
  teamId: string;
  /** ISO date range to plan for. */
  startDate: string;
  endDate: string;
  platforms: Platform[];
  /** Roughly how many pieces of content per day, per platform. */
  postsPerPlatformPerDay?: number;
  researchFindingIds?: string[];
}

export interface ContentPlanItemDraft {
  title: string;
  category: ContentCategory;
  platform: Platform;
  plannedDate: string;
  notes?: string;
  researchFindingId?: string;
}

export interface ContentPlanningAgentOutput {
  items: ContentPlanItemDraft[];
}

/** Input to the Script Writer Agent. */
export interface ScriptWriterAgentInput {
  teamId: string;
  contentPlanItemId: string;
  platform: Platform;
  category: ContentCategory;
  title: string;
  /** Extra creative direction, tone, brand voice, constraints. */
  brief?: string;
}

export interface ScriptWriterAgentOutput {
  title: string;
  body: string;
  hashtags: string[];
}

/** Input to the Image Agent. */
export interface ImageAgentInput {
  teamId: string;
  contentAssetId?: string;
  purpose: MediaPurpose;
  /** Visual description; if omitted, derived from the linked content asset. */
  prompt?: string;
  platform?: Platform;
}

export interface ImageAgentOutput {
  mediaAssetId: string;
  url: string;
  width: number;
  height: number;
}

/** Input to the Voice Agent. */
export interface VoiceAgentInput {
  teamId: string;
  contentAssetId?: string;
  /** Text to synthesize; if omitted, derived from the linked content asset's body. */
  text?: string;
  voiceId?: string;
}

export interface VoiceAgentOutput {
  mediaAssetId: string;
  url: string;
  durationSeconds: number;
}

/** Input to the Scheduling Agent. */
export interface SchedulingAgentInput {
  teamId: string;
  contentAssetId: string;
  socialAccountId: string;
  /** ISO date (YYYY-MM-DD); if omitted, schedules for the next best slot starting tomorrow. */
  preferredDate?: string;
}

export interface SchedulingAgentOutput {
  scheduledPostId: string;
  scheduledFor: string;
}

/** Input to the Publishing Agent (executed by the worker at publish time). */
export interface PublishingAgentInput {
  teamId: string;
  scheduledPostId: string;
}

export interface PublishingAgentOutput {
  externalPostId: string;
  externalUrl: string;
}

/** Input to the Analytics Agent. */
export interface AnalyticsAgentInput {
  teamId: string;
  /** Defaults to every published post without a snapshot in the last 6 hours. */
  scheduledPostIds?: string[];
}

export interface AnalyticsSnapshotDraft {
  scheduledPostId: string;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  engagementRate: number;
}

export interface AnalyticsAgentOutput {
  snapshots: AnalyticsSnapshotDraft[];
}

/** Input to the Learning Agent. */
export interface LearningAgentInput {
  teamId: string;
}

export interface PerformanceInsightDraft {
  category: string;
  platform?: Platform;
  insight: string;
  confidence: number;
}

export interface LearningAgentOutput {
  insights: PerformanceInsightDraft[];
}

/** Input to the Notification Agent. */
export interface NotificationAgentInput {
  teamId: string;
  /** Reporting window; defaults to "daily". */
  period?: "daily" | "weekly" | "monthly";
}

export interface NotificationAgentOutput {
  channelsSent: string[];
  summary: string;
}
