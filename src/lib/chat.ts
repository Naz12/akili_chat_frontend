// Re-export chat API functions and types
export * from "./api/chat";
export type {
  ChatMessagePayload,
  ChatMessageResponse,
  UploadResponse,
  ChatSessionSummary,
  ChatSessionMessage,
} from "./api/chat";

// Re-export shares API functions and types
export * from "./api/shares";
export type {
  ShareSessionRequest,
  ShareSessionResponse,
  ChatSessionShare,
  AcceptShareResponse,
  DeclineShareResponse,
} from "./api/shares";

// Re-export notifications API functions and types
export * from "./api/notifications";
export type {
  Notification,
  ParsedNotification,
  MarkAllReadResponse,
  MarkNotificationReadResponse,
} from "./api/notifications";

// Re-export insights API functions and types
export * from "./api/insights";
export type {
  WorkflowSummary,
  OptimizationRecommendation,
} from "./api/insights";
