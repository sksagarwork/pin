import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { PinterestImage, AppSettings, QueueItem, HistoryItem, LogEntry, SchedulerState, ScheduleConfig, LogLevel, GoogleAccount, PinterestAccount } from '../types';
import { chromeStorage } from '../storage/chromeStorage';
import { deleteImageFile } from '../storage/indexedDb';
import { schedulerEngine } from '../services/scheduler';
import { generateAIMetadata } from '../services/aiMetadata';

interface SchedulerContextType {
  images: PinterestImage[];
  queue: QueueItem[];
  history: HistoryItem[];
  logs: LogEntry[];
  settings: AppSettings;
  schedulerState: SchedulerState;
  scheduleConfig: ScheduleConfig | null;
  isLoading: boolean;
  googleAccount: GoogleAccount;
  pinterestAccount: PinterestAccount;
  setGoogleAccountData: (account: GoogleAccount) => Promise<void>;
  setPinterestAccountData: (account: PinterestAccount) => Promise<void>;
  
  // Storage operations
  setImagesList: (images: PinterestImage[]) => Promise<void>;
  updateImageMetadata: (id: string, metadata: PinterestImage['metadata']) => Promise<void>;
  deleteImage: (id: string) => Promise<void>;
  
  setQueueList: (queue: QueueItem[]) => Promise<void>;
  updateQueueItem: (id: string, updates: Partial<QueueItem>) => Promise<void>;
  cancelQueueItem: (id: string) => Promise<void>;
  retryQueueItem: (id: string) => Promise<void>;
  skipQueueItem: (id: string) => Promise<void>;
  
  setHistoryList: (history: HistoryItem[]) => Promise<void>;
  clearHistory: () => Promise<void>;
  
  setSettingsData: (settings: AppSettings) => Promise<void>;
  resetAllData: () => Promise<void>;
  
  // Scheduler actions
  startScheduler: (config: ScheduleConfig) => Promise<void>;
  pauseScheduler: () => Promise<void>;
  resumeScheduler: () => Promise<void>;
  stopScheduler: () => Promise<void>;
  
  // Simulation logs
  addSimulatedLog: (level: LogLevel, action: string, message: string, details?: string) => void;
  isSimulating: boolean;
  activeSimulationPin: QueueItem | null;
  simulationLogLines: string[];
  clearSimulationLogs: () => void;

  // Auto Pilot Engine
  isAutoPilotActive: boolean;
  autoPilotProgress: { current: number; total: number; step: 'generating_metadata' | 'compiling_queue' | 'starting_scheduler' | 'completed'; message: string } | null;
  runAutoPilotWorkflow: (customConfig?: Partial<ScheduleConfig>) => Promise<void>;
}

const SchedulerContext = createContext<SchedulerContextType | undefined>(undefined);

export function SchedulerProvider({ children }: { children: React.ReactNode }) {
  const [images, setImages] = useState<PinterestImage[]>([]);
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [settings, setSettings] = useState<AppSettings>({
    theme: 'dark',
    timezone: 'UTC',
    defaultBoard: 'Inspiration',
    defaultDestinationUrl: 'https://pinterest.com',
    defaultTags: [],
    autoRetry: true,
    retryAttempts: 3,
    uploadTimeout: 120,
    maxConcurrentUploads: 1,
    notifications: {
      uploadSuccess: true,
      uploadFailed: true,
      schedulerStarted: true,
      schedulerFinished: true,
      countdownMinutesAlert: 5
    }
  });
  const [schedulerState, setSchedulerState] = useState<SchedulerState>({ isActive: false, isPaused: false });
  const [scheduleConfig, setScheduleConfig] = useState<ScheduleConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [googleAccount, setGoogleAccount] = useState<GoogleAccount>({ connected: false, email: null, name: null, pictureUrl: null });
  const [pinterestAccount, setPinterestAccount] = useState<PinterestAccount>({ connected: false, username: null, profileUrl: null, boards: [] });

  // Simulation State
  const [isSimulating, setIsSimulating] = useState(false);
  const [activeSimulationPin, setActiveSimulationPin] = useState<QueueItem | null>(null);
  const [simulationLogLines, setSimulationLogLines] = useState<string[]>([]);

  // Auto Pilot State
  const [isAutoPilotActive, setIsAutoPilotActive] = useState(false);
  const [autoPilotProgress, setAutoPilotProgress] = useState<{
    current: number;
    total: number;
    step: 'generating_metadata' | 'compiling_queue' | 'starting_scheduler' | 'completed';
    message: string;
  } | null>(null);

  // Simulation timer ref
  const simulatorTickerRef = useRef<NodeJS.Timeout | null>(null);

  // Load all initial data from storage
  useEffect(() => {
    async function loadData() {
      try {
        const storedSettings = await chromeStorage.getSettings();
        const storedImages = await chromeStorage.getImages();
        const storedQueue = await chromeStorage.getQueue();
        const storedHistory = await chromeStorage.getHistory();
        const storedLogs = await chromeStorage.getLogs();
        const storedState = await chromeStorage.getSchedulerState();
        const storedConfig = await chromeStorage.getScheduleConfig();
        const storedGoogle = await chromeStorage.getGoogleAccount();
        const storedPinterest = await chromeStorage.getPinterestAccount();

        setSettings(storedSettings);
        setImages(storedImages);
        setQueue(storedQueue);
        setHistory(storedHistory);
        setLogs(storedLogs);
        setSchedulerState(storedState);
        setScheduleConfig(storedConfig);
        setGoogleAccount(storedGoogle);
        setPinterestAccount(storedPinterest);
      } catch (err) {
        console.error('Failed to load data from storage:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadData();
  }, []);

  // Simulator Engine - Checks for due items periodically in Web mode
  useEffect(() => {
    // Only run simulator inside standard web container when active & not paused
    if (schedulerState.isActive && !schedulerState.isPaused && !isSimulating) {
      const interval = setInterval(() => {
        const now = Date.now();
        const dueItem = queue.find(item => item.status === 'queued' && item.scheduledTime <= now + 1000); // 1s tolerance

        if (dueItem) {
          triggerPinUploadSimulation(dueItem);
        }
      }, 3000); // Check every 3s

      return () => clearInterval(interval);
    }
  }, [schedulerState, queue, isSimulating]);

  // Handle simulation process log steps
  const triggerPinUploadSimulation = async (pin: QueueItem) => {
    setIsSimulating(true);
    setActiveSimulationPin(pin);
    setSimulationLogLines([]);

    const log = (msg: string) => {
      const time = new Date().toLocaleTimeString();
      setSimulationLogLines(prev => [...prev, `[${time}] ${msg}`]);
    };

    // Begin 10-step visualized automation simulation
    try {
      log(`[Alarm Triggered] Initiating Pinterest publication alarm for: "${pin.title}"`);
      await delay(1200);
      
      // Update status to uploading in UI/Storage
      await updateQueueItem(pin.id, { status: 'uploading', startedAt: Date.now() });
      log(`[Background Worker] Queue updated. Status set to 'uploading'.`);
      await delay(1200);

      log(`[Background Worker] Spawning browser tab: opening https://www.pinterest.com/pin-creation-tool/`);
      await delay(1500);

      log(`[Content Script] Script injected into Pinterest creation workspace tab.`);
      await delay(1200);

      log(`[Content Script] Scanning DOM... File input detected!`);
      await delay(1000);

      log(`[Content Script] Programmatically injecting image binary "${pin.imageName}" (${pin.imageType})`);
      await delay(1500);

      log(`[Content Script] Auto-filling metadata: Title: "${pin.title}"`);
      await delay(1000);

      log(`[Content Script] Auto-filling Description: "${pin.description.substring(0, 80)}..."`);
      await delay(1000);

      log(`[Content Script] Auto-filling Destination URL: "${pin.destinationUrl}"`);
      await delay(1000);

      log(`[Content Script] Clicking Board Select dropdown... Searching for board "${pin.board}"`);
      await delay(1500);
      log(`[Content Script] Board "${pin.board}" successfully matched and selected.`);
      await delay(1000);

      log(`[Content Script] Simulating click on the 'Publish' button...`);
      await delay(1800);

      log(`[Content Script] Pinterest success confirmation toast found: "Saved to ${pin.board}!". Reporting success.`);
      await delay(1200);

      // Complete upload
      const finishTime = Date.now();
      await updateQueueItem(pin.id, { status: 'completed', completedAt: finishTime });

      // Add to History
      const historyItem: HistoryItem = {
        id: Math.random().toString(36).substring(2, 9),
        queueItemId: pin.id,
        imageId: pin.imageId,
        imageName: pin.imageName,
        title: pin.title,
        board: pin.board,
        destinationUrl: pin.destinationUrl,
        scheduledTime: pin.scheduledTime,
        uploadedTime: finishTime,
        status: 'completed',
        durationMs: finishTime - (pin.startedAt || finishTime)
      };
      
      const updatedHistory = [historyItem, ...history];
      setHistory(updatedHistory);
      await chromeStorage.saveHistory(updatedHistory);

      await chromeStorage.addLog(
        'success',
        'Upload Successful',
        `Successfully uploaded Pin: "${pin.title}" to board "${pin.board}"`,
        `Image: ${pin.imageName}, URL: ${pin.destinationUrl}`,
        historyItem.durationMs
      );
      // Reload logs
      const updatedLogs = await chromeStorage.getLogs();
      setLogs(updatedLogs);

      log(`[Background Worker] Closing Pinterest automated tab. Session complete!`);
      
      // Notify
      if (settings.notifications.uploadSuccess) {
        showLocalNotification('Upload Successful', `"${pin.title}" has been published to Pinterest board "${pin.board}".`);
      }

    } catch (err: any) {
      log(`[ERROR] Simulation failed: ${err.message}`);
      
      const finishTime = Date.now();
      const isRetryAvailable = settings.autoRetry && pin.retryCount < settings.retryAttempts;
      
      if (isRetryAvailable) {
        const nextRetry = Date.now() + (60 * 1000); // Retry in 1 minute inside simulation
        await updateQueueItem(pin.id, { 
          status: 'queued', 
          retryCount: pin.retryCount + 1,
          scheduledTime: nextRetry
        });
        log(`[Background Worker] Attempting automatic re-schedule. Next attempt in 1 minute.`);
        await chromeStorage.addLog(
          'warning',
          'Upload Retry Scheduled',
          `Upload failed, scheduling retry (Attempt ${pin.retryCount + 1}/${settings.retryAttempts})`,
          err.message
        );
      } else {
        await updateQueueItem(pin.id, { status: 'failed', completedAt: finishTime, errorMessage: err.message });
        
        const historyItem: HistoryItem = {
          id: Math.random().toString(36).substring(2, 9),
          queueItemId: pin.id,
          imageId: pin.imageId,
          imageName: pin.imageName,
          title: pin.title,
          board: pin.board,
          destinationUrl: pin.destinationUrl,
          scheduledTime: pin.scheduledTime,
          uploadedTime: finishTime,
          status: 'failed',
          errorMessage: err.message,
          durationMs: finishTime - (pin.startedAt || finishTime)
        };
        const updatedHistory = [historyItem, ...history];
        setHistory(updatedHistory);
        await chromeStorage.saveHistory(updatedHistory);

        await chromeStorage.addLog(
          'error',
          'Upload Failed',
          `Failed to upload Pin "${pin.title}": ${err.message}`,
          err.message,
          historyItem.durationMs
        );
      }

      const updatedLogs = await chromeStorage.getLogs();
      setLogs(updatedLogs);

    } finally {
      setIsSimulating(false);
      setActiveSimulationPin(null);
    }
  };

  const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  const showLocalNotification = (title: string, body: string) => {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body });
    } else {
      console.log(`[Notification] ${title}: ${body}`);
    }
  };

  const addSimulatedLog = (level: LogLevel, action: string, message: string, details?: string) => {
    chromeStorage.addLog(level, action, message, details).then(() => {
      chromeStorage.getLogs().then(updated => setLogs(updated));
    });
  };

  // Set images list
  const setImagesList = async (newList: PinterestImage[]) => {
    setImages(newList);
    await chromeStorage.saveImages(newList);
  };

  // Update specific image metadata
  const updateImageMetadata = async (id: string, metadata: PinterestImage['metadata']) => {
    const updated = images.map(img => img.id === id ? { ...img, metadata } : img);
    await setImagesList(updated);
  };

  // Delete image
  const deleteImage = async (id: string) => {
    const updated = images.filter(img => img.id !== id);
    await setImagesList(updated);
    await deleteImageFile(id);
    
    // Also remove from queue if queued
    const filteredQueue = queue.filter(q => q.imageId !== id);
    if (filteredQueue.length !== queue.length) {
      await setQueueList(filteredQueue);
    }

    await chromeStorage.addLog('info', 'Image Deleted', `Deleted uploaded image metadata.`);
    const updatedLogs = await chromeStorage.getLogs();
    setLogs(updatedLogs);
  };

  // Set queue
  const setQueueList = async (newList: QueueItem[]) => {
    setQueue(newList);
    await chromeStorage.saveQueue(newList);
  };

  // Update specific queue item
  const updateQueueItem = async (id: string, updates: Partial<QueueItem>) => {
    const updated = queue.map(item => item.id === id ? { ...item, ...updates } : item);
    setQueue(updated);
    await chromeStorage.saveQueue(updated);
  };

  // Cancel queue item
  const cancelQueueItem = async (id: string) => {
    const item = queue.find(q => q.id === id);
    if (!item) return;
    const filtered = queue.filter(q => q.id !== id);
    await setQueueList(filtered);
    await chromeStorage.addLog('info', 'Item Cancelled', `Cancelled scheduled post: "${item.title}"`);
    const updatedLogs = await chromeStorage.getLogs();
    setLogs(updatedLogs);
  };

  // Retry failed/completed item
  const retryQueueItem = async (id: string) => {
    const item = queue.find(q => q.id === id);
    if (!item) return;
    // Set status to queued and reschedule for 30s from now
    await updateQueueItem(id, {
      status: 'queued',
      scheduledTime: Date.now() + 10000, // 10 seconds from now
      retryCount: 0,
      errorMessage: undefined
    });
    await chromeStorage.addLog('info', 'Item Retrying', `Rescheduled post for immediate retry: "${item.title}"`);
    const updatedLogs = await chromeStorage.getLogs();
    setLogs(updatedLogs);
  };

  // Skip queue item
  const skipQueueItem = async (id: string) => {
    const item = queue.find(q => q.id === id);
    if (!item) return;
    await updateQueueItem(id, { status: 'skipped' });
    await chromeStorage.addLog('info', 'Item Skipped', `Skipped scheduled post: "${item.title}"`);
    const updatedLogs = await chromeStorage.getLogs();
    setLogs(updatedLogs);
  };

  // Set history
  const setHistoryList = async (newList: HistoryItem[]) => {
    setHistory(newList);
    await chromeStorage.saveHistory(newList);
  };

  // Clear upload logs
  const clearHistory = async () => {
    await setHistoryList([]);
    await chromeStorage.addLog('info', 'History Cleared', 'Cleared entire uploads history.');
    const updatedLogs = await chromeStorage.getLogs();
    setLogs(updatedLogs);
  };

  // Set settings
  const setSettingsData = async (newSettings: AppSettings) => {
    setSettings(newSettings);
    await chromeStorage.saveSettings(newSettings);
    await chromeStorage.addLog('info', 'Settings Updated', 'Scheduler configuration parameters updated.');
    const updatedLogs = await chromeStorage.getLogs();
    setLogs(updatedLogs);
  };

  const setGoogleAccountData = async (account: GoogleAccount) => {
    setGoogleAccount(account);
    await chromeStorage.saveGoogleAccount(account);
    await chromeStorage.addLog(
      account.connected ? 'success' : 'info',
      account.connected ? 'Google Linked' : 'Google Unlinked',
      account.connected ? `Successfully connected Google Account: ${account.email}` : 'Disconnected Google Account.'
    );
    const updatedLogs = await chromeStorage.getLogs();
    setLogs(updatedLogs);
  };

  const setPinterestAccountData = async (account: PinterestAccount) => {
    setPinterestAccount(account);
    await chromeStorage.savePinterestAccount(account);
    await chromeStorage.addLog(
      account.connected ? 'success' : 'info',
      account.connected ? 'Pinterest Linked' : 'Pinterest Unlinked',
      account.connected ? `Successfully linked Pinterest Account: ${account.username}` : 'Disconnected Pinterest Account.'
    );
    const updatedLogs = await chromeStorage.getLogs();
    setLogs(updatedLogs);
  };

  // Reset entire workspace
  const resetAllData = async () => {
    await setImagesList([]);
    await setQueueList([]);
    await setHistoryList([]);
    await chromeStorage.saveLogs([]);
    await chromeStorage.saveSchedulerState({ isActive: false, isPaused: false });
    setSchedulerState({ isActive: false, isPaused: false });
    setScheduleConfig(null);
    setLogs([]);
    setSimulationLogLines([]);
    await setGoogleAccountData({ connected: false, email: null, name: null, pictureUrl: null });
    await setPinterestAccountData({ connected: false, username: null, profileUrl: null, boards: [] });
    
    // Clear localStorage values
    localStorage.removeItem('pinterest_scheduler_config');
    localStorage.removeItem('pinterest_scheduler_state');

    await chromeStorage.addLog('warning', 'Workspace Reset', 'Entire workspace data, schedules, and images have been wiped.');
    const updatedLogs = await chromeStorage.getLogs();
    setLogs(updatedLogs);
  };

  // Start Scheduler Engine
  const startScheduler = async (config: ScheduleConfig) => {
    await chromeStorage.saveScheduleConfig(config);
    setScheduleConfig(config);

    const newState = { isActive: true, isPaused: false };
    setSchedulerState(newState);
    await chromeStorage.saveSchedulerState(newState);

    await chromeStorage.addLog('success', 'Scheduler Started', `Activated schedule posting window between ${config.startDate} and ${config.endDate}`);
    const updatedLogs = await chromeStorage.getLogs();
    setLogs(updatedLogs);
  };

  // Pause Scheduler Engine
  const pauseScheduler = async () => {
    const newState = { ...schedulerState, isPaused: true };
    setSchedulerState(newState);
    await chromeStorage.saveSchedulerState(newState);

    await chromeStorage.addLog('warning', 'Scheduler Paused', 'Suspended active publishing triggers. Upload alarms halted.');
    const updatedLogs = await chromeStorage.getLogs();
    setLogs(updatedLogs);
  };

  // Resume Scheduler Engine
  const resumeScheduler = async () => {
    const newState = { ...schedulerState, isPaused: false };
    setSchedulerState(newState);
    await chromeStorage.saveSchedulerState(newState);

    await chromeStorage.addLog('success', 'Scheduler Resumed', 'Resumed background schedule listeners. Active polling restored.');
    const updatedLogs = await chromeStorage.getLogs();
    setLogs(updatedLogs);
  };

  // Stop Scheduler Engine
  const stopScheduler = async () => {
    const newState = { isActive: false, isPaused: false };
    setSchedulerState(newState);
    await chromeStorage.saveSchedulerState(newState);

    await chromeStorage.addLog('info', 'Scheduler Stopped', 'Deactivated scheduler. All scheduled items are halted.');
    const updatedLogs = await chromeStorage.getLogs();
    setLogs(updatedLogs);
  };

  const runAutoPilotWorkflow = async (customConfig?: Partial<ScheduleConfig>) => {
    setIsAutoPilotActive(true);
    try {
      // 1. Get latest images from state/storage
      const imagesToProcess = [...images];
      if (imagesToProcess.length === 0) {
        throw new Error("No images available to schedule. Please upload or import images first.");
      }

      const unoptimizedImages = imagesToProcess.filter(img => !img.metadata.isAiGenerated);
      const totalToOptimize = unoptimizedImages.length;

      // 2. Auto-Generate AI metadata for any unoptimized images
      if (totalToOptimize > 0) {
        const updatedImages = [...imagesToProcess];
        for (let i = 0; i < totalToOptimize; i++) {
          const img = unoptimizedImages[i];
          const indexInList = updatedImages.findIndex(x => x.id === img.id);
          
          setAutoPilotProgress({
            current: i + 1,
            total: totalToOptimize,
            step: 'generating_metadata',
            message: `Optimizing metadata for "${img.name}" (${i + 1}/${totalToOptimize}) using Gemini AI...`
          });

          // Fetch default tags and board as fallbacks/context
          const defaultPrompt = `Pinterest aesthetic lifestyle Pin for board ${img.metadata.board || settings.defaultBoard || 'Inspiration'}`;
          
          try {
            const aiResult = await generateAIMetadata(defaultPrompt, img.name, settings.userGeminiApiKey);
            if (indexInList !== -1) {
              updatedImages[indexInList] = {
                ...updatedImages[indexInList],
                metadata: {
                  ...updatedImages[indexInList].metadata,
                  title: aiResult.title,
                  description: aiResult.description,
                  altText: aiResult.altText,
                  tags: aiResult.tags,
                  isAiGenerated: true
                }
              };
              // Save incrementally to IndexedDB / State
              await setImagesList(updatedImages);
            }
          } catch (aiErr) {
            console.error(`AI Metadata generation failed for ${img.name}:`, aiErr);
            // Non-blocking fallback so user never gets stuck
            if (indexInList !== -1) {
              const capitalized = img.name.split('.')[0].replace(/[-_]/g, ' ');
              updatedImages[indexInList] = {
                ...updatedImages[indexInList],
                metadata: {
                  ...updatedImages[indexInList].metadata,
                  title: `${capitalized} Aesthetic Inspiration`.substring(0, 95),
                  description: `Stunning ${capitalized.toLowerCase()} layout. Recreate this gorgeous look. #aesthetic #inspiration`,
                  altText: `A photographic layout of ${capitalized.toLowerCase()}`,
                  isAiGenerated: true
                }
              };
              await setImagesList(updatedImages);
            }
          }
        }
      }

      // Refresh processed images
      const processedImages = await chromeStorage.getImages();

      // 3. Compile Queue
      setAutoPilotProgress({
        current: 1,
        total: 1,
        step: 'compiling_queue',
        message: 'Compiling scheduled timeline...'
      });

      // Construct configuration
      const todayStr = new Date().toISOString().split('T')[0];
      const nextWeekStr = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const currentConfig: ScheduleConfig = {
        startDate: customConfig?.startDate || scheduleConfig?.startDate || todayStr,
        endDate: customConfig?.endDate || scheduleConfig?.endDate || nextWeekStr,
        startTime: customConfig?.startTime || scheduleConfig?.startTime || '09:00',
        endTime: customConfig?.endTime || scheduleConfig?.endTime || '18:00',
        timezone: customConfig?.timezone || scheduleConfig?.timezone || settings.timezone || 'UTC',
        uploadsCount: customConfig?.uploadsCount || scheduleConfig?.uploadsCount || processedImages.length
      };

      const randomizedQueue = schedulerEngine.generateRandomSchedule(currentConfig, processedImages);
      await setQueueList(randomizedQueue);

      // 4. Start Scheduler
      setAutoPilotProgress({
        current: 1,
        total: 1,
        step: 'starting_scheduler',
        message: 'Starting Pinterest Alarm Scheduler...'
      });

      await startScheduler(currentConfig);

      setAutoPilotProgress({
        current: 1,
        total: 1,
        step: 'completed',
        message: 'Auto-pilot process completed successfully!'
      });

      await chromeStorage.addLog(
        'success',
        'Auto-Pilot Complete',
        `Successfully auto-optimized all images, compiled ${randomizedQueue.length} queue slots, and activated scheduler.`
      );
      
      const updatedLogs = await chromeStorage.getLogs();
      setLogs(updatedLogs);

      // Slight delay to let user see success state before closing dialog/progress
      await new Promise(r => setTimeout(r, 1500));

    } catch (error: any) {
      console.error("AutoPilot Workflow failed:", error);
      await chromeStorage.addLog(
        'error',
        'Auto-Pilot Failed',
        `Workflow aborted: ${error.message}`
      );
      const updatedLogs = await chromeStorage.getLogs();
      setLogs(updatedLogs);
      throw error;
    } finally {
      setIsAutoPilotActive(false);
      setAutoPilotProgress(null);
    }
  };

  const clearSimulationLogs = () => {
    setSimulationLogLines([]);
  };

  return (
    <SchedulerContext.Provider value={{
      images,
      queue,
      history,
      logs,
      settings,
      schedulerState,
      scheduleConfig,
      isLoading,
      googleAccount,
      pinterestAccount,
      setGoogleAccountData,
      setPinterestAccountData,
      setImagesList,
      updateImageMetadata,
      deleteImage,
      setQueueList,
      updateQueueItem,
      cancelQueueItem,
      retryQueueItem,
      skipQueueItem,
      setHistoryList,
      clearHistory,
      setSettingsData,
      resetAllData,
      startScheduler,
      pauseScheduler,
      resumeScheduler,
      stopScheduler,
      addSimulatedLog,
      isSimulating,
      activeSimulationPin,
      simulationLogLines,
      clearSimulationLogs,
      isAutoPilotActive,
      autoPilotProgress,
      runAutoPilotWorkflow
    }}>
      {children}
    </SchedulerContext.Provider>
  );
}

export function useScheduler() {
  const context = useContext(SchedulerContext);
  if (context === undefined) {
    throw new Error('useScheduler must be used within a SchedulerProvider');
  }
  return context;
}
