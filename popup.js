document.addEventListener('DOMContentLoaded', function() {
  const exportAllBtn = document.getElementById('exportAllBtn');
  const exportCurrentBtn = document.getElementById('exportCurrentBtn');
  const exportBatchBtn = document.getElementById('exportBatchBtn');
  const pauseBtn = document.getElementById('pauseBtn');
  const clearProgressBtn = document.getElementById('clearProgressBtn');
  const progressContainer = document.getElementById('progressContainer');
  const progressBar = document.getElementById('progressBar');
  const progressText = document.getElementById('progressText');
  const status = document.getElementById('status');
  const exportFormat = document.getElementById('exportFormat');

  console.log('🟢 Popup initialized');

  // Check and display existing progress on load
  loadExistingProgress();

  exportAllBtn.addEventListener('click', async () => {
    const format = exportFormat.value;
    await sendMessageWithRetry('exportAllChats', 'Exporting chats...', format);
  });

  exportCurrentBtn.addEventListener('click', async () => {
    const format = exportFormat.value;
    await sendMessageWithRetry('exportCurrentChat', 'Exporting current chat...', format);
  });

  exportBatchBtn.addEventListener('click', async () => {
    console.log('🟢 Batch export button clicked');
    const format = exportFormat.value;

    showStatus('Starting batch export...', 'loading');
    progressContainer.style.display = 'block';
    progressBar.style.width = '0%';
    progressText.textContent = 'Initializing...';

    await sendMessageWithRetry('exportAllBatch', 'Starting batch export...', format);
  });

  pauseBtn.addEventListener('click', async () => {
    const isPaused = pauseBtn.classList.contains('paused');

    if (isPaused) {
      await chrome.storage.local.set({ batchPaused: false });
      pauseBtn.textContent = '⏸ Pause';
      pauseBtn.classList.remove('paused');
      showStatus('Export resumed', '');

      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab) {
        await injectContentScriptIfNeeded(tab.id);
        chrome.tabs.sendMessage(tab.id, { action: 'resumeBatch' });
      }
    } else {
      await chrome.storage.local.set({ batchPaused: true });
      pauseBtn.textContent = '▶ Resume';
      pauseBtn.classList.add('paused');
      showStatus('Export paused', 'warning');
    }
  });

  clearProgressBtn.addEventListener('click', async () => {
    await chrome.storage.local.remove(['exportedChatIds', 'batchPaused', 'batchTotal', 'batchCurrent', 'batchExportInProgress']);
    progressContainer.style.display = 'none';
    showStatus('Progress cleared', 'success');
  });

  // ============================================
  // CORE FUNCTION: Send message with retry and injection
  // ============================================

  async function sendMessageWithRetry(action, statusMessage, format = 'markdown') {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!tab) {
        showStatus('Error: No active tab found', 'error');
        return;
      }

      console.log('🟢 Active tab:', tab.id, tab.url);

      // Check if we're on Gemini
      if (!tab.url || !tab.url.includes('gemini.google.com')) {
        showStatus('Please navigate to Gemini website (gemini.google.com) first', 'error');
        return;
      }

      showStatus(statusMessage, 'loading');

      // First, ensure content script is loaded
      const scriptLoaded = await injectContentScriptIfNeeded(tab.id);

      if (!scriptLoaded) {
        showStatus('Error: Could not load extension. Please refresh the Gemini page.', 'error');
        return;
      }

      // Wait longer for content script to fully initialize
      await new Promise(resolve => setTimeout(resolve, 300));

      // Now send the message with format
      chrome.tabs.sendMessage(tab.id, { action: action, format: format }, (response) => {
        if (chrome.runtime.lastError) {
          console.error('❌ Message error:', chrome.runtime.lastError.message);
          showStatus('Error: ' + chrome.runtime.lastError.message + ' (Try refreshing the page)', 'error');
        } else {
          console.log('🟢 Message response:', response);
        }
      });

    } catch (error) {
      console.error('❌ Send message error:', error);
      showStatus('Error: ' + error.message, 'error');
    }
  }

  // ============================================
  // Inject content script if not already loaded
  // ============================================

  async function injectContentScriptIfNeeded(tabId) {
    try {
      // Try to ping the content script first
      const pingResult = await pingContentScript(tabId);
      if (pingResult) {
        console.log('✅ Content script already loaded');
        return true;
      }

      console.log('⚠️ Content script not loaded, injecting via background...');

      // Ask background script to inject content script
      const injectResult = await new Promise((resolve) => {
        chrome.runtime.sendMessage(
          { action: 'injectContentScript', tabId: tabId },
          (response) => {
            if (chrome.runtime.lastError) {
              console.error('Background inject error:', chrome.runtime.lastError.message);
              resolve(false);
            } else if (response && response.success) {
              resolve(true);
            } else {
              resolve(false);
            }
          }
        );
      });

      if (!injectResult) {
        console.error('❌ Background injection request failed');
        return false;
      }

      // Wait LONGER for script to initialize (critical!)
      console.log('⏳ Waiting 1500ms for script to initialize...');
      await new Promise(resolve => setTimeout(resolve, 1500));

      // Verify injection with retries
      for (let i = 1; i <= 3; i++) {
        console.log(`🔍 Verification attempt ${i}/3`);
        const verifyResult = await pingContentScript(tabId);
        if (verifyResult) {
          console.log('✅ Content script injected and verified!');
          return true;
        }
        // Wait a bit more before next attempt
        await new Promise(resolve => setTimeout(resolve, 500));
      }

      console.error('❌ Verification failed after 3 attempts');
      return false;

    } catch (error) {
      console.error('❌ Injection error:', error);
      return false;
    }
  }

  // Helper function to ping content script
  async function pingContentScript(tabId) {
    return new Promise((resolve) => {
      chrome.tabs.sendMessage(tabId, { action: 'ping' }, (response) => {
        if (chrome.runtime.lastError) {
          resolve(false);
        } else if (response && response.loaded) {
          resolve(true);
        } else {
          resolve(false);
        }
      });
    });
  }

  async function loadExistingProgress() {
    const data = await chrome.storage.local.get(['exportedChatIds', 'batchPaused', 'batchExportInProgress']);

    if (data.exportedChatIds && data.exportedChatIds.length > 0) {
      progressContainer.style.display = 'block';
      progressText.textContent = `${data.exportedChatIds.length} chats already exported`;

      if (data.batchPaused) {
        pauseBtn.textContent = '▶ Resume';
        pauseBtn.classList.add('paused');
      }
    }
  }

  function showStatus(message, type) {
    status.textContent = message;
    status.className = type;
  }

  // Listen for messages from content script
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    console.log('📨 Received message:', message);

    if (message.action === 'exportComplete') {
      showStatus('Export completed successfully!', 'success');
    } else if (message.action === 'exportError') {
      showStatus('Export failed: ' + message.error, 'error');
    } else if (message.action === 'batchProgress') {
      const percent = (message.current / message.total) * 100;
      progressBar.style.width = `${percent}%`;
      progressText.textContent = `${message.current} / ${message.total} chats exported`;
      showStatus(`Exporting: ${message.currentTitle || 'chat ' + message.current}`, 'loading');
    } else if (message.action === 'batchComplete') {
      showStatus(`Batch export complete! ${message.total} chats exported`, 'success');
      progressBar.style.width = '100%';
      progressText.textContent = `Complete: ${message.total} chats`;
    } else if (message.action === 'batchError') {
      showStatus(`Error: ${message.error}`, 'error');
    } else if (message.action === 'exportProgress') {
      showStatus(message.message, 'loading');
    }

    sendResponse({ received: true });
    return true;
  });
});