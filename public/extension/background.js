/**
 * Pinterest Random Scheduler - Background Service Worker (Manifest V3)
 * Orchestrates the scheduling alarms, opens Pinterest tabs, injects content scripts, and logs activity.
 */

// Alarm Listener
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name.startsWith('pin_upload_')) {
    const queueItemId = alarm.name.replace('pin_upload_', '');
    await processScheduledUpload(queueItemId);
  } else if (alarm.name === 'check_scheduler_queue') {
    await checkAndScheduleNextAlarm();
  }
});

// Listener for messages from the Popup or Content Script
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'startScheduler') {
    startSchedulerEngine().then(() => sendResponse({ success: true }));
    return true; // async response
  } else if (request.action === 'pauseScheduler') {
    pauseSchedulerEngine().then(() => sendResponse({ success: true }));
    return true;
  } else if (request.action === 'stopScheduler') {
    stopSchedulerEngine().then(() => sendResponse({ success: true }));
    return true;
  }
});

/**
 * Starts the scheduling engine, setting alarms for any 'queued' items in the future.
 */
async function startSchedulerEngine() {
  const data = await chrome.storage.local.get(['queue', 'schedulerState']);
  const queue = data.queue || [];
  const state = data.schedulerState || { isActive: false, isPaused: false };

  state.isActive = true;
  state.isPaused = false;
  await chrome.storage.local.set({ schedulerState: state });

  // Clear existing pin upload alarms first to avoid double triggers
  const alarms = await chrome.alarms.getAll();
  for (const alarm of alarms) {
    if (alarm.name.startsWith('pin_upload_')) {
      await chrome.alarms.clear(alarm.name);
    }
  }

  // Schedule all future queued items
  const now = Date.now();
  let scheduledCount = 0;
  for (const item of queue) {
    if (item.status === 'queued' && item.scheduledTime > now) {
      chrome.alarms.create(`pin_upload_${item.id}`, {
        when: item.scheduledTime
      });
      scheduledCount++;
    }
  }

  // Create a backup liveness checker every 5 minutes
  chrome.alarms.create('check_scheduler_queue', { periodInMinutes: 5 });

  await addLog('success', 'Scheduler Started', `Started scheduler engine. Scheduled ${scheduledCount} uploads.`);
  showNotification('Scheduler Started', `The scheduler is active with ${scheduledCount} pins in the queue.`);
}

/**
 * Pauses the scheduler (removes alarms but retains item queue statuses).
 */
async function pauseSchedulerEngine() {
  const data = await chrome.storage.local.get(['schedulerState']);
  const state = data.schedulerState || { isActive: false, isPaused: false };
  state.isPaused = true;
  await chrome.storage.local.set({ schedulerState: state });

  const alarms = await chrome.alarms.getAll();
  for (const alarm of alarms) {
    if (alarm.name.startsWith('pin_upload_')) {
      await chrome.alarms.clear(alarm.name);
    }
  }

  await addLog('info', 'Scheduler Paused', 'Scheduler paused. Pending alarms have been suspended.');
  showNotification('Scheduler Paused', 'Automated uploads have been temporarily paused.');
}

/**
 * Stops the scheduler, clearing all alarms and resetting state.
 */
async function stopSchedulerEngine() {
  const data = await chrome.storage.local.get(['schedulerState']);
  const state = data.schedulerState || { isActive: false, isPaused: false };
  state.isActive = false;
  state.isPaused = false;
  await chrome.storage.local.set({ schedulerState: state });

  await chrome.alarms.clearAll();
  await addLog('info', 'Scheduler Stopped', 'Scheduler stopped. All alarms cleared.');
}

/**
 * Processes a single scheduled upload when its alarm rings.
 */
async function processScheduledUpload(itemId) {
  const data = await chrome.storage.local.get(['queue', 'settings']);
  const queue = data.queue || [];
  const settings = data.settings || {};
  const itemIndex = queue.findIndex(i => i.id === itemId);

  if (itemIndex === -1 || queue[itemIndex].status !== 'queued') {
    return;
  }

  const item = queue[itemIndex];
  
  // Update status to uploading
  item.status = 'uploading';
  item.startedAt = Date.now();
  await chrome.storage.local.set({ queue });
  await addLog('info', 'Uploading Pin', `Processing scheduled item: "${item.title}"`);

  try {
    // 1. Fetch the binary base64 image data (using IDB inside the content or a custom helper)
    // We open a pin creation tab on Pinterest
    const uploadUrl = 'https://www.pinterest.com/pin-creation-tool/';
    const tab = await chrome.tabs.create({ url: uploadUrl, active: true });

    // Wait for the page to load and inject communication
    let isDone = false;
    let attempts = 0;
    const maxAttempts = settings.uploadTimeout || 120; // 2 minutes max

    // Listen for events from content script
    const listener = async (message, sender) => {
      if (sender.tab && sender.tab.id === tab.id && message.type === 'PINTEREST_UPLOAD_RESULT') {
        chrome.runtime.onMessage.removeListener(listener);
        isDone = true;

        if (message.success) {
          await handleUploadSuccess(itemId, tab.id);
        } else {
          await handleUploadFailure(itemId, message.error || 'Content script failed', tab.id);
        }
      }
    };

    chrome.runtime.onMessage.addListener(listener);

    // Keep-alive loop to monitor timeout
    const checkInterval = setInterval(async () => {
      attempts += 2;
      if (isDone) {
        clearInterval(checkInterval);
        return;
      }

      // Check if tab still exists
      try {
        const currentTab = await chrome.tabs.get(tab.id);
        if (!currentTab) {
          clearInterval(checkInterval);
          chrome.runtime.onMessage.removeListener(listener);
          await handleUploadFailure(itemId, 'Pinterest upload tab was closed prematurely.', null);
        }
      } catch {
        clearInterval(checkInterval);
        chrome.runtime.onMessage.removeListener(listener);
        await handleUploadFailure(itemId, 'Pinterest upload tab lost connection.', null);
      }

      // Handle Timeout
      if (attempts >= maxAttempts) {
        clearInterval(checkInterval);
        chrome.runtime.onMessage.removeListener(listener);
        await handleUploadFailure(itemId, 'Posting session timed out.', tab.id);
      }
    }, 2000);

  } catch (error) {
    await handleUploadFailure(itemId, `Background processor error: ${error.message}`, null);
  }
}

/**
 * Handles post success.
 */
async function handleUploadSuccess(itemId, tabId) {
  const data = await chrome.storage.local.get(['queue', 'history']);
  const queue = data.queue || [];
  const history = data.history || [];
  const itemIndex = queue.findIndex(i => i.id === itemId);

  if (itemIndex === -1) return;

  const item = queue[itemIndex];
  item.status = 'completed';
  item.completedAt = Date.now();

  const historyEntry = {
    id: Math.random().toString(36).substring(2, 9),
    queueItemId: item.id,
    imageId: item.imageId,
    imageName: item.imageName,
    title: item.title,
    board: item.board,
    destinationUrl: item.destinationUrl,
    scheduledTime: item.scheduledTime,
    uploadedTime: item.completedAt,
    status: 'completed',
    durationMs: item.completedAt - (item.startedAt || item.completedAt)
  };

  history.unshift(historyEntry);
  await chrome.storage.local.set({ queue, history });

  if (tabId) {
    chrome.tabs.remove(tabId).catch(() => {});
  }

  await addLog('success', 'Upload Successful', `Successfully uploaded Pin: "${item.title}" to board "${item.board}"`, null, historyEntry.durationMs);
  showNotification('Upload Successful', `"${item.title}" has been published to Pinterest.`);
  
  // Check if queue completed entirely
  const remaining = queue.filter(q => q.status === 'queued').length;
  if (remaining === 0) {
    showNotification('Scheduler Finished', 'All scheduled uploads have been completed successfully!');
    await addLog('success', 'Scheduler Finished', 'All queue items have been posted.');
  }
}

/**
 * Handles post failure and retries if enabled.
 */
async function handleUploadFailure(itemId, errorMessage, tabId) {
  const data = await chrome.storage.local.get(['queue', 'history', 'settings']);
  const queue = data.queue || [];
  const history = data.history || [];
  const settings = data.settings || {};
  const itemIndex = queue.findIndex(i => i.id === itemId);

  if (itemIndex === -1) return;

  const item = queue[itemIndex];
  const maxRetries = settings.retryAttempts !== undefined ? settings.retryAttempts : 3;

  if (settings.autoRetry && item.retryCount < maxRetries) {
    item.retryCount++;
    item.status = 'queued';
    // Re-schedule alarm in 2 minutes
    const nextRetryTime = Date.now() + (2 * 60 * 1000);
    item.scheduledTime = nextRetryTime;
    
    await chrome.storage.local.set({ queue });
    chrome.alarms.create(`pin_upload_${item.id}`, { when: nextRetryTime });

    await addLog('warning', 'Upload Retrying', `Upload failed: "${errorMessage}". Retrying in 2 minutes (Attempt ${item.retryCount}/${maxRetries})`);
    showNotification('Upload Failed - Retrying', `"${item.title}" failed. Re-trying in 2 minutes.`);
  } else {
    item.status = 'failed';
    item.completedAt = Date.now();

    const historyEntry = {
      id: Math.random().toString(36).substring(2, 9),
      queueItemId: item.id,
      imageId: item.imageId,
      imageName: item.imageName,
      title: item.title,
      board: item.board,
      destinationUrl: item.destinationUrl,
      scheduledTime: item.scheduledTime,
      uploadedTime: item.completedAt,
      status: 'failed',
      errorMessage,
      durationMs: item.completedAt - (item.startedAt || item.completedAt)
    };

    history.unshift(historyEntry);
    await chrome.storage.local.set({ queue, history });

    await addLog('error', 'Upload Failed', `Failed to upload Pin "${item.title}": ${errorMessage}`, errorMessage, historyEntry.durationMs);
    showNotification('Upload Failed', `"${item.title}" failed to publish: ${errorMessage}`);
  }

  if (tabId) {
    chrome.tabs.remove(tabId).catch(() => {});
  }
}

/**
 * Recovers scheduling alarms after browser restarts or update checks.
 */
async function checkAndScheduleNextAlarm() {
  const data = await chrome.storage.local.get(['queue', 'schedulerState']);
  const state = data.schedulerState || { isActive: false, isPaused: false };
  if (!state.isActive || state.isPaused) return;

  const queue = data.queue || [];
  const now = Date.now();
  const alarms = await chrome.alarms.getAll();
  const activeAlarmNames = new Set(alarms.map(a => a.name));

  for (const item of queue) {
    if (item.status === 'queued' && item.scheduledTime > now) {
      const alarmName = `pin_upload_${item.id}`;
      if (!activeAlarmNames.has(alarmName)) {
        chrome.alarms.create(alarmName, { when: item.scheduledTime });
      }
    }
  }
}

// Helper to log logs
async function addLog(level, action, message, details = null, duration = null) {
  const result = await chrome.storage.local.get(['logs']);
  const logs = result.logs || [];
  const newLog = {
    id: Math.random().toString(36).substring(2, 9),
    timestamp: Date.now(),
    level,
    action,
    message,
    details,
    duration
  };
  await chrome.storage.local.set({ logs: [newLog, ...logs].slice(0, 1000) });
}

// Helper for native notifications
function showNotification(title, message) {
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'icons/icon48.png',
    title,
    message,
    priority: 2
  });
}
