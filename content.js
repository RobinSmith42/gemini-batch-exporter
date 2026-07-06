// Gemini Chat Exporter v1.5.4
// Enhanced scroll loading for virtualized chat lists

// Initialize IMMEDIATELY - no waiting for DOM
console.log('🟢 Gemini Chat Exporter v1.5.4 content script loaded');

let batchExportRunning = false;
let exportFormat = 'markdown';

// Set up message listener IMMEDIATELY before anything else
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('📨 Content script received message:', message.action);

  // Handle ping IMMEDIATELY - always respond
  if (message.action === 'ping') {
    console.log('✅ Ping received, sending response');
    sendResponse({ success: true, loaded: true, version: '1.4.3' });
    return true;
  }

  // Handle other actions...
  if (message.format) {
    exportFormat = message.format;
    console.log('📝 Export format set to:', exportFormat);
  }

  try {
    if (message.action === 'exportCurrentChat') {
      exportCurrentChat().then(result => {
        sendResponse(result);
      }).catch(error => {
        sendResponse({ success: false, error: error.message });
      });
      return true;

    } else if (message.action === 'exportAllChats') {
      exportAllChats().then(result => {
        sendResponse(result);
      }).catch(error => {
        sendResponse({ success: false, error: error.message });
      });
      return true;

    } else if (message.action === 'exportAllBatch') {
      console.log('📤 Received exportAllBatch command');
      chrome.storage.local.set({ batchExportInProgress: true, batchPaused: false, exportFormat: exportFormat });
      exportAllChatsBatch();
      sendResponse({ success: true, message: 'Batch export started' });
      return true;

    } else if (message.action === 'resumeBatch') {
      chrome.storage.local.set({ batchPaused: false });
      exportAllChatsBatch().then(result => {
        sendResponse(result);
      }).catch(error => {
        sendResponse({ success: false, error: error.message });
      });
      return true;
    }
  } catch (error) {
    console.error('Content script error:', error);
    sendResponse({ success: false, error: error.message });
    return true;
  }

  return true;
});

// Check for ongoing batch export (async, non-blocking)
setTimeout(() => {
  checkAndResumeBatchExport();
}, 100);

async function checkAndResumeBatchExport() {
  try {
    const data = await chrome.storage.local.get(['batchExportInProgress', 'batchPaused']);
    if (data.batchExportInProgress && !data.batchPaused) {
      console.log('Resuming batch export...');
      await exportAllChatsBatch();
    }
  } catch (e) {
    console.log('Storage not ready yet');
  }
}

async function exportCurrentChat() {
  try {
    chrome.runtime.sendMessage({ action: 'exportProgress', message: 'Analyzing chat structure...' });

    const chatData = await extractCurrentChatData();

    chrome.runtime.sendMessage({ action: 'exportProgress', message: `Downloading as ${exportFormat}...` });

    if (exportFormat === 'markdown') {
      await downloadAsMarkdown([chatData], 'gemini-current-chat');
    } else {
      await downloadAsJSON([chatData], 'gemini-current-chat');
    }

    chrome.runtime.sendMessage({ action: 'exportComplete' });
    return { success: true };

  } catch (error) {
    console.error('Export current chat error:', error);
    chrome.runtime.sendMessage({ action: 'exportError', error: error.message });
    return { success: false, error: error.message };
  }
}

async function exportAllChats() {
  try {
    chrome.runtime.sendMessage({ action: 'exportProgress', message: 'Scanning chat history...' });

    const allChats = await extractAllChatsData();

    chrome.runtime.sendMessage({ action: 'exportProgress', message: `Processing conversations as ${exportFormat}...` });

    if (allChats.length === 0) {
      const currentChat = await extractCurrentChatData();
      if (exportFormat === 'markdown') {
        await downloadAsMarkdown([currentChat], 'gemini-chats');
      } else {
        await downloadAsJSON([currentChat], 'gemini-chats');
      }
    } else {
      if (exportFormat === 'markdown') {
        await downloadAsMarkdown(allChats, 'gemini-all-chats');
      } else {
        await downloadAsJSON(allChats, 'gemini-all-chats');
      }
    }

    chrome.runtime.sendMessage({ action: 'exportComplete' });
    return { success: true };

  } catch (error) {
    console.error('Export all chats error:', error);
    chrome.runtime.sendMessage({ action: 'exportError', error: error.message });
    return { success: false, error: error.message };
  }
}

// ============================================
// IMPROVED MESSAGE LOADING WITH KEYBOARD SCROLLING
// ============================================

async function loadAllMessages() {
  console.log('🔄 Loading all messages by scrolling chat content area...');

  // Find the CHAT CONTENT scroll container (NOT sidebar!)
  const scrollContainer = findMainScrollContainer();

  if (!scrollContainer) {
    console.warn('⚠️ Could not find chat content scroll container, using window/document');
  } else {
    console.log(`✓ Chat scroll container found:`, scrollContainer.tagName, scrollContainer.className);
  }

  // Collect messages
  const allMessages = new Map();

  chrome.runtime.sendMessage({ action: 'exportProgress', message: 'Loading full conversation history...' });

  // ============================================
  // PHASE 1: Collect initial visible messages
  // ============================================
  collectMessages(allMessages);
  console.log(`📊 Initial visible messages: ${allMessages.size}`);

  // ============================================
  // PHASE 2: Scroll DOWN to bottom first (load latest)
  // ============================================
  console.log('⬇️ Phase 1: Scroll to bottom to load latest messages');

  // Press End key to go to bottom
  const endKeyEvent = new KeyboardEvent('keydown', {
    key: 'End',
    code: 'End',
    keyCode: 35,
    which: 35,
    bubbles: true,
    cancelable: true
  });
  document.dispatchEvent(endKeyEvent);

  // Also set scrollTop
  if (scrollContainer) {
    scrollContainer.scrollTop = scrollContainer.scrollHeight;
  }
  window.scrollTo(0, document.body.scrollHeight);

  await new Promise(resolve => setTimeout(resolve, 2000)); // Wait longer
  collectMessages(allMessages);
  console.log(`📊 After scrolling down: ${allMessages.size} messages`);

  // ============================================
  // PHASE 3: Repeat UP scrolling 5 times to ensure history is loaded
  // ============================================
  console.log('⬆️ Phase 2: Scroll UP 5 rounds to load all history');

  for (let round = 1; round <= 5; round++) {
    console.log(`\n🔄 === UP SCROLL ROUND ${round}/5 ===`);

    // Within each round, do multiple Page Up attempts
    for (let attempt = 1; attempt <= 10; attempt++) {
      const prevSize = allMessages.size;

      // Use HOME key to jump to top
      const homeKeyEvent = new KeyboardEvent('keydown', {
        key: 'Home',
        code: 'Home',
        keyCode: 36,
        which: 36,
        bubbles: true,
        cancelable: true
      });
      document.dispatchEvent(homeKeyEvent);

      // Also use Page Up key
      const pageUpKeyEvent = new KeyboardEvent('keydown', {
        key: 'PageUp',
        code: 'PageUp',
        keyCode: 33,
        which: 33,
        bubbles: true,
        cancelable: true
      });
      document.dispatchEvent(pageUpKeyEvent);

      // Set scrollTop = 0 for scrollable container
      if (scrollContainer) {
        scrollContainer.scrollTop = 0;
      }
      window.scrollTo(0, 0);
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;

      // Wait for content to load
      await new Promise(resolve => setTimeout(resolve, 1500)); // Increased wait time

      // Collect messages
      collectMessages(allMessages);
      const newSize = allMessages.size;
      const newMessages = newSize - prevSize;

      console.log(`  Round ${round} Attempt ${attempt}: scrollTop=${scrollContainer?.scrollTop || 'window'}, messages=${newSize} (+${newMessages})`);

      // If we got new messages, continue this round
      if (newMessages > 0) {
        console.log(`  ✅ Found ${newMessages} new messages, continue scrolling up...`);
      }
    }

    // After each round, check how many messages we have
    console.log(`📊 After round ${round}: ${allMessages.size} messages collected`);
    chrome.runtime.sendMessage({
      action: 'exportProgress',
      message: `Loading history... Round ${round}/5: ${allMessages.size} messages`
    });

    // Wait a bit between rounds
    await new Promise(resolve => setTimeout(resolve, 1000));
  }

  console.log(`✅ Completed 5 rounds of up-scrolling. Total messages: ${allMessages.size}`);

  // ============================================
  // PHASE 4: Final sweep from top to bottom
  // ============================================
  console.log('↕️ Phase 3: Final sweep to catch any missed messages');

  // Start at top
  if (scrollContainer) {
    scrollContainer.scrollTop = 0;
  }
  window.scrollTo(0, 0);
  await new Promise(resolve => setTimeout(resolve, 800));

  // Slowly scroll to bottom
  const containerToScroll = scrollContainer || document.body;
  const totalHeight = containerToScroll.scrollHeight || document.body.scrollHeight;
  const viewportHeight = containerToScroll.clientHeight || window.innerHeight;
  const scrollSteps = Math.ceil(totalHeight / viewportHeight);

  console.log(`📊 Final sweep: ${scrollSteps} scroll steps`);

  for (let step = 1; step <= scrollSteps; step++) {
    const scrollPos = step * viewportHeight;
    if (scrollContainer) {
      scrollContainer.scrollTop = scrollPos;
    }
    window.scrollTo(0, scrollPos);
    await new Promise(resolve => setTimeout(resolve, 600));
  }

  // Go to bottom one final time
  const endKey2 = new KeyboardEvent('keydown', { key: 'End', code: 'End', keyCode: 35, bubbles: true });
  document.dispatchEvent(endKey2);
  if (scrollContainer) {
    scrollContainer.scrollTop = scrollContainer.scrollHeight;
  }
  window.scrollTo(0, document.body.scrollHeight);
  await new Promise(resolve => setTimeout(resolve, 800));

  // Final collection
  collectMessages(allMessages);

  console.log(`✅ FINAL: ${allMessages.size} messages collected`);
  chrome.runtime.sendMessage({
    action: 'exportProgress',
    message: `Complete: ${allMessages.size} messages loaded`
  });

  return Array.from(allMessages.values());
}

function findMainScrollContainer() {
  console.log('🔍 Finding chat content scroll container (NOT sidebar)...');

  // Sidebar selectors to EXCLUDE - MUST NOT scroll these (from HTML analysis)
  const sidebarSelectors = [
    // Gemini sidebar containers from HTML analysis
    '.sidenav-with-history-container',
    '.ia-redesign.rail',
    '.overflow-container[data-test-id="overflow-container"]',
    '.gds-sidenav-list',
    '.mat-mdc-nav-list.gds-sidenav-list',
    '.top-action-list-scrollable',
    '.chat-history',
    '.chat-history-list',
    // Generic sidebar selectors
    'nav',
    'aside',
    '[role="navigation"]',
    'nav[role="navigation"]',
    '[data-test-id="chat-history"]',
    '[class*="sidebar"]',
    '[class*="side-nav"]',
    '[class*="history-panel"]',
    '[class*="rail"]'
  ];

  // Check if element is a sidebar
  function isSidebar(el) {
    for (const selector of sidebarSelectors) {
      try {
        if (el.matches(selector) || el.closest(selector)) {
          return true;
        }
      } catch (e) {}
    }
    return false;
  }

  // Priority selectors for chat content scroll container (from HTML analysis)
  const chatContentSelectors = [
    // Primary scroll containers from HTML analysis
    '#chat-history',
    '.chat-history-scroll-container',
    '[chatcontentdimensions]',
    '.chat-container',
    '.main-content',
    '.chat-app',
    // Additional selectors
    'main',
    '.conversation-area',
    '.messages-container',
    '[role="main"]',
    '[role="log"]',
    '[role="feed"]',
    '[class*="conversation"]',
    '[class*="message"]'
  ];

  // Try priority selectors first, EXCLUDING sidebar
  for (const selector of chatContentSelectors) {
    const elements = document.querySelectorAll(selector);
    for (const el of elements) {
      if (isSidebar(el)) continue;
      if (isScrollable(el)) {
        console.log(`✓ Found chat scroll container: ${selector}`);
        console.log(`  Element: ${el.tagName}.${el.className?.substring(0, 50)}`);
        console.log(`  ScrollHeight: ${el.scrollHeight}, ClientHeight: ${el.clientHeight}`);
        return el;
      }
    }
  }

  // Fallback: find scrollable that contains messages
  const allElements = document.querySelectorAll('*');
  let bestContainer = null;
  let bestScore = 0;

  for (const el of allElements) {
    try {
      if (isSidebar(el) || !isScrollable(el)) continue;

      const userQueries = el.querySelectorAll('user-query, USER-QUERY');
      const modelResponses = el.querySelectorAll('model-response, MODEL-RESPONSE');
      const score = userQueries.length + modelResponses.length;

      if (score > bestScore) {
        bestScore = score;
        bestContainer = el;
      }
    } catch (e) {}
  }

  if (bestContainer) {
    console.log(`✓ Found chat scroll container by message count: score=${bestScore}`);
    return bestContainer;
  }

  console.warn('⚠️ No chat scroll container found!');
  return null;
}
    }
    return false;
  }

  // Priority selectors for Gemini's main chat scroll container (NOT sidebar)
  const prioritySelectors = [
    '.chat-history-scroll-container',
    '#chat-history',
    '.chat-history',
    'infinite-scroller',
    '.conversation-container',
    '[role="log"]',
    '[role="feed"]',
    'main',
    'section',
    'article'
  ];

  // Try priority selectors first, but EXCLUDE sidebar
  for (const selector of prioritySelectors) {
    const elements = document.querySelectorAll(selector);
    for (const el of elements) {
      if (el && isScrollable(el) && !isSidebar(el)) {
        console.log(`✓ Found chat content container: ${selector} (NOT sidebar)`);
        return el;
      }
    }
  }

  // Then try to find any scrollable container that is NOT sidebar
  const allElements = document.querySelectorAll('*');
  let bestContainer = null;
  let bestScrollHeight = 0;

  for (const el of allElements) {
    try {
      // Skip if it's a sidebar
      if (isSidebar(el)) {
        continue;
      }

      if (isScrollable(el)) {
        // Prefer containers with larger scroll height (more content)
        // But must NOT be sidebar
        if (el.scrollHeight > bestScrollHeight) {
          bestScrollHeight = el.scrollHeight;
          bestContainer = el;
        }
      }
    } catch (e) {}
  }

  if (bestContainer) {
    console.log(`✓ Found chat content container (fallback) with scrollHeight: ${bestScrollHeight}`);
  } else {
    console.warn('⚠️ Could not find chat content scroll container!');
  }

  return bestContainer;
}

// Real smooth scrolling functions
async function smoothScrollTo(container, targetPosition) {
  const startPosition = container.scrollTop;
  const distance = targetPosition - startPosition;
  const duration = Math.min(Math.abs(distance) / 2, 300); // Max 300ms
  const startTime = performance.now();

  if (Math.abs(distance) < 10) {
    container.scrollTop = targetPosition;
    return;
  }

  function easeOutQuad(t) {
    return t * (2 - t);
  }

  function animateScroll(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const easeProgress = easeOutQuad(progress);

    container.scrollTop = startPosition + distance * easeProgress;

    if (progress < 1) {
      requestAnimationFrame(animateScroll);
    }
  }

  requestAnimationFrame(animateScroll);

  // Wait for animation to complete
  await new Promise(resolve => setTimeout(resolve, duration + 100));
}

async function smoothScrollBy(container, delta) {
  const targetPosition = container.scrollTop + delta;
  await smoothScrollTo(container, Math.max(0, Math.min(container.scrollHeight, targetPosition)));
}

function isScrollable(el) {
  try {
    const style = window.getComputedStyle(el);
    const overflowY = style.overflowY;
    const overflow = style.overflow;

    return (overflowY === 'auto' || overflowY === 'scroll' || overflow === 'auto' || overflow === 'scroll')
           && el.scrollHeight > el.clientHeight + 50;
  } catch (e) {
    return false;
  }
}

function collectMessages(messageMap) {
  // Collect messages in DOM order - this preserves the conversation sequence
  // User query followed by model response, in order

  // Find all user queries and model responses in DOM order
  const allElements = document.querySelectorAll('user-query, USER-QUERY, model-response, MODEL-RESPONSE');

  let lastIndex = messageMap.size; // Track insertion order

  allElements.forEach((el, domIndex) => {
    const tagName = el.tagName?.toLowerCase();
    const isUserQuery = tagName === 'user-query';
    const isModelResponse = tagName === 'model-response';

    if (!isUserQuery && !isModelResponse) return;

    // Extract content
    let content = '';

    if (isUserQuery) {
      // Extract user query text
      const queryTextElements = el.querySelectorAll('.query-text-line, .query-text, p');
      const seenTexts = new Set();

      queryTextElements.forEach(textEl => {
        const text = textEl.textContent?.trim();
        if (text && !text.includes('Opens in a new window') && !seenTexts.has(text)) {
          seenTexts.add(text);
          content += text + ' ';
        }
      });

      // Fallback
      if (!content.trim()) {
        content = el.textContent?.trim() || '';
      }

      content = content.trim().replace(/\s+/g, ' ');

      if (content && content.length > 5) {
        const key = `order_${lastIndex}_user`;
        messageMap.set(key, {
          role: 'user',
          content: content,
          timestamp: new Date().toISOString(),
          domIndex: domIndex,
          word_count: content.split(/\s+/).length
        });
        lastIndex++;
      }
    } else if (isModelResponse) {
      // Extract model response text
      const messageContent = el.querySelector('message-content, MESSAGE-CONTENT');
      const markdownDiv = messageContent?.querySelector('.markdown');

      if (markdownDiv) {
        const processedElements = new Set();

        // Extract paragraphs
        const paragraphs = markdownDiv.querySelectorAll('p');
        paragraphs.forEach(p => {
          const text = p.textContent?.trim();
          if (text && text.length > 5 && !processedElements.has(text)) {
            processedElements.add(text);
            content += text + '\n\n';
          }
        });

        // Extract list items
        const listItems = markdownDiv.querySelectorAll('li');
        if (listItems.length > 0) {
          content += '\n';
          listItems.forEach(li => {
            const text = li.textContent?.trim();
            if (text && text.length > 5 && !processedElements.has(text)) {
              processedElements.add(text);
              content += '• ' + text + '\n';
            }
          });
        }

        // Clean up
        content = content
          .replace(/\*\*(.*?)\*\*/g, '$1')
          .replace(/\n\n+/g, '\n\n')
          .replace(/Analysis\s*Analysis/gi, 'Analysis')
          .replace(/Read documents\s*/gi, '')
          .replace(/Response finalized\s*/gi, '')
          .trim();
      }

      // Fallback
      if (!content || content.length < 20) {
        content = el.textContent?.trim() || '';
        content = content.replace(/\s+/g, ' ').trim();
      }

      if (content && content.length > 20) {
        const key = `order_${lastIndex}_assistant`;
        messageMap.set(key, {
          role: 'assistant',
          content: content,
          timestamp: new Date().toISOString(),
          domIndex: domIndex,
          word_count: content.split(/\s+/).length
        });
        lastIndex++;
      }
    }
  });

  console.log(`📊 collectMessages: Found ${allElements.length} elements, ${messageMap.size} messages in map`);
}

function extractMessageFromElement(el) {
  try {
    const tagName = el.tagName?.toLowerCase();
    const className = el.className ? String(el.className) : '';

    // Determine role based on element type
    let role = 'unknown';
    if (tagName === 'user-query' || tagName === 'user-query' ||
        className.includes('user') || className.includes('query')) {
      role = 'user';
    } else if (tagName === 'model-response' || tagName === 'model-response' ||
               className.includes('model') || className.includes('response')) {
      role = 'assistant';
    }

    // Extract content
    let content = '';

    // Try multiple content extraction methods
    const textSelectors = ['.query-text-line', '.query-text', '.markdown', 'p', 'span', 'div'];
    for (const sel of textSelectors) {
      const textEl = el.querySelector(sel);
      if (textEl && textEl.textContent) {
        content = textEl.textContent.trim();
        if (content.length > 5) break;
      }
    }

    // Fallback to direct text
    if (!content || content.length < 5) {
      content = el.textContent?.trim() || '';
    }

    // Clean up content
    content = content
      .replace(/\s+/g, ' ')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .substring(0, 50000); // Limit size

    if (role === 'unknown' && content.length > 0) {
      // Try to infer role from content patterns
      if (content.includes('You said') || content.length < 200) {
        role = 'user';
      } else if (content.length > 200) {
        role = 'assistant';
      }
    }

    return {
      role: role,
      content: content,
      timestamp: new Date().toISOString(),
      element_type: tagName
    };
  } catch (e) {
    return null;
  }
}

async function extractCurrentChatData() {
  console.log('Extracting current chat data with progressive scroll loading...');

  // Load all messages by scrolling
  const messagesMap = await loadAllMessages();
  console.log(`📊 Total messages collected: ${messagesMap.length}`);

  // Sort messages by their order key to maintain conversation sequence
  // The key format is "order_X_role" where X is the insertion order
  const sortedMessages = messagesMap.sort((a, b) => {
    // Extract order number from the key or use domIndex
    const aOrder = a.domIndex || 0;
    const bOrder = b.domIndex || 0;
    return aOrder - bOrder;
  });

  // Remove duplicate consecutive messages (same role appearing twice)
  const dedupedMessages = [];
  for (let i = 0; i < sortedMessages.length; i++) {
    const current = sortedMessages[i];
    const prev = dedupedMessages.length > 0 ? dedupedMessages[dedupedMessages.length - 1] : null;

    // Skip if same role as previous and similar content
    if (prev && prev.role === current.role) {
      // Check if content is very similar (more than 80% match)
      const similarity = calculateSimilarity(prev.content, current.content);
      if (similarity > 0.8) {
        console.log(`Skipping duplicate message: ${current.role} (${similarity.toFixed(2)} similar)`);
        continue;
      }
    }

    dedupedMessages.push(current);
  }

  console.log(`📊 After dedup: ${dedupedMessages.length} messages`);

  // Get page title
  let title = document.title || 'Gemini Chat';
  if (title.includes('Gemini')) {
    title = title.replace(/\s*[-–—]\s*Gemini.*$/, '').trim() || 'Gemini Chat';
  }

  const chatData = {
    id: 'current-chat-' + Date.now(),
    title: title,
    timestamp: new Date().toISOString(),
    url: window.location.href,
    messageCount: dedupedMessages.length,
    messages: dedupedMessages.map((m, i) => ({
      role: m.role,
      content: m.content,
      timestamp: m.timestamp,
      index: i,
      word_count: m.word_count || m.content.split(/\s+/).length
    }))
  };

  console.log('Final extracted chat data:', chatData);
  return chatData;
}

// Helper function to calculate text similarity
function calculateSimilarity(text1, text2) {
  if (!text1 || !text2) return 0;

  const words1 = text1.toLowerCase().split(/\s+/).slice(0, 20);
  const words2 = text2.toLowerCase().split(/\s+/).slice(0, 20);

  const set1 = new Set(words1);
  const set2 = new Set(words2);

  const intersection = [...set1].filter(w => set2.has(w)).length;
  const union = set1.size + set2.size - intersection;

  return union > 0 ? intersection / union : 0;
}

async function extractAllChatsData() {
  console.log('Extracting all chats data...');

  const allChats = [];

  const sidebarSelectors = [
    '[data-test-id="chat-history"]',
    'nav[role="navigation"]',
    '.chat-history',
    'aside',
    '[role="navigation"]',
    'nav'
  ];

  let sidebar = null;
  for (const selector of sidebarSelectors) {
    sidebar = document.querySelector(selector);
    if (sidebar) {
      console.log('Found sidebar with selector:', selector);
      break;
    }
  }

  if (sidebar) {
    const chatLinks = Array.from(sidebar.querySelectorAll('a, button, div[role="button"]'));

    chatLinks.forEach((link, index) => {
      const title = link.textContent?.trim();
      if (title && title.length > 0 && !title.match(/^(New|Start|Menu|Settings)/i)) {
        allChats.push({
          id: 'sidebar-chat-' + index,
          title: title,
          timestamp: new Date().toISOString(),
          url: link.href || window.location.href,
          type: 'sidebar_reference',
          messages: []
        });
      }
    });
  }

  try {
    const currentChat = await extractCurrentChatData();
    currentChat.type = 'full_conversation';
    allChats.unshift(currentChat);
  } catch (error) {
    console.warn('Could not extract current chat:', error);
  }

  console.log(`Extracted ${allChats.length} total chats`);
  return allChats;
}

async function downloadAsJSON(data, filename) {
  return new Promise((resolve, reject) => {
    try {
      const exportData = {
        export_info: {
          timestamp: new Date().toISOString(),
          source: 'Gemini Chat Exporter v1.5.4',
          total_chats: data.length,
          total_messages: data.reduce((sum, chat) => sum + (chat.messages?.length || 0), 0)
        },
        chats: data
      };

      const jsonString = JSON.stringify(exportData, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);

      const fullFilename = `gemini-export-${filename}-${new Date().toISOString().split('T')[0]}.json`;
      console.log('📥 Downloading JSON:', fullFilename);

      // Try Chrome downloads API first
      if (typeof chrome !== 'undefined' && chrome.downloads) {
        chrome.downloads.download({
          url: url,
          filename: fullFilename,
          saveAs: false
        }, (downloadId) => {
          if (chrome.runtime.lastError) {
            console.error('Chrome download failed:', chrome.runtime.lastError);
            // Fallback to a.click method
            fallbackDownload(url, fullFilename, resolve, reject);
          } else {
            console.log('✅ Download started with ID:', downloadId);
            setTimeout(() => {
              URL.revokeObjectURL(url);
              resolve();
            }, 500);
          }
        });
      } else {
        // Fallback for non-Chrome environments
        fallbackDownload(url, fullFilename, resolve, reject);
      }

    } catch (error) {
      console.error('Download error:', error);
      reject(error);
    }
  });
}

function fallbackDownload(url, filename, resolve, reject) {
  try {
    console.log('📥 Using fallback download method');

    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    a.target = '_blank';

    document.body.appendChild(a);

    // Simulate click
    const event = new MouseEvent('click', {
      view: window,
      bubbles: true,
      cancelable: true
    });
    a.dispatchEvent(event);

    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      console.log('✅ Fallback download completed');
      resolve();
    }, 1000);
  } catch (error) {
    console.error('Fallback download error:', error);
    reject(error);
  }
}

// ============================================
// MARKDOWN EXPORT FUNCTION
// ============================================

async function downloadAsMarkdown(data, filename) {
  return new Promise((resolve, reject) => {
    try {
      let markdownContent = '';

      // Add header
      markdownContent += `# Gemini Chat Export\n\n`;
      markdownContent += `> **Exported:** ${new Date().toLocaleString()}\n`;
      markdownContent += `> **Total Chats:** ${data.length}\n`;
      markdownContent += `> **Total Messages:** ${data.reduce((sum, chat) => sum + (chat.messages?.length || 0), 0)}\n`;
      markdownContent += `> **Source:** Gemini Chat Exporter v1.5.4\n\n`;
      markdownContent += `---\n\n`;

      // Process each chat
      data.forEach((chat, chatIndex) => {
        markdownContent += `## Chat ${chatIndex + 1}: ${chat.title || 'Untitled'}\n\n`;

        if (chat.url) {
          markdownContent += `**URL:** [${chat.url}](${chat.url})\n\n`;
        }

        if (chat.timestamp) {
          markdownContent += `**Date:** ${new Date(chat.timestamp).toLocaleString()}\n\n`;
        }

        markdownContent += `**Messages:** ${chat.messages?.length || 0}\n\n`;
        markdownContent += `---\n\n`;

        // Process messages
        if (chat.messages && chat.messages.length > 0) {
          chat.messages.forEach((message, msgIndex) => {
            const role = message.role === 'user' ? '👤 **User**' : '🤖 **Gemini**';

            markdownContent += `### ${role}\n\n`;

            // Format content
            let content = message.content || '';

            // Clean up content for markdown
            content = content
              .replace(/\n{3,}/g, '\n\n')
              .trim();

            markdownContent += `${content}\n\n`;

            // Add separator between messages
            if (msgIndex < chat.messages.length - 1) {
              markdownContent += `---\n\n`;
            }
          });
        } else {
          markdownContent += `*No messages in this chat*\n\n`;
        }

        // Add separator between chats
        if (chatIndex < data.length - 1) {
          markdownContent += `\n---\n\n---\n\n`;
        }
      });

      // Add footer
      markdownContent += `\n---\n\n`;
      markdownContent += `*Exported with Gemini Chat Exporter v1.5.4*\n`;

      const blob = new Blob([markdownContent], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);

      const fullFilename = `gemini-export-${filename}-${new Date().toISOString().split('T')[0]}.md`;
      console.log('📥 Downloading Markdown:', fullFilename);

      // Try Chrome downloads API first
      if (typeof chrome !== 'undefined' && chrome.downloads) {
        chrome.downloads.download({
          url: url,
          filename: fullFilename,
          saveAs: false
        }, (downloadId) => {
          if (chrome.runtime.lastError) {
            console.error('Chrome download failed:', chrome.runtime.lastError);
            // Fallback to a.click method
            fallbackDownload(url, fullFilename, resolve, reject);
          } else {
            console.log('✅ Download started with ID:', downloadId);
            setTimeout(() => {
              URL.revokeObjectURL(url);
              resolve();
            }, 500);
          }
        });
      } else {
        // Fallback for non-Chrome environments
        fallbackDownload(url, fullFilename, resolve, reject);
      }

    } catch (error) {
      console.error('Download error:', error);
      reject(error);
    }
  });
}

console.log('Gemini Chat Exporter v1.5.4 loaded - Progressive scroll + Markdown export support');

// ============================================
// BATCH EXPORT FUNCTIONS
// ============================================

async function getChatListFromSidebar() {
  console.log('🔍 Getting chat list from sidebar...');
  console.log('📊 Current page URL:', window.location.href);

  const sidebarSelectors = [
    'nav[role="navigation"]',
    '[data-test-id="chat-history"]',
    '.chat-history',
    'aside',
    '[role="navigation"]',
    'nav',
    'div[role="navigation"]',
    '[class*="sidebar"]',
    '[class*="history"]',
    '[class*="nav"]'
  ];

  let sidebar = null;
  for (const selector of sidebarSelectors) {
    try {
      sidebar = document.querySelector(selector);
      if (sidebar) {
        console.log('✅ Found sidebar with selector:', selector);
        break;
      }
    } catch (e) {}
  }

  if (!sidebar) {
    console.error('❌ Could not find sidebar');
    const allLinks = document.querySelectorAll('a, button');
    // Only accept links with valid Gemini URLs
    const possibleChatLinks = Array.from(allLinks).filter(link => {
      const href = link.href || '';
      return href.includes('gemini.google.com') &&
             (href.includes('/app/') || href.includes('/chat/'));
    });

    if (possibleChatLinks.length > 0) {
      return possibleChatLinks.map((item) => {
        const href = item.href;
        const title = item.textContent?.trim() || 'Untitled';
        // Extract REAL ID from URL
        const chatId = href.match(/\/app\/([^/?]+)/)?.[1] ||
                       href.match(/\/chat\/([^/?]+)/)?.[1];
        // Ensure full Gemini URL
        const fullUrl = href.startsWith('https://gemini.google.com') ? href :
                        `https://gemini.google.com/app/${chatId}`;
        return {
          id: chatId,
          title: title.substring(0, 100),
          url: fullUrl,
          element: item
        };
      }).filter(chat => chat.id && chat.url && chat.title.length > 3);
    }
    return [];
  }

  await scrollSidebarToLoadAll(sidebar);

  // Only select items with valid /app/ URLs (exclude buttons without valid href)
  const chatItems = sidebar.querySelectorAll('a[href*="/app/"], a[href*="/chat/"]');
  console.log(`📋 Found ${chatItems.length} chat links with valid URLs in sidebar`);

  const chatList = [];
  chatItems.forEach((item) => {
    const href = item.href || '';
    const titleElement = item.querySelector('[class*="title"], span, div');
    const title = titleElement?.textContent?.trim() || item.textContent?.trim() || 'Untitled';

    // Extract REAL chat ID from URL - must match /app/xxx or /chat/xxx
    const chatId = href.match(/\/app\/([^/?]+)/)?.[1] ||
                   href.match(/\/chat\/([^/?]+)/)?.[1];

    // Validate URL - must be a valid Gemini URL with chat ID
    const isValidUrl = href.includes('gemini.google.com') &&
                       (href.includes('/app/') || href.includes('/chat/')) &&
                       chatId;

    // Only add if we have a valid Gemini URL with real chatId
    if (isValidUrl && title.length > 0 && !title.match(/^(New|Start|Menu|Settings|Recent|Home)$/i)) {
      // Construct proper full URL
      const fullUrl = href.startsWith('http') ? href : `https://gemini.google.com/app/${chatId}`;

      chatList.push({
        id: chatId,
        title: title.substring(0, 100),
        url: fullUrl,
        element: item
      });
      console.log(`✓ Chat: "${title.substring(0, 30)}" -> ${chatId} (${fullUrl})`);
    } else {
      console.log(`✗ Skipped: "${title.substring(0, 30)}" - Invalid URL or missing chatId`);
    }
  });

  console.log(`📊 Final chat list: ${chatList.length} chats (all with valid Gemini URLs)`);
  return chatList;
}

async function scrollSidebarToLoadAll(sidebar) {
  console.log('🔄 Scrolling sidebar to load all chats...');

  // Phase 1: Scroll DOWN multiple rounds to load all chats
  let lastItemCount = 0;
  let totalItemsFound = 0;
  const maxRounds = 10; // 10 rounds of down-scrolling

  console.log('⬇️ Phase 1: Scroll sidebar DOWN in multiple rounds');

  for (let round = 1; round <= maxRounds; round++) {
    console.log(`\n🔄 === SIDEBAR SCROLL ROUND ${round}/${maxRounds} ===`);

    // Within each round, scroll down multiple times
    for (let attempt = 1; attempt <= 5; attempt++) {
      const prevCount = sidebar.querySelectorAll('a[href*="/app/"], a[href*="/chat/"]').length;

      // Scroll to bottom
      sidebar.scrollTop = sidebar.scrollHeight;
      await new Promise(resolve => setTimeout(resolve, 800)); // Longer wait

      const currentCount = sidebar.querySelectorAll('a[href*="/app/"], a[href*="/chat/"]').length;
      const newItems = currentCount - prevCount;

      console.log(`  Round ${round} Attempt ${attempt}: scrollTop=${sidebar.scrollTop}/${sidebar.scrollHeight}, items=${currentCount} (+${newItems})`);

      // Update total
      if (currentCount > totalItemsFound) {
        totalItemsFound = currentCount;
      }
    }

    // Check progress after each round
    console.log(`📊 After round ${round}: ${totalItemsFound} chat links found`);

    // If no new items in last round, we might be done
    if (lastItemCount === totalItemsFound && round > 3) {
      console.log('✅ Sidebar reached bottom - no new chats loading');
      break;
    }
    lastItemCount = totalItemsFound;
  }

  console.log(`📊 Sidebar: Found ${totalItemsFound} total chat links after all scrolling`);

  // Phase 2: Scroll back to top for clean state
  console.log('⬆️ Phase 2: Scroll sidebar back to top');
  sidebar.scrollTop = 0;
  await new Promise(resolve => setTimeout(resolve, 500));

  console.log('✅ Sidebar scroll complete');
}

async function exportAllChatsBatch() {
  console.log('🚀 Starting batch export...');
  batchExportRunning = true;

  // Get format from storage or use current setting
  const storageData = await chrome.storage.local.get(['exportedChatIds', 'exportFormat']);
  const format = storageData.exportFormat || exportFormat || 'markdown';
  console.log(`📝 Batch export format: ${format}`);

  try {
    chrome.runtime.sendMessage({ action: 'exportProgress', message: 'Scanning sidebar for chats...' });
    const chatList = await getChatListFromSidebar();
    console.log(`📋 Found ${chatList.length} chats in sidebar`);

    if (chatList.length === 0) {
      chrome.runtime.sendMessage({
        action: 'batchError',
        error: 'No chats found in sidebar.'
      });
      return { success: false, error: 'No chats found' };
    }

    const exportedIds = storageData.exportedChatIds || [];
    const pendingChats = chatList.filter(chat => !exportedIds.includes(chat.id));

    if (pendingChats.length === 0) {
      chrome.runtime.sendMessage({ action: 'batchComplete', total: exportedIds.length });
      return { success: true };
    }

    for (let i = 0; i < pendingChats.length; i++) {
      const { batchPaused } = await chrome.storage.local.get(['batchPaused']);
      if (batchPaused) {
        batchExportRunning = false;
        return { success: false, paused: true };
      }

      const chat = pendingChats[i];
      console.log(`Exporting ${i + 1}/${pendingChats.length}: ${chat.title}`);

      try {
        // Click the chat link in sidebar (stay within same session/tab)
        console.log(`📍 Opening chat: ${chat.title} (ID: ${chat.id})`);

        if (chat.element) {
          // Click to open the chat (keeps session intact)
          chat.element.click();
        } else {
          // Only use URL navigation if element not available
          // Use relative URL to avoid "Choose an account" redirect
          const relativeUrl = `/app/${chat.id}`;
          console.log(`📍 Using relative URL: ${relativeUrl}`);
          window.location.href = relativeUrl;
        }

        // Wait for page to start loading
        await new Promise(resolve => setTimeout(resolve, 2000));

        // Wait for chat content to appear
        console.log('⏳ Waiting for chat content to load...');
        const loaded = await waitForChatToLoad();

        if (!loaded) {
          console.warn('⚠️ Chat content not loaded, waiting more...');
          await new Promise(resolve => setTimeout(resolve, 3000));
        }

        // Additional wait for any dynamic content to stabilize
        await new Promise(resolve => setTimeout(resolve, 2000));

        console.log('✅ Chat page loaded, starting extraction...');

        const chatData = await extractCurrentChatData();
        await downloadSingleChat(chatData, chat.id, format);

        exportedIds.push(chat.id);
        await chrome.storage.local.set({ exportedChatIds: exportedIds });

        chrome.runtime.sendMessage({
          action: 'batchProgress',
          current: exportedIds.length,
          total: chatList.length,
          currentTitle: chat.title
        });

        // Wait before next chat
        await new Promise(resolve => setTimeout(resolve, 1500));

      } catch (error) {
        console.error(`Error exporting chat ${chat.id}:`, error);
        chrome.runtime.sendMessage({
          action: 'batchError',
          index: i + 1,
          error: error.message
        });
        continue;
      }
    }

    chrome.storage.local.remove(['batchExportInProgress', 'batchPaused']);
    chrome.runtime.sendMessage({ action: 'batchComplete', total: exportedIds.length });
    batchExportRunning = false;
    return { success: true };

  } catch (error) {
    console.error('Batch export error:', error);
    chrome.runtime.sendMessage({ action: 'batchError', error: error.message });
    batchExportRunning = false;
    return { success: false, error: error.message };
  }
}

async function waitForChatToLoad() {
  const maxWait = 15000;
  const startTime = Date.now();

  while (Date.now() - startTime < maxWait) {
    const userQueries = document.querySelectorAll('user-query, USER-QUERY, [class*="query"]');
    const modelResponses = document.querySelectorAll('model-response, MODEL-RESPONSE, [class*="response"]');
    if (userQueries.length > 0 || modelResponses.length > 0) {
      return true;
    }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  return false;
}

async function downloadSingleChat(chatData, chatId, format = 'markdown') {
  try {
    let content = '';
    let mimeType = '';
    let filename = '';

    if (format === 'markdown') {
      // Generate markdown content
      content += `# ${chatData.title || 'Gemini Chat'}\n\n`;
      content += `> **Chat ID:** ${chatId}\n`;
      content += `> **Exported:** ${new Date().toLocaleString()}\n`;
      content += `> **Messages:** ${chatData.messages?.length || 0}\n`;
      content += `> **URL:** [${chatData.url}](${chatData.url})\n\n`;
      content += `---\n\n`;

      if (chatData.messages && chatData.messages.length > 0) {
        chatData.messages.forEach((message, msgIndex) => {
          const role = message.role === 'user' ? '👤 **User**' : '🤖 **Gemini**';

          content += `## ${role}\n\n`;

          let msgContent = message.content || '';
          msgContent = msgContent
            .replace(/\n{3,}/g, '\n\n')
            .trim();

          content += `${msgContent}\n\n`;

          if (msgIndex < chatData.messages.length - 1) {
            content += `---\n\n`;
          }
        });
      } else {
        content += `*No messages in this chat*\n\n`;
      }

      content += `\n---\n\n`;
      content += `*Exported with Gemini Chat Exporter v1.5.4*\n`;

      mimeType = 'text/markdown;charset=utf-8';
      filename = `gemini-export-gemini-chat-${chatId}-${new Date().toISOString().split('T')[0]}.md`;
    } else {
      // JSON format
      const exportData = {
        export_info: {
          timestamp: new Date().toISOString(),
          source: 'Gemini Chat Exporter v1.5.4',
          chat_id: chatId
        },
        chat: chatData
      };

      content = JSON.stringify(exportData, null, 2);
      mimeType = 'application/json';
      filename = `gemini-export-gemini-chat-${chatId}-${new Date().toISOString().split('T')[0]}.json`;
    }

    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);

    console.log('📥 Downloading single chat:', filename);

    // Use Chrome downloads API
    return new Promise((resolve, reject) => {
      if (typeof chrome !== 'undefined' && chrome.downloads) {
        chrome.downloads.download({
          url: url,
          filename: filename,
          saveAs: false
        }, (downloadId) => {
          if (chrome.runtime.lastError) {
            console.error('Chrome download failed:', chrome.runtime.lastError);
            fallbackDownload(url, filename, resolve, reject);
          } else {
            console.log('✅ Single chat download started with ID:', downloadId);
            setTimeout(() => {
              URL.revokeObjectURL(url);
              resolve();
            }, 500);
          }
        });
      } else {
        fallbackDownload(url, filename, resolve, reject);
      }
    });
  } catch (error) {
    console.error('Download single chat error:', error);
    throw error;
  }
}