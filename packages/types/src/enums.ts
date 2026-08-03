// Mirrors packages/database/prisma/schema.prisma enums as plain string
// literal unions so the frontend can depend on @muma/types without
// pulling in the generated Prisma client.

export const PLATFORM_VALUES = [
  "YOUTUBE",
  "YOUTUBE_SHORTS",
  "TIKTOK",
  "INSTAGRAM",
  "FACEBOOK",
  "THREADS",
  "X",
  "LINKEDIN",
  "PINTEREST",
  "TELEGRAM",
  "WHATSAPP",
  "DISCORD",
] as const;
export type Platform = (typeof PLATFORM_VALUES)[number];

export const CONTENT_CATEGORY_VALUES = [
  "EDUCATIONAL",
  "MOTIVATIONAL",
  "HISTORY",
  "AI",
  "ENGLISH_LESSONS",
  "TECHNOLOGY",
  "BUSINESS",
  "INSPIRATIONAL",
  "STORYTELLING",
] as const;
export type ContentCategory = (typeof CONTENT_CATEGORY_VALUES)[number];

export const CONTENT_STATUS_VALUES = [
  "IDEA",
  "DRAFT",
  "IN_REVIEW",
  "QUEUED",
  "SCHEDULED",
  "PUBLISHED",
  "FAILED",
  "ARCHIVED",
] as const;
export type ContentStatus = (typeof CONTENT_STATUS_VALUES)[number];

export const RESEARCH_TYPE_VALUES = [
  "TRENDING_TOPIC",
  "VIRAL_NEWS",
  "COMPETITOR_ANALYSIS",
  "REDDIT_DISCUSSION",
  "VIRAL_HASHTAG",
  "VIRAL_KEYWORD",
] as const;
export type ResearchType = (typeof RESEARCH_TYPE_VALUES)[number];

export const ASSET_TYPE_VALUES = [
  "SCRIPT",
  "SHORT_SCRIPT",
  "CAPTION",
  "TITLE",
  "DESCRIPTION",
  "ARTICLE",
  "THREAD",
  "POST_COPY",
] as const;
export type AssetType = (typeof ASSET_TYPE_VALUES)[number];

export const MEDIA_PURPOSE_VALUES = [
  "THUMBNAIL",
  "FEED_POST",
  "CAROUSEL_SLIDE",
  "INFOGRAPHIC",
  "QUOTE_CARD",
  "ILLUSTRATION",
  "SHORT_VIDEO",
  "LONG_VIDEO",
  "VOICEOVER",
  "BACKGROUND_MUSIC",
] as const;
export type MediaPurpose = (typeof MEDIA_PURPOSE_VALUES)[number];

export const AGENT_TYPE_VALUES = [
  "RESEARCH",
  "CONTENT_PLANNING",
  "SCRIPT_WRITER",
  "IMAGE",
  "VIDEO",
  "VOICE",
  "SCHEDULING",
  "PUBLISHING",
  "ANALYTICS",
  "LEARNING",
  "NOTIFICATION",
  "CHAT_ASSISTANT",
] as const;
export type AgentType = (typeof AGENT_TYPE_VALUES)[number];

export const TEAM_ROLE_VALUES = ["OWNER", "ADMIN", "EDITOR", "VIEWER"] as const;
export type TeamRole = (typeof TEAM_ROLE_VALUES)[number];
