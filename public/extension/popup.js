/**
 * Pinterest Random Scheduler - Extension Popup Script
 */

document.addEventListener('DOMContentLoaded', async () => {
  const statusBadge = document.getElementById('status-badge');
  const countdownTimer = document.getElementById('countdown-timer');
  const queuedCount = document.getElementById('queued-count');
  const postedCount = document.getElementById('posted-count');
  const btnToggle = document.getElementById('btn-toggle');
  const btnDashboard = document.getElementById('btn-dashboard');

  let activeInterval = null;

  // Refresh Popup UI
  async function refreshPopupUI() {
    if (typeof chrome === 'undefined' || !chrome.storage) {
      return; // Not in extension context
    }

    const data = await chrome.storage.local.get(['queue', 'schedulerState', 'history']);
    const queue = data.queue || [];
    const state = data.schedulerState || { isActive: false, isPaused: false };
    const history = data.history || [];

    // 1. Update Status Badge
    if (state.isActive) {
      if (state.isPaused) {
        statusBadge.textContent = 'Paused';
        statusBadge.className = 'status-badge status-paused';
        btnToggle.textContent = 'Resume Scheduler';
        btnToggle.className = 'btn btn-primary';
      } else {
        statusBadge.textContent = 'Active';
        statusBadge.className = 'status-badge status-active';
        btnToggle.textContent = 'Pause Scheduler';
        btnToggle.className = 'btn btn-secondary';
      }
    } else {
      statusBadge.textContent = 'Inactive';
      statusBadge.className = 'status-badge';
      btnToggle.textContent = 'Start Scheduler';
      btnToggle.className = 'btn btn-primary';
    }

    // 2. Queue Stats
    const queuedItems = queue.filter(item => item.status === 'queued');
    queuedCount.textContent = queuedItems.length;

    // Today's posted count
    const startOfToday = new Date().setHours(0, 0, 0, 0);
    const todayPosted = history.filter(item => item.status === 'completed' && item.uploadedTime >= startOfToday);
    postedCount.textContent = todayPosted.length;

    // 3. Countdown timer
    if (state.isActive && !state.isPaused && queuedItems.length > 0) {
      // Find closest item
      const sortedQueued = [...queuedItems].sort((a, b) => a.scheduledTime - b.scheduledTime);
      const nextItem = sortedQueued[0];

      if (activeInterval) clearInterval(activeInterval);

      const updateCountdown = () => {
        const now = Date.now();
        const diff = nextItem.scheduledTime - now;

        if (diff <= 0) {
          countdownTimer.textContent = 'Posting Now...';
          clearInterval(activeInterval);
        } else {
          const hours = Math.floor(diff / (1000 * 60 * 60));
          const mins = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
          const secs = Math.floor((diff % (1000 * 60)) / 1000);

          const hStr = hours.toString().padStart(2, '0');
          const mStr = mins.toString().padStart(2, '0');
          const sStr = secs.toString().padStart(2, '0');

          countdownTimer.textContent = `${hStr}:${mStr}:${sStr}`;
        }
      };

      updateCountdown();
      activeInterval = setInterval(updateCountdown, 1000);
    } else {
      if (activeInterval) clearInterval(activeInterval);
      countdownTimer.textContent = '-- : -- : --';
    }
  }

  // Toggle button click listener
  btnToggle.addEventListener('click', async () => {
    if (typeof chrome === 'undefined' || !chrome.runtime) return;

    const data = await chrome.storage.local.get(['schedulerState', 'queue']);
    const state = data.schedulerState || { isActive: false, isPaused: false };
    const queue = data.queue || [];

    if (queue.length === 0) {
      alert('The upload queue is empty. Please open the dashboard to upload images and generate a schedule first!');
      return;
    }

    if (!state.isActive) {
      chrome.runtime.sendMessage({ action: 'startScheduler' }, () => {
        refreshPopupUI();
      });
    } else if (state.isPaused) {
      chrome.runtime.sendMessage({ action: 'startScheduler' }, () => {
        refreshPopupUI();
      });
    } else {
      chrome.runtime.sendMessage({ action: 'pauseScheduler' }, () => {
        refreshPopupUI();
      });
    }
  });

  // Open Dashboard in a new tab
  btnDashboard.addEventListener('click', () => {
    if (typeof chrome !== 'undefined' && chrome.tabs) {
      chrome.tabs.create({ url: 'index.html' });
    } else {
      window.open('/', '_blank');
    }
  });

  // Initial load
  await refreshPopupUI();
});
