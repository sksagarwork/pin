/**
 * Types for the Pinterest Random Scheduler Chrome Extension & Simulator
 */

export interface PinterestImage {
  id: string;
  name: string;
  size: number;
  type: string; // mimeType (e.g., image/jpeg)
  dataUrl?: string; // base64 representation (stored in IndexedDB)
  metadata: ImageMetadata;
  createdAt: number;
}

export interface ImageMetadata {
  title: string;
  description: string;
  altText: string;
  destinationUrl: string;
  board: string;
  tags: string[];
  isAiGenerated?: boolean; // Track if AI has generated the metadata
}

export interface GoogleAccount {
  connected: boolean;
  email: string | null;
  name: string | null;
  pictureUrl: string | null;
}

export interface PinterestAccount {
  connected: boolean;
  username: string | null;
  profileUrl: string | null;
  boards: string[];
}

export type QueueItemStatus = 'queued' | 'uploading' | 'completed' | 'failed' | 'skipped';

export interface QueueItem {
  id: string;
  imageId: string; // Foreign key referencing PinterestImage
  imageName: string;
  imageType: string;
  imageUrl?: string; // Cache or thumbnail base64
  title: string;
  description: string;
  altText: string;
  destinationUrl: string;
  board: string;
  tags: string[];
  scheduledTime: number; // UTC timestamp
  status: QueueItemStatus;
  retryCount: number;
  errorMessage?: string;
  startedAt?: number;
  completedAt?: number;
}

export interface HistoryItem {
  id: string;
  queueItemId: string;
  imageId: string;
  imageName: string;
  title: string;
  board: string;
  destinationUrl: string;
  scheduledTime: number;
  uploadedTime: number;
  status: 'completed' | 'failed';
  errorMessage?: string;
  durationMs?: number;
}

export interface AppSettings {
  theme: 'dark'; // Dark theme only, as requested
  timezone: string;
  defaultBoard: string;
  defaultDestinationUrl: string;
  defaultTags: string[];
  autoRetry: boolean;
  retryAttempts: number;
  uploadTimeout: number; // in seconds
  maxConcurrentUploads: number;
  userGeminiApiKey?: string; // User attached customized Gemini API Key
  notifications: {
    uploadSuccess: boolean;
    uploadFailed: boolean;
    schedulerStarted: boolean;
    schedulerFinished: boolean;
    countdownMinutesAlert: number;
  };
}

export type LogLevel = 'info' | 'success' | 'warning' | 'error';

export interface LogEntry {
  id: string;
  timestamp: number;
  level: LogLevel;
  action: string;
  message: string;
  duration?: number; // in ms
  details?: string;
}

export interface ScheduleConfig {
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  timezone: string;
  uploadsCount: number;
}

export interface SchedulerState {
  isActive: boolean;
  isPaused: boolean;
  lastRunTime?: number;
  nextRunTime?: number;
}
