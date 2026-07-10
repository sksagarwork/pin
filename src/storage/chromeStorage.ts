import { PinterestImage, AppSettings, QueueItem, HistoryItem, LogEntry, SchedulerState, ScheduleConfig } from '../types';

declare const chrome: any;

// Default Settings
const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
  defaultBoard: 'My Inspiration Board',
  defaultDestinationUrl: 'https://pinterest.com',
  defaultTags: ['aesthetic', 'design', 'inspiration'],
  autoRetry: true,
  retryAttempts: 3,
  uploadTimeout: 120, // 2 minutes
  maxConcurrentUploads: 1,
  notifications: {
    uploadSuccess: true,
    uploadFailed: true,
    schedulerStarted: true,
    schedulerFinished: true,
    countdownMinutesAlert: 5
  }
};

// Check if running inside actual Chrome Extension context
const isExtension = typeof chrome !== 'undefined' && chrome.storage !== undefined;

export const chromeStorage = {
  /**
   * Get settings
   */
  async getSettings(): Promise<AppSettings> {
    if (isExtension) {
      return new Promise((resolve) => {
        chrome.storage.sync.get(['settings'], (result) => {
          resolve(result.settings || DEFAULT_SETTINGS);
        });
      });
    } else {
      const stored = localStorage.getItem('pinterest_scheduler_settings');
      if (stored) {
        try {
          return JSON.parse(stored);
        } catch {
          return DEFAULT_SETTINGS;
        }
      }
      return DEFAULT_SETTINGS;
    }
  },

  /**
   * Save settings
   */
  async saveSettings(settings: AppSettings): Promise<void> {
    if (isExtension) {
      return new Promise((resolve) => {
        chrome.storage.sync.set({ settings }, () => resolve());
      });
    } else {
      localStorage.setItem('pinterest_scheduler_settings', JSON.stringify(settings));
    }
  },

  /**
   * Get images metadata list
   */
  async getImages(): Promise<PinterestImage[]> {
    if (isExtension) {
      return new Promise((resolve) => {
        chrome.storage.local.get(['images'], (result) => {
          resolve(result.images || []);
        });
      });
    } else {
      const stored = localStorage.getItem('pinterest_scheduler_images');
      return stored ? JSON.parse(stored) : [];
    }
  },

  /**
   * Save images metadata list
   */
  async saveImages(images: PinterestImage[]): Promise<void> {
    if (isExtension) {
      return new Promise((resolve) => {
        chrome.storage.local.set({ images }, () => resolve());
      });
    } else {
      localStorage.setItem('pinterest_scheduler_images', JSON.stringify(images));
    }
  },

  /**
   * Get scheduled queue items
   */
  async getQueue(): Promise<QueueItem[]> {
    if (isExtension) {
      return new Promise((resolve) => {
        chrome.storage.local.get(['queue'], (result) => {
          resolve(result.queue || []);
        });
      });
    } else {
      const stored = localStorage.getItem('pinterest_scheduler_queue');
      return stored ? JSON.parse(stored) : [];
    }
  },

  /**
   * Save scheduled queue items
   */
  async saveQueue(queue: QueueItem[]): Promise<void> {
    if (isExtension) {
      return new Promise((resolve) => {
        chrome.storage.local.set({ queue }, () => resolve());
      });
    } else {
      localStorage.setItem('pinterest_scheduler_queue', JSON.stringify(queue));
    }
  },

  /**
   * Get history items
   */
  async getHistory(): Promise<HistoryItem[]> {
    if (isExtension) {
      return new Promise((resolve) => {
        chrome.storage.local.get(['history'], (result) => {
          resolve(result.history || []);
        });
      });
    } else {
      const stored = localStorage.getItem('pinterest_scheduler_history');
      return stored ? JSON.parse(stored) : [];
    }
  },

  /**
   * Save history items
   */
  async saveHistory(history: HistoryItem[]): Promise<void> {
    if (isExtension) {
      return new Promise((resolve) => {
        chrome.storage.local.set({ history }, () => resolve());
      });
    } else {
      localStorage.setItem('pinterest_scheduler_history', JSON.stringify(history));
    }
  },

  /**
   * Get background logs
   */
  async getLogs(): Promise<LogEntry[]> {
    if (isExtension) {
      return new Promise((resolve) => {
        chrome.storage.local.get(['logs'], (result) => {
          resolve(result.logs || []);
        });
      });
    } else {
      const stored = localStorage.getItem('pinterest_scheduler_logs');
      return stored ? JSON.parse(stored) : [];
    }
  },

  /**
   * Save background logs
   */
  async saveLogs(logs: LogEntry[]): Promise<void> {
    if (isExtension) {
      return new Promise((resolve) => {
        chrome.storage.local.set({ logs }, () => resolve());
      });
    } else {
      localStorage.setItem('pinterest_scheduler_logs', JSON.stringify(logs));
    }
  },

  /**
   * Get scheduler state (active, paused)
   */
  async getSchedulerState(): Promise<SchedulerState> {
    const defaultState: SchedulerState = { isActive: false, isPaused: false };
    if (isExtension) {
      return new Promise((resolve) => {
        chrome.storage.local.get(['schedulerState'], (result) => {
          resolve(result.schedulerState || defaultState);
        });
      });
    } else {
      const stored = localStorage.getItem('pinterest_scheduler_state');
      return stored ? JSON.parse(stored) : defaultState;
    }
  },

  /**
   * Save scheduler state
   */
  async saveSchedulerState(state: SchedulerState): Promise<void> {
    if (isExtension) {
      return new Promise((resolve) => {
        chrome.storage.local.set({ schedulerState: state }, () => resolve());
      });
    } else {
      localStorage.setItem('pinterest_scheduler_state', JSON.stringify(state));
    }
  },

  /**
   * Get schedule configuration
   */
  async getScheduleConfig(): Promise<ScheduleConfig | null> {
    if (isExtension) {
      return new Promise((resolve) => {
        chrome.storage.local.get(['scheduleConfig'], (result) => {
          resolve(result.scheduleConfig || null);
        });
      });
    } else {
      const stored = localStorage.getItem('pinterest_scheduler_config');
      return stored ? JSON.parse(stored) : null;
    }
  },

  /**
   * Save schedule configuration
   */
  async saveScheduleConfig(config: ScheduleConfig): Promise<void> {
    if (isExtension) {
      return new Promise((resolve) => {
        chrome.storage.local.set({ scheduleConfig: config }, () => resolve());
      });
    } else {
      localStorage.setItem('pinterest_scheduler_config', JSON.stringify(config));
    }
  },

  /**
   * Add a log entry
   */
  async addLog(level: LogEntry['level'], action: string, message: string, details?: string, duration?: number): Promise<void> {
    const logs = await this.getLogs();
    const newEntry: LogEntry = {
      id: Math.random().toString(36).substring(2, 9),
      timestamp: Date.now(),
      level,
      action,
      message,
      details,
      duration
    };
    // Keep last 1000 logs
    const updatedLogs = [newEntry, ...logs].slice(0, 1000);
    await this.saveLogs(updatedLogs);
  },

  /**
   * Get connected Google account
   */
  async getGoogleAccount(): Promise<any> {
    const defaultAccount = { connected: false, email: null, name: null, pictureUrl: null };
    if (isExtension) {
      return new Promise((resolve) => {
        chrome.storage.local.get(['googleAccount'], (result) => {
          resolve(result.googleAccount || defaultAccount);
        });
      });
    } else {
      const stored = localStorage.getItem('pinterest_scheduler_google_account');
      return stored ? JSON.parse(stored) : defaultAccount;
    }
  },

  /**
   * Save connected Google account
   */
  async saveGoogleAccount(account: any): Promise<void> {
    if (isExtension) {
      return new Promise((resolve) => {
        chrome.storage.local.set({ googleAccount: account }, () => resolve());
      });
    } else {
      localStorage.setItem('pinterest_scheduler_google_account', JSON.stringify(account));
    }
  },

  /**
   * Get connected Pinterest account
   */
  async getPinterestAccount(): Promise<any> {
    const defaultAccount = { connected: false, username: null, profileUrl: null, boards: [] };
    if (isExtension) {
      return new Promise((resolve) => {
        chrome.storage.local.get(['pinterestAccount'], (result) => {
          resolve(result.pinterestAccount || defaultAccount);
        });
      });
    } else {
      const stored = localStorage.getItem('pinterest_scheduler_pinterest_account');
      return stored ? JSON.parse(stored) : defaultAccount;
    }
  },

  /**
   * Save connected Pinterest account
   */
  async savePinterestAccount(account: any): Promise<void> {
    if (isExtension) {
      return new Promise((resolve) => {
        chrome.storage.local.set({ pinterestAccount: account }, () => resolve());
      });
    } else {
      localStorage.setItem('pinterest_scheduler_pinterest_account', JSON.stringify(account));
    }
  }
};
