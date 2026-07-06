// Background service worker for Gemini Chat Exporter
// Handles download requests, progress updates, and content script injection

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  // Handle content script injection request from popup
  if (message.action === 'injectContentScript') {
    console.log('📤 Background: Injecting content script to tab', message.tabId);
    injectContentScript(message.tabId)
      .then(() => sendResponse({ success: true }))
      .catch(error => {
        console.error('❌ Background injection error:', error);
        sendResponse({ success: false, error: error.message });
      });
    return true; // Keep channel open for async response
  }

  if (message.action === 'downloadJSON') {
    // Handle file download from content script
    downloadFile(message.data, message.filename)
      .then(() => sendResponse({ success: true }))
      .catch(error => sendResponse({ success: false, error: error.message }));
    return true; // Keep channel open for async response
  }

  if (message.action === 'exportProgress') {
    // Forward progress to popup if open
    chrome.runtime.sendMessage(message);
  }
});

// Inject content script function
async function injectContentScript(tabId) {
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tabId },
      files: ['content.js']
    });
    console.log('✅ Background: Content script injected successfully');
  } catch (error) {
    console.error('❌ Background: Scripting executeScript failed:', error);
    throw error;
  }
}

async function downloadFile(data, filename) {
  try {
    // Create a data URL from the JSON string
    const jsonString = typeof data === 'string' ? data : JSON.stringify(data);
    const dataUrl = 'data:application/json;base64,' + btoa(unescape(encodeURIComponent(jsonString)));

    // Add gemini-export subfolder prefix
    const fullFilename = filename.startsWith('gemini-export-') ? filename : `gemini-export-${filename}`;

    await chrome.downloads.download({
      url: dataUrl,
      filename: fullFilename,
      saveAs: false
    });
  } catch (error) {
    console.error('Download error:', error);
    throw error;
  }
}