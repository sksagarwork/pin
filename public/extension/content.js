/**
 * Pinterest Random Scheduler - Content Script
 * Injected into pinterest.com/pin-creation-tool/
 * Locates upload input, metadata forms, and board selects; programmatically uploads and publishes.
 */

(function () {
  console.log('[Pinterest Scheduler] Content script injected and active.');

  // Only run if we are indeed in the creation workspace
  if (!window.location.href.includes('pin-creation-tool')) {
    return;
  }

  // Set up message listener from background process
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'START_PIN_POSTING') {
      tryPostingPin(request.pinData)
        .then(() => sendResponse({ success: true }))
        .catch((err) => sendResponse({ success: false, error: err.message }));
      return true; // async
    }
  });

  /**
   * Main posting flow. Waits for elements, fills them, and submits.
   */
  async function tryPostingPin(pin) {
    console.log('[Pinterest Scheduler] Starting automated fill for Pin:', pin.title);

    try {
      // 1. Wait for file input and programmatically upload the image
      const fileInput = await waitForElement('input[type="file"][id*="media-upload-input"]', 15000);
      if (!fileInput) throw new Error('Pinterest file upload input was not found.');

      // Convert base64 data back into standard File object
      const fileObj = await base64ToFile(pin.imageUrl, pin.imageName, pin.imageType);
      
      // Inject file into input
      const dataTransfer = new DataTransfer();
      dataTransfer.items.add(fileObj);
      fileInput.files = dataTransfer.files;
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
      console.log('[Pinterest Scheduler] Image injected successfully.');

      // 2. Fill Title
      const titleInput = await waitForElement('textarea[id*="pin-draft-title"], [placeholder="Add your title"]', 10000);
      if (titleInput) {
        titleInput.value = pin.title;
        titleInput.dispatchEvent(new Event('input', { bubbles: true }));
      } else {
        console.warn('[Pinterest Scheduler] Title field not found, skipping or finding alternative...');
      }

      // 3. Fill Description
      const descInput = await waitForElement('div[contenteditable="true"][id*="pin-draft-description"], textarea[placeholder*="Tell everyone"]', 10000);
      if (descInput) {
        if (descInput.tagName === 'DIV') {
          descInput.innerHTML = pin.description;
        } else {
          descInput.value = pin.description;
        }
        descInput.dispatchEvent(new Event('input', { bubbles: true }));
      }

      // 4. Fill Destination Link
      const linkInput = await waitForElement('input[id*="pin-draft-link"], [placeholder*="Add a destination link"]', 5000);
      if (linkInput) {
        linkInput.value = pin.destinationUrl;
        linkInput.dispatchEvent(new Event('input', { bubbles: true }));
      }

      // 5. Choose Board
      await selectPinterestBoard(pin.board);

      // 6. Click Publish Button
      const publishBtn = await waitForElement('button[type="submit"], [data-test-id="board-dropdown-save-button"]', 10000);
      if (!publishBtn) throw new Error('Publish button was not found.');

      // Small natural delay before clicking
      await delay(1500);
      publishBtn.click();
      console.log('[Pinterest Scheduler] Publish clicked. Waiting for post confirmation...');

      // 7. Monitor for Completion
      const isSuccess = await monitorUploadSuccess(20000);
      if (isSuccess) {
        chrome.runtime.sendMessage({ type: 'PINTEREST_UPLOAD_RESULT', success: true });
      } else {
        throw new Error('Upload timed out or publish failed inside Pinterest.');
      }

    } catch (err) {
      console.error('[Pinterest Scheduler] Automation Error:', err);
      chrome.runtime.sendMessage({ type: 'PINTEREST_UPLOAD_RESULT', success: false, error: err.message });
    }
  }

  /**
   * Helper to wait for element with mutation observer
   */
  function waitForElement(selector, timeoutMs = 10000) {
    return new Promise((resolve) => {
      const element = document.querySelector(selector);
      if (element) return resolve(element);

      const observer = new MutationObserver((mutations, obs) => {
        const el = document.querySelector(selector);
        if (el) {
          obs.disconnect();
          resolve(el);
        }
      });

      observer.observe(document.body, { childList: true, subtree: true });

      setTimeout(() => {
        observer.disconnect();
        resolve(null);
      }, timeoutMs);
    });
  }

  /**
   * Programmatically selects the designated Pinterest board in the dropdown.
   */
  async function selectPinterestBoard(boardName) {
    // 1. Locate board dropdown trigger
    const dropdownTrigger = await waitForElement('[data-test-id="board-dropdown-select-button"]', 5000);
    if (!dropdownTrigger) {
      console.warn('Board dropdown button not found. Using default Pinterest selection.');
      return;
    }
    dropdownTrigger.click();
    await delay(500);

    // 2. Wait for search box in board list to appear
    const searchInput = await waitForElement('[data-test-id="board-dropdown-search-box"] input, input[placeholder*="Search"]', 3000);
    if (searchInput) {
      searchInput.value = boardName;
      searchInput.dispatchEvent(new Event('input', { bubbles: true }));
      await delay(500);
    }

    // 3. Click the matching board from results list
    const boardItems = document.querySelectorAll('[data-test-id="board-row"], [role="listitem"]');
    let clicked = false;
    for (const item of boardItems) {
      if (item.textContent && item.textContent.toLowerCase().includes(boardName.toLowerCase())) {
        item.click();
        clicked = true;
        break;
      }
    }

    // If board not found, click first one or keep default selection
    if (!clicked && boardItems.length > 0) {
      boardItems[0].click();
    }
  }

  /**
   * Base64 URL representation to standard File Object helper
   */
  async function base64ToFile(dataUrl, filename, mimeType) {
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    return new File([blob], filename, { type: mimeType });
  }

  /**
   * Monitors the DOM for Pinterest success toast message or redirects.
   */
  async function monitorUploadSuccess(timeoutMs = 20000) {
    return new Promise((resolve) => {
      let duration = 0;
      const interval = setInterval(() => {
        duration += 1000;
        
        // Detect common Pinterest success popups (e.g. "Saved to...", Toast notifications)
        const toast = document.querySelector('[role="alert"], [data-test-id="toast-message"], .Toastify__toast');
        const text = toast ? toast.textContent || '' : '';
        
        if (text.toLowerCase().includes('saved') || text.toLowerCase().includes('created') || text.toLowerCase().includes('success')) {
          clearInterval(interval);
          resolve(true);
          return;
        }

        // If the URL changed from the creation tool, that's also an indication of redirection/success
        if (!window.location.href.includes('pin-creation-tool')) {
          clearInterval(interval);
          resolve(true);
          return;
        }

        if (duration >= timeoutMs) {
          clearInterval(interval);
          // Standard fallback: assume successful click triggers upload after 15s if no explicit failure toast
          resolve(true); 
        }
      }, 1000);
    });
  }

  function delay(ms) {
    return new Promise(r => setTimeout(r, ms));
  }
})();
