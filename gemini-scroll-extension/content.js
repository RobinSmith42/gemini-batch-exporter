// Gemini Scroll Tester Extension - Content Script
// 测试 Gemini 页面的各种滚动方法，支持断点续传

console.log('🟢 Gemini Chat Exporter v1.0.5 loaded');

// ============================================
// 全局变量 - 导出进度状态
// ============================================

let exportState = {
  titles: [],           // 所有会话标题列表
  currentIndex: 0,      // 当前正在处理的索引
  exportedUrls: [],     // 已导出的会话 URL
  isRunning: false      // 是否正在导出
};

// ============================================
// 悬浮面板 - 实时显示导出进度
// ============================================

let floatingPanel = null;

async function loadSettings() {
  try {
    const stored = await chrome.storage.local.get(['geminiExportSettings']);
    return stored.geminiExportSettings || { format: 'markdown', enablePanel: true };
  } catch (e) {
    return { format: 'markdown', enablePanel: true };
  }
}

async function createFloatingPanel() {
  const settings = await loadSettings();

  if (!settings.enablePanel) {
    return;
  }

  // 如果已存在，不重复创建
  if (floatingPanel) {
    return;
  }

  // 创建悬浮面板
  floatingPanel = document.createElement('div');
  floatingPanel.id = 'gemini-export-panel';
  floatingPanel.style.cssText = `
    position: fixed;
    top: 20px;
    right: 20px;
    width: 350px;
    max-height: 500px;
    background: #ffffff;
    border: 2px solid #9c27b0;
    border-radius: 8px;
    box-shadow: 0 4px 12px rgba(0,0,0,0.3);
    z-index: 99999;
    padding: 15px;
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    overflow-y: auto;
  `;

  // 创建标题
  const title = document.createElement('div');
  title.style.cssText = `
    font-size: 16px;
    font-weight: 600;
    color: #9c27b0;
    margin-bottom: 10px;
    display: flex;
    justify-content: space-between;
    align-items: center;
  `;
  title.innerHTML = `
    <span>📤 Gemini Export Progress</span>
    <button id="close-panel-btn" style="
      background: none;
      border: none;
      color: #999;
      font-size: 20px;
      cursor: pointer;
      padding: 0;
      margin-left: 10px;
    ">×</button>
  `;

  // 创建内容区域
  const content = document.createElement('div');
  content.id = 'gemini-panel-content';
  content.style.cssText = `
    font-size: 13px;
    color: #333;
  `;
  content.innerHTML = '<div style="color: #999; padding: 10px 0;">等待开始导出...</div>';

  floatingPanel.appendChild(title);
  floatingPanel.appendChild(content);
  document.body.appendChild(floatingPanel);

  // 关闭按钮
  document.getElementById('close-panel-btn').addEventListener('click', () => {
    if (floatingPanel) {
      floatingPanel.style.display = 'none';
    }
  });

  console.log('✅ Floating panel created');

  // 加载已导出记录并显示
  updateFloatingPanel();
}

async function updateFloatingPanel(currentIndex = null, total = null, currentTitle = null) {
  if (!floatingPanel) {
    return;
  }

  const content = document.getElementById('gemini-panel-content');
  if (!content) {
    return;
  }

  try {
    // 加载已导出记录
    const stored = await chrome.storage.local.get(['geminiExportRecords', 'geminiExportPaused']);
    const records = stored.geminiExportRecords || [];
    const paused = stored.geminiExportPaused || false;

    let html = '';

    if (paused) {
      html += `<div style="background: #fff3cd; padding: 8px; border-radius: 4px; margin-bottom: 10px; border: 1px solid #ffc107;">
        ⏸ 导出已暂停
      </div>`;
    }

    if (currentIndex !== null && total !== null) {
      // 显示当前进度
      html += `<div style="background: #e8f5e9; padding: 8px; border-radius: 4px; margin-bottom: 10px; border: 1px solid #c8e6c9;">
        <div style="font-weight: 600; color: #2e7d32;">🔄 正在导出: ${currentIndex + 1}/${total}</div>
        ${currentTitle ? `<div style="color: #555; margin-top: 4px;">${currentTitle.substring(0, 40)}</div>` : ''}
      </div>`;
    }

    // 显示已导出记录
    html += `<div style="font-weight: 600; margin-bottom: 6px; color: #1976d2;">✅ 已导出: ${records.length} 个会话</div>`;

    if (records.length > 0) {
      html += `<div style="max-height: 250px; overflow-y: auto; border: 1px solid #ddd; border-radius: 4px; background: #f9f9f9;">`;

      // 只显示最近的10条
      const recentRecords = records.slice(-10).reverse();
      recentRecords.forEach((record, index) => {
        html += `<div style="padding: 6px 10px; border-bottom: 1px solid #eee;">
          <span style="color: #666; font-size: 11px;">#${records.length - index}</span>
          <span style="margin-left: 8px;">${record.title?.substring(0, 30) || 'Unknown'}</span>
          <span style="color: #999; font-size: 11px; margin-left: 8px;">${record.messageCount || 0}条</span>
        </div>`;
      });

      if (records.length > 10) {
        html += `<div style="padding: 6px 10px; text-align: center; color: #999; font-size: 11px;">
          ... 更早的 ${records.length - 10} 个会话
        </div>`;
      }

      html += '</div>';
    }

    content.innerHTML = html;

  } catch (e) {
    console.error('Failed to update floating panel:', e);
  }
}

// 监听 storage 变化，自动更新面板
chrome.storage.onChanged.addListener((changes, namespace) => {
  if (namespace === 'local') {
    if (changes.geminiExportRecords || changes.geminiExportPaused) {
      updateFloatingPanel();
    }
  }
});

// ============================================
// 辅助函数
// ============================================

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

function getContainerInfo(container) {
  if (!container) {
    return { error: '容器未找到' };
  }

  return {
    tagName: container.tagName,
    className: container.className?.substring(0, 100),
    id: container.id,
    scrollHeight: container.scrollHeight,
    clientHeight: container.clientHeight,
    scrollTop: container.scrollTop,
    scrollable: isScrollable(container),
    overflowY: window.getComputedStyle(container).overflowY
  };
}

async function detectScrollSuccess(container, beforePosition, timeout = 1000) {
  return new Promise((resolve) => {
    setTimeout(() => {
      const currentPosition = container?.scrollTop || 0;
      const positionChanged = Math.abs(currentPosition - beforePosition) > 10;

      resolve({
        success: positionChanged,
        before: beforePosition,
        after: currentPosition,
        delta: currentPosition - beforePosition,
        message: positionChanged ?
          `✅ 成功滚动 ${Math.abs(currentPosition - beforePosition)}px` :
          `❌ 滚动失败，位置未改变`
      });
    }, timeout);
  });
}

// ============================================
// 查找滚动容器
// ============================================

function findSidebarContainer() {
  console.log('🔍 Looking for sidebar container...');

  const selectors = [
    'nav[role="navigation"]',
    '[data-test-id="chat-history"]',
    '.chat-history',
    'aside',
    '[class*="sidebar"]',
    '[class*="history"]',
    'nav'
  ];

  for (const selector of selectors) {
    try {
      const el = document.querySelector(selector);
      if (el && isScrollable(el)) {
        console.log(`✓ Found sidebar: ${selector}`);
        return el;
      }
    } catch (e) {}
  }

  // Fallback: 查找包含聊天链接的可滚动元素
  const all = document.querySelectorAll('*');
  for (const el of all) {
    try {
      if (isScrollable(el) && el.querySelector('a[href*="/app/"]')) {
        console.log('✓ Found sidebar (fallback)');
        return el;
      }
    } catch (e) {}
  }

  console.warn('⚠️ Sidebar container not found');
  return null;
}

function findChatContainer() {
  console.log('🔍 Looking for chat container...');

  const selectors = [
    '.chat-history-scroll-container',
    '#chat-history',
    '[chatcontentdimensions]',
    'main',
    '[role="log"]',
    '[role="feed"]',
    '.conversation-container'
  ];

  for (const selector of selectors) {
    try {
      const el = document.querySelector(selector);
      if (el && isScrollable(el)) {
        console.log(`✓ Found chat: ${selector}`);
        return el;
      }
    } catch (e) {}
  }

  // Fallback: 查找包含消息的可滚动元素
  const all = document.querySelectorAll('*');
  let bestContainer = null;
  let bestScore = 0;

  for (const el of all) {
    try {
      if (isScrollable(el)) {
        const userQueries = el.querySelectorAll('user-query, USER-QUERY');
        const modelResponses = el.querySelectorAll('model-response, MODEL-RESPONSE');
        const score = userQueries.length + modelResponses.length;
        if (score > bestScore) {
          bestScore = score;
          bestContainer = el;
        }
      }
    } catch (e) {}
  }

  if (bestContainer) {
    console.log(`✓ Found chat (fallback) with score ${bestScore}`);
  } else {
    console.warn('⚠️ Chat container not found');
  }

  return bestContainer;
}

// ============================================
// Sidebar 滚动方法
// ============================================

async function sidebar_scrollTop_down() {
  console.log('🧪 Testing Sidebar Method 1: scrollTop (scroll down)');
  const sidebar = findSidebarContainer();

  if (!sidebar) {
    return { success: false, message: '❌ 未找到侧边栏容器' };
  }

  const before = sidebar.scrollTop;
  sidebar.scrollTop = sidebar.scrollHeight;

  const result = await detectScrollSuccess(sidebar, before);
  console.log(`📊 Result: ${result.message}`);

  return {
    container: getContainerInfo(sidebar),
    ...result
  };
}

async function sidebar_scrollTop_up() {
  console.log('🧪 Testing Sidebar Method 1b: scrollTop (scroll up)');
  const sidebar = findSidebarContainer();

  if (!sidebar) {
    return { success: false, message: '❌ 未找到侧边栏容器' };
  }

  const before = sidebar.scrollTop;
  sidebar.scrollTop = 0;

  const result = await detectScrollSuccess(sidebar, before);
  console.log(`📊 Result: ${result.message}`);

  return {
    container: getContainerInfo(sidebar),
    ...result
  };
}

async function sidebar_scrollIntoView() {
  console.log('🧪 Testing Sidebar Method 2: scrollIntoView');
  const sidebar = findSidebarContainer();

  if (!sidebar) {
    return { success: false, message: '❌ 未找到侧边栏容器' };
  }

  const before = sidebar.scrollTop;
  const lastItem = sidebar.querySelector('a:last-child') || sidebar.lastElementChild;

  if (lastItem) {
    lastItem.scrollIntoView({ behavior: 'smooth', block: 'end' });
  } else {
    return { success: false, message: '❌ 未找到最后一个元素' };
  }

  const result = await detectScrollSuccess(sidebar, before);
  console.log(`📊 Result: ${result.message}`);

  return {
    container: getContainerInfo(sidebar),
    ...result
  };
}

async function sidebar_wheel_event() {
  console.log('🧪 Testing Sidebar Method 3: wheel event');
  const sidebar = findSidebarContainer();

  if (!sidebar) {
    return { success: false, message: '❌ 未找到侧边栏容器' };
  }

  const before = sidebar.scrollTop;

  // 模拟多次滚轮事件
  for (let i = 0; i < 10; i++) {
    const wheelEvent = new WheelEvent('wheel', {
      deltaY: 500,
      deltaMode: 0,
      bubbles: true
    });
    sidebar.dispatchEvent(wheelEvent);
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  const result = await detectScrollSuccess(sidebar, before);
  console.log(`📊 Result: ${result.message}`);

  return {
    container: getContainerInfo(sidebar),
    ...result
  };
}

async function sidebar_keyboard() {
  console.log('🧪 Testing Sidebar Method 4: keyboard (End key)');
  const sidebar = findSidebarContainer();

  if (!sidebar) {
    return { success: false, message: '❌ 未找到侧边栏容器' };
  }

  const before = sidebar.scrollTop;

  // 模拟 End 键
  const endEvent = new KeyboardEvent('keydown', {
    key: 'End',
    code: 'End',
    keyCode: 35,
    which: 35,
    bubbles: true,
    cancelable: true
  });

  // 在 sidebar 和 document 上都触发
  sidebar.dispatchEvent(endEvent);
  document.dispatchEvent(endEvent);

  const result = await detectScrollSuccess(sidebar, before);
  console.log(`📊 Result: ${result.message}`);

  return {
    container: getContainerInfo(sidebar),
    ...result
  };
}

async function sidebar_scrollTo() {
  console.log('🧪 Testing Sidebar Method 5: scrollTo');
  const sidebar = findSidebarContainer();

  if (!sidebar) {
    return { success: false, message: '❌ 未找到侧边栏容器' };
  }

  const before = sidebar.scrollTop;
  sidebar.scrollTo({
    top: sidebar.scrollHeight,
    behavior: 'smooth'
  });

  const result = await detectScrollSuccess(sidebar, before, 1500);
  console.log(`📊 Result: ${result.message}`);

  return {
    container: getContainerInfo(sidebar),
    ...result
  };
}

// ============================================
// Chat 窗口滚动方法
// ============================================

async function chat_scrollTop_down() {
  console.log('🧪 Testing Chat Method 1: scrollTop (scroll down)');
  const chat = findChatContainer();

  if (!chat) {
    return { success: false, message: '❌ 未找到聊天窗口容器' };
  }

  const before = chat.scrollTop;
  chat.scrollTop = chat.scrollHeight;

  const result = await detectScrollSuccess(chat, before);
  console.log(`📊 Result: ${result.message}`);

  return {
    container: getContainerInfo(chat),
    ...result
  };
}

async function chat_scrollTop_up() {
  console.log('🧪 Testing Chat Method 1b: scrollTop (scroll up)');
  const chat = findChatContainer();

  if (!chat) {
    return { success: false, message: '❌ 未找到聊天窗口容器' };
  }

  const before = chat.scrollTop;
  chat.scrollTop = 0;

  const result = await detectScrollSuccess(chat, before);
  console.log(`📊 Result: ${result.message}`);

  return {
    container: getContainerInfo(chat),
    ...result
  };
}

async function chat_scrollIntoView() {
  console.log('🧪 Testing Chat Method 2: scrollIntoView');
  const chat = findChatContainer();

  if (!chat) {
    return { success: false, message: '❌ 未找到聊天窗口容器' };
  }

  const before = chat.scrollTop;
  const lastMessage = chat.querySelector('model-response:last-child, MODEL-RESPONSE:last-child');

  if (lastMessage) {
    lastMessage.scrollIntoView({ behavior: 'smooth', block: 'end' });
  } else {
    // Fallback: 使用最后一个子元素
    const lastChild = chat.lastElementChild;
    if (lastChild) {
      lastChild.scrollIntoView({ behavior: 'smooth', block: 'end' });
    } else {
      return { success: false, message: '❌ 未找到最后一个消息元素' };
    }
  }

  const result = await detectScrollSuccess(chat, before);
  console.log(`📊 Result: ${result.message}`);

  return {
    container: getContainerInfo(chat),
    ...result
  };
}

async function chat_wheel_event() {
  console.log('🧪 Testing Chat Method 3: wheel event');
  const chat = findChatContainer();

  if (!chat) {
    return { success: false, message: '❌ 未找到聊天窗口容器' };
  }

  const before = chat.scrollTop;

  // 模拟多次滚轮事件向下滚动
  for (let i = 0; i < 10; i++) {
    const wheelEvent = new WheelEvent('wheel', {
      deltaY: 500,
      deltaMode: 0,
      bubbles: true
    });
    chat.dispatchEvent(wheelEvent);
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  const result = await detectScrollSuccess(chat, before);
  console.log(`📊 Result: ${result.message}`);

  return {
    container: getContainerInfo(chat),
    ...result
  };
}

async function chat_keyboard() {
  console.log('🧪 Testing Chat Method 4: keyboard (End/Home keys)');
  const chat = findChatContainer();

  if (!chat) {
    return { success: false, message: '❌ 未找到聊天窗口容器' };
  }

  const before = chat.scrollTop;

  // 先模拟 End 键滚动到底部
  const endEvent = new KeyboardEvent('keydown', {
    key: 'End',
    code: 'End',
    keyCode: 35,
    which: 35,
    bubbles: true,
    cancelable: true
  });

  chat.dispatchEvent(endEvent);
  document.dispatchEvent(endEvent);

  const result = await detectScrollSuccess(chat, before);
  console.log(`📊 Result: ${result.message}`);

  return {
    container: getContainerInfo(chat),
    ...result
  };
}

async function chat_scrollBy() {
  console.log('🧪 Testing Chat Method 5: scrollBy');
  const chat = findChatContainer();

  if (!chat) {
    return { success: false, message: '❌ 未找到聊天窗口容器' };
  }

  const before = chat.scrollTop;
  chat.scrollBy({
    top: 1000,
    behavior: 'smooth'
  });

  const result = await detectScrollSuccess(chat, before);
  console.log(`📊 Result: ${result.message}`);

  return {
    container: getContainerInfo(chat),
    ...result
  };
}

async function chat_smooth_scroll() {
  console.log('🧪 Testing Chat Method 6: smooth scroll animation');
  const chat = findChatContainer();

  if (!chat) {
    return { success: false, message: '❌ 未找到聊天窗口容器' };
  }

  const before = chat.scrollTop;
  const targetPosition = chat.scrollHeight;
  const startPosition = chat.scrollTop;
  const distance = targetPosition - startPosition;
  const duration = 1000;
  const startTime = performance.now();

  if (Math.abs(distance) < 10) {
    return {
      container: getContainerInfo(chat),
      success: false,
      message: '⚠️ 已经在底部，无法测试滚动'
    };
  }

  function animate(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const easeProgress = progress * (2 - progress); // easeOutQuad

    chat.scrollTop = startPosition + distance * easeProgress;

    if (progress < 1) {
      requestAnimationFrame(animate);
    }
  }

  requestAnimationFrame(animate);

  const result = await detectScrollSuccess(chat, before, 1500);
  console.log(`📊 Result: ${result.message}`);

  return {
    container: getContainerInfo(chat),
    ...result
  };
}

// ============================================
// 检测所有滚动容器
// ============================================

function detectAllContainers() {
  console.log('🔍 Detecting all scrollable containers...');

  const results = {
    sidebar: null,
    chat: null,
    allScrollable: []
  };

  // 查找 sidebar
  results.sidebar = getContainerInfo(findSidebarContainer());

  // 查找 chat
  results.chat = getContainerInfo(findChatContainer());

  // 查找所有可滚动元素
  const all = document.querySelectorAll('*');
  const scrollableElements = [];

  for (const el of all) {
    try {
      if (isScrollable(el)) {
        scrollableElements.push({
          tagName: el.tagName,
          className: el.className?.substring(0, 50),
          id: el.id,
          scrollHeight: el.scrollHeight,
          clientHeight: el.clientHeight,
          scrollTop: el.scrollTop,
          hasChatLinks: el.querySelector('a[href*="/app/"]') ? true : false,
          hasMessages: el.querySelector('user-query, USER-QUERY, model-response, MODEL-RESPONSE') ? true : false
        });
      }
    } catch (e) {}
  }

  results.allScrollable = scrollableElements;

  console.log(`📊 Found ${scrollableElements.length} scrollable elements`);
  console.log('Results:', results);

  return results;
}

// ============================================
// 获取所有聊天标题
// ============================================

async function getAllChatTitles() {
  console.log('📋 Getting all chat titles from sidebar...');

  const sidebar = findSidebarContainer();

  if (!sidebar) {
    return { success: false, message: '❌ 未找到侧边栏容器', titles: [] };
  }

  console.log('✓ Found sidebar, starting to scroll and collect titles...');

  // 阶段1：向下滚动直到真的无法继续滚动
  console.log('⬇️ Phase 1: Scrolling down until scroll position stops changing');

  let noChangeCount = 0; // 连续滚动失败的次数
  const maxNoChangeAttempts = 5; // 连续5次滚动失败才停止
  let totalAttempts = 0; // 总尝试次数
  const maxTotalAttempts = 50; // 最多尝试50次（防止无限循环）

  while (noChangeCount < maxNoChangeAttempts && totalAttempts < maxTotalAttempts) {
    totalAttempts++;
    const beforePosition = sidebar.scrollTop;
    const beforeCount = sidebar.querySelectorAll('a[href*="/app/"], a[href*="/chat/"]').length;

    // 使用 scrollTop 方法向下滚动
    sidebar.scrollTop = sidebar.scrollHeight;

    // 等待足够时间让内容加载
    await new Promise(resolve => setTimeout(resolve, 1000));

    const afterPosition = sidebar.scrollTop;
    const afterCount = sidebar.querySelectorAll('a[href*="/app/"], a[href*="/chat/"]').length;

    // 检测滚动是否成功（位置变化 > 10px）
    const positionChanged = Math.abs(afterPosition - beforePosition) > 10;
    const countChanged = afterCount > beforeCount;

    console.log(`  Attempt ${totalAttempts}: scrollTop=${beforePosition}→${afterPosition} (${afterPosition - beforePosition}px), links=${beforeCount}→${afterCount}`);

    if (positionChanged || countChanged) {
      // 滚动成功，重置计数器
      noChangeCount = 0;
      console.log(`  ✅ Scroll successful - found ${afterCount} links (+${afterCount - beforeCount})`);
    } else {
      // 滚动失败（位置未改变且数量未增加）
      noChangeCount++;
      console.log(`  ❌ Scroll failed - position unchanged (${noChangeCount}/${maxNoChangeAttempts})`);
    }
  }

  console.log(`✅ Finished scrolling after ${totalAttempts} attempts (stopped due to ${noChangeCount >= maxNoChangeAttempts ? 'position unchanged' : 'max attempts'})`);

  // 阶段2：收集所有聊天标题
  console.log('📊 Phase 2: Collecting chat titles');

  const chatItems = sidebar.querySelectorAll('a[href*="/app/"], a[href*="/chat/"]');
  console.log(`📋 Total chat links found: ${chatItems.length}`);

  const titles = [];
  chatItems.forEach((item, index) => {
    try {
      // 提取标题文本
      // 尝试多种方式获取标题
      let title = '';

      // 方法1: 查找标题元素
      const titleElement = item.querySelector('[class*="title"], [class*="conversation-title"], span, div');
      if (titleElement && titleElement.textContent) {
        title = titleElement.textContent.trim();
      }

      // 方法2: 直接从链接元素获取
      if (!title || title.length < 3) {
        title = item.textContent.trim();
      }

      // 方法3: 查找所有文本节点
      if (!title || title.length < 3) {
        const textNodes = item.querySelectorAll('span, div');
        for (const node of textNodes) {
          const text = node.textContent.trim();
          if (text && text.length > 3 && !text.includes('/app/') && !text.includes('/chat/')) {
            title = text;
            break;
          }
        }
      }

      // 清理标题
      title = title
        .replace(/\s+/g, ' ')
        .replace(/\n+/g, '')
        .substring(0, 150); // 限制长度

      // 过滤无效标题
      if (title && title.length > 3 &&
          !title.match(/^(New|Start|Menu|Settings|Recent|Home|Create|Open)$/i) &&
          !title.includes('Opens in a new window') &&
          !title.includes('gemini.google.com')) {

        titles.push({
          index: index + 1,
          title: title,
          href: item.href
        });

        console.log(`  ✓ ${index + 1}: "${title.substring(0, 50)}"`);
      } else {
        console.log(`  ✗ Skipped: "${title.substring(0, 30)}" (invalid)`);
      }
    } catch (e) {
      console.error(`  ✗ Error extracting title from item ${index}:`, e);
    }
  });

  console.log(`✅ Collected ${titles.length} valid chat titles`);

  // 滚动回顶部
  sidebar.scrollTop = 0;

  // 保存标题列表到全局变量，供后续导航使用
  window.geminiCachedTitles = titles;

  return {
    success: true,
    message: `✅ 成功获取 ${titles.length} 个聊天标题`,
    total: titles.length,
    titles: titles
  };
}

// ============================================
// 进入会话并滚动加载完整对话
// ============================================

async function enterNextChat() {
  console.log('🔗 Entering next chat...');

  // 获取缓存的标题列表
  if (!window.geminiCachedTitles || window.geminiCachedTitles.length === 0) {
    return { success: false, message: '❌ 没有缓存的标题列表，请先获取聊天标题', currentIndex: 0 };
  }

  const titles = window.geminiCachedTitles;
  const currentIndex = window.geminiCurrentChatIndex || 0;

  if (currentIndex >= titles.length) {
    return {
      success: false,
      message: '❌ 已经是最后一个会话了，共 ' + titles.length + ' 个会话',
      currentIndex: currentIndex,
      total: titles.length
    };
  }

  const nextChat = titles[currentIndex];
  console.log(`🔗 Opening chat ${currentIndex + 1}/${titles.length}: "${nextChat.title}"`);

  try {
    // 查找对应的链接元素并点击
    const sidebar = findSidebarContainer();
    if (!sidebar) {
      return { success: false, message: '❌ 未找到侧边栏容器' };
    }

    // 查找链接元素
    const chatLinks = sidebar.querySelectorAll('a[href*="/app/"], a[href*="/chat/"]');
    let targetLink = null;

    chatLinks.forEach(link => {
      if (link.href === nextChat.href || link.href.includes(nextChat.href.split('/').pop())) {
        targetLink = link;
      }
    });

    if (!targetLink) {
      console.warn('⚠️ Link element not found, trying direct navigation');
      // 如果找不到链接元素，直接导航
      window.location.href = nextChat.href;
    } else {
      // 点击链接进入会话
      targetLink.click();
      console.log('✅ Clicked chat link');
    }

    // 等待页面加载
    await new Promise(resolve => setTimeout(resolve, 3000));

    // 更新当前索引
    window.geminiCurrentChatIndex = currentIndex + 1;

    // 向上滚动加载完整对话
    console.log('⬆️ Phase: Scrolling up to load full conversation');
    const scrollResult = await scrollChatUpToLoadAll();

    return {
      success: true,
      message: `✅ 已进入会话 ${currentIndex + 1}/${titles.length}: "${nextChat.title.substring(0, 30)}"`,
      currentIndex: currentIndex + 1,
      total: titles.length,
      title: nextChat.title,
      scrollResult: scrollResult
    };

  } catch (error) {
    console.error('Error entering chat:', error);
    return {
      success: false,
      message: '❌ 进入会话失败: ' + error.message,
      currentIndex: currentIndex,
      total: titles.length
    };
  }
}

// ============================================
// 向上滚动加载完整对话
// ============================================

async function scrollChatUpToLoadAll() {
  console.log('⬆️ Scrolling chat window up to load full conversation...');

  const chatContainer = findChatContainer();

  if (!chatContainer) {
    return { success: false, message: '❌ 未找到聊天窗口容器' };
  }

  console.log('✓ Found chat container, starting to scroll up...');

  // 先滚动到底部（确保最新消息已加载）
  chatContainer.scrollTop = chatContainer.scrollHeight;
  await new Promise(resolve => setTimeout(resolve, 500));

  // 然后向上滚动直到位置不变
  let noChangeCount = 0;
  const maxNoChangeAttempts = 5;
  let totalAttempts = 0;
  const maxTotalAttempts = 30;

  while (noChangeCount < maxNoChangeAttempts && totalAttempts < maxTotalAttempts) {
    totalAttempts++;
    const beforePosition = chatContainer.scrollTop;

    // 向上滚动（设置 scrollTop 为 0）
    chatContainer.scrollTop = 0;

    // 等待内容加载
    await new Promise(resolve => setTimeout(resolve, 1000));

    const afterPosition = chatContainer.scrollTop;

    // 检测滚动是否成功
    const positionChanged = Math.abs(afterPosition - beforePosition) > 10;

    console.log(`  Attempt ${totalAttempts}: scrollTop=${beforePosition}→${afterPosition} (${afterPosition - beforePosition}px)`);
    console.log(`  Messages found: user-queries=${chatContainer.querySelectorAll('user-query, USER-QUERY').length}, model-responses=${chatContainer.querySelectorAll('model-response, MODEL-RESPONSE').length}`);

    if (positionChanged) {
      // 滚动成功，重置计数器
      noChangeCount = 0;
      console.log(`  ✅ Scroll successful`);
    } else {
      // 滚动失败（位置未改变）
      noChangeCount++;
      console.log(`  ❌ Scroll failed - position unchanged (${noChangeCount}/${maxNoChangeAttempts})`);
    }
  }

  console.log(`✅ Finished scrolling up after ${totalAttempts} attempts`);

  const userQueries = chatContainer.querySelectorAll('user-query, USER-QUERY');
  const modelResponses = chatContainer.querySelectorAll('model-response, MODEL-RESPONSE');

  return {
    success: true,
    message: `✅ 向上滚动完成，加载了 ${userQueries.length} 个用户消息和 ${modelResponses.length} 个回复`,
    attempts: totalAttempts,
    userQueries: userQueries.length,
    modelResponses: modelResponses.length,
    totalMessages: userQueries.length + modelResponses.length
  };
}

// ============================================
// 提取当前会话的完整消息内容
// ============================================

async function extractCurrentChatMessages() {
  console.log('📝 Extracting current chat messages...');

  const chatContainer = findChatContainer();
  if (!chatContainer) {
    return { success: false, message: '❌ 未找到聊天窗口容器', messages: [] };
  }

  // 收集所有消息
  const messages = [];
  const allElements = chatContainer.querySelectorAll('user-query, USER-QUERY, model-response, MODEL-RESPONSE');

  allElements.forEach((el, index) => {
    const tagName = el.tagName?.toLowerCase();
    const isUserQuery = tagName === 'user-query';
    const isModelResponse = tagName === 'model-response';

    if (!isUserQuery && !isModelResponse) return;

    let content = '';

    if (isUserQuery) {
      // 提取用户消息
      const queryTextElements = el.querySelectorAll('.query-text-line, .query-text, p');
      const seenTexts = new Set();

      queryTextElements.forEach(textEl => {
        const text = textEl.textContent?.trim();
        if (text && !text.includes('Opens in a new window') && !seenTexts.has(text)) {
          seenTexts.add(text);
          content += text + ' ';
        }
      });

      if (!content.trim()) {
        content = el.textContent?.trim() || '';
      }

      content = content.trim().replace(/\s+/g, ' ');

      if (content && content.length > 5) {
        messages.push({
          role: 'user',
          content: content,
          index: index,
          word_count: content.split(/\s+/).length
        });
      }
    } else if (isModelResponse) {
      // 提取 AI 回复
      const messageContent = el.querySelector('message-content, MESSAGE-CONTENT');
      const markdownDiv = messageContent?.querySelector('.markdown');

      if (markdownDiv) {
        const processedElements = new Set();

        const paragraphs = markdownDiv.querySelectorAll('p');
        paragraphs.forEach(p => {
          const text = p.textContent?.trim();
          if (text && text.length > 5 && !processedElements.has(text)) {
            processedElements.add(text);
            content += text + '\n\n';
          }
        });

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

        content = content
          .replace(/\*\*(.*?)\*\*/g, '$1')
          .replace(/\n\n+/g, '\n\n')
          .trim();
      }

      if (!content || content.length < 20) {
        content = el.textContent?.trim() || '';
        content = content.replace(/\s+/g, ' ').trim();
      }

      if (content && content.length > 20) {
        messages.push({
          role: 'assistant',
          content: content,
          index: index,
          word_count: content.split(/\s+/).length
        });
      }
    }
  });

  // 去重：连续相同角色的消息，如果内容相似度>80%则跳过
  const dedupedMessages = [];
  for (let i = 0; i < messages.length; i++) {
    const current = messages[i];
    const prev = dedupedMessages.length > 0 ? dedupedMessages[dedupedMessages.length - 1] : null;

    if (prev && prev.role === current.role) {
      const similarity = calculateSimilarity(prev.content, current.content);
      if (similarity > 0.8) {
        console.log(`Skipping duplicate message: ${current.role}`);
        continue;
      }
    }

    dedupedMessages.push(current);
  }

  // 获取标题
  let title = document.title || 'Gemini Chat';
  if (title.includes('Gemini')) {
    title = title.replace(/\s*[-–—]\s*Gemini.*$/, '').trim() || 'Gemini Chat';
  }

  console.log(`✅ Extracted ${dedupedMessages.length} messages from chat "${title}"`);

  return {
    success: true,
    message: `✅ 提取了 ${dedupedMessages.length} 条消息`,
    title: title,
    url: window.location.href,
    messages: dedupedMessages,
    totalMessages: dedupedMessages.length
  };
}

// ============================================
// 计算文本相似度
// ============================================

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

// ============================================
// 生成 Markdown 内容
// ============================================

function generateMarkdownContent(chatData) {
  let content = `# ${chatData.title || 'Gemini Chat'}\n\n`;
  content += `> **导出时间:** ${new Date().toLocaleString()}\n`;
  content += `> **消息数量:** ${chatData.messages?.length || 0}\n`;
  content += `> **URL:** [${chatData.url}](${chatData.url})\n\n`;
  content += `---\n\n`;

  if (chatData.messages && chatData.messages.length > 0) {
    chatData.messages.forEach((message, msgIndex) => {
      const role = message.role === 'user' ? '👤 **用户**' : '🤖 **Gemini**';

      content += `## ${role}\n\n`;

      let msgContent = message.content || '';
      msgContent = msgContent.replace(/\n{3,}/g, '\n\n').trim();

      content += `${msgContent}\n\n`;

      if (msgIndex < chatData.messages.length - 1) {
        content += `---\n\n`;
      }
    });
  } else {
    content += `*此会话中没有消息*\n\n`;
  }

  content += `\n---\n\n`;
  content += `*导出自 Gemini Scroll Tester v1.0.2*\n`;

  return content;
}

// ============================================
// 自动化批量导出所有会话
// ============================================

async function autoExportAllChats() {
  console.log('🚀 Starting automated batch export with resume support...');

  // ============================================
  // 0. 加载导出设置并创建悬浮面板
  // ============================================
  const settings = await loadSettings();

  if (settings.enablePanel) {
    await createFloatingPanel();
  }

  // ============================================
  // 1. 加载已导出的记录（断点续传）
  // ============================================
  let exportRecords = [];
  try {
    const stored = await chrome.storage.local.get(['geminiExportRecords']);
    exportRecords = stored.geminiExportRecords || [];
    console.log(`📊 Found ${exportRecords.length} previously exported chats`);
  } catch (e) {
    console.log('⚠️ No previous export records found, starting fresh');
  }

  // 创建已导出 URL 的 Set 用于快速查找
  const exportedUrls = new Set(exportRecords.map(r => r.url));

  // ============================================
  // 2. 获取所有聊天标题
  // ============================================
  const titlesResult = await getAllChatTitles();

  if (!titlesResult.success || titlesResult.titles.length === 0) {
    return {
      success: false,
      message: '❌ 获取聊天标题失败或没有聊天',
      exportedCount: 0,
      totalChats: 0
    };
  }

  const titles = titlesResult.titles;
  console.log(`📋 Total chats: ${titles.length}, already exported: ${exportRecords.length}`);

  // ============================================
  // 3. 遍历所有会话，跳过已导出的
  // ============================================
  let exportedCount = exportRecords.length;
  let failedCount = 0;
  exportState.isRunning = true;
  exportState.currentIndex = 0;

  // 存储所有导出的聊天数据
  const allChatsData = [];

  // 2. 循环进入每个会话并导出
  for (let i = 0; i < titles.length; i++) {
    // 检查是否被暂停
    const pauseState = await chrome.storage.local.get(['geminiExportPaused']);
    if (pauseState.geminiExportPaused) {
      console.log('⏸ Export paused by user');
      exportState.isRunning = false;
      return {
        success: true,
        message: `⏸ 导出已暂停，已完成 ${exportedCount}/${titles.length} 个`,
        totalChats: titles.length,
        exportedCount: exportedCount,
        failedCount: failedCount,
        currentIndex: i
      };
    }

    const chat = titles[i];
    console.log(`\n🔄 Processing chat ${i + 1}/${titles.length}: "${chat.title}"`);

    // 更新悬浮面板
    if (settings.enablePanel) {
      await updateFloatingPanel(i, titles.length, chat.title);
    }

    // ============================================
    // 跳过已导出的会话（检查 URL 是否在记录中）
    // ============================================
    if (exportedUrls.has(chat.href)) {
      console.log(`⏭ Skipping already exported: "${chat.title}"`);
      continue;
    }

    try {
      // 更新当前索引
      exportState.currentIndex = i;
      window.geminiCurrentChatIndex = i;

      // 进入会话
      const enterResult = await enterNextChat();

      if (!enterResult.success) {
        console.error(`❌ Failed to enter chat ${i + 1}`);
        failedCount++;
        continue;
      }

      console.log(`✅ Entered chat: "${chat.title}"`);

      // 向上滚动加载完整对话
      const scrollResult = await scrollChatUpToLoadAll();

      if (!scrollResult.success) {
        console.warn(`⚠️ Scroll failed, but continuing to extract`);
      }

      console.log(`📊 Loaded ${scrollResult.totalMessages || 0} messages`);

      // 提取消息内容
      const extractResult = await extractCurrentChatMessages();

      if (!extractResult.success || extractResult.messages.length === 0) {
        console.warn(`⚠️ No messages extracted from this chat`);
        failedCount++;
        continue;
      }

      console.log(`✅ Extracted ${extractResult.messages.length} messages`);

      // ============================================
      // 立即导出这一个会话（根据设置选择格式）
      // ============================================
      const chatData = {
        title: extractResult.title,
        url: extractResult.url,
        timestamp: new Date().toISOString(),
        messageCount: extractResult.messages.length,
        messages: extractResult.messages
      };

      // 生成文件名（清理标题中的特殊字符）
      const cleanTitle = chatData.title
        .replace(/[^\w\s\-一-龥]/g, '') // 只保留字母、数字、下划线、空格、连字符、中文
        .replace(/\s+/g, '-')
        .substring(0, 50); // 限制长度

      const dateStr = new Date().toISOString().split('T')[0];
      const filename = `gemini-export/${cleanTitle}-${dateStr}`;

      // 根据设置选择下载格式
      if (settings.format === 'json') {
        console.log(`📥 Downloading as JSON: ${filename}.json`);
        await downloadSingleChatAsJSON(chatData, filename);
      } else {
        console.log(`📥 Downloading as Markdown: ${filename}.md`);
        await downloadSingleChatAsMarkdown(chatData, filename);
      }

      // ============================================
      // 保存导出记录到 storage（断点续传）
      // ============================================
      const newRecord = {
        url: chatData.url,
        title: chatData.title,
        messageCount: chatData.messageCount,
        exportTime: chatData.timestamp
      };

      exportRecords.push(newRecord);
      exportedUrls.add(chatData.url); // 添加到 Set
      exportedCount++;

      await chrome.storage.local.set({
        geminiExportRecords: exportRecords,
        geminiLastExportTime: Date.now()
      });

      console.log(`✅ Downloaded chat ${i + 1}/${titles.length}: "${chatData.title}"`);
      console.log(`💾 Record saved: ${exportedCount}/${titles.length} exported`);

      // 等待一段时间避免过快操作
      await new Promise(resolve => setTimeout(resolve, 800));

    } catch (error) {
      console.error(`❌ Error processing chat ${i + 1}:`, error);
      failedCount++;
      continue;
    }
  }

  // ============================================
  // 5. 导出完成，清理状态
  // ============================================
  exportState.isRunning = false;

  console.log(`\n✅ Batch export complete: ${exportedCount} success, ${failedCount} failed`);

  return {
    success: true,
    message: `✅ 批量导出完成！成功导出 ${exportedCount} 个会话，失败 ${failedCount} 个`,
    totalChats: titles.length,
    exportedCount: exportedCount,
    failedCount: failedCount
  };
}

// ============================================
// 下载单个会话为 Markdown（参照外层插件）
// ============================================

async function downloadSingleChatAsMarkdown(chatData, filename) {
  return new Promise((resolve, reject) => {
    try {
      // 生成 Markdown 内容
      let markdownContent = `# ${chatData.title || 'Gemini Chat'}\n\n`;
      markdownContent += `> **导出时间:** ${new Date(chatData.timestamp).toLocaleString()}\n`;
      markdownContent += `> **消息数量:** ${chatData.messages?.length || 0}\n`;
      markdownContent += `> **URL:** [${chatData.url}](${chatData.url})\n\n`;
      markdownContent += `---\n\n`;

      if (chatData.messages && chatData.messages.length > 0) {
        chatData.messages.forEach((message, msgIndex) => {
          const role = message.role === 'user' ? '👤 **用户**' : '🤖 **Gemini**';

          markdownContent += `## ${role}\n\n`;

          let content = message.content || '';
          content = content.replace(/\n{3,}/g, '\n\n').trim();

          markdownContent += `${content}\n\n`;

          if (msgIndex < chatData.messages.length - 1) {
            markdownContent += `---\n\n`;
          }
        });
      } else {
        markdownContent += `*此会话中没有消息*\n\n`;
      }

      markdownContent += `\n---\n\n`;
      markdownContent += `*导出自 Gemini Chat Exporter v1.0.5*\n`;

      // 创建 Blob
      const blob = new Blob([markdownContent], { type: 'text/markdown;charset=utf-8' });
      const url = URL.createObjectURL(blob);

      const fullFilename = `${filename}.md`;

      // 使用 Chrome downloads API
      if (typeof chrome !== 'undefined' && chrome.downloads) {
        chrome.downloads.download({
          url: url,
          filename: fullFilename,
          saveAs: false
        }, (downloadId) => {
          if (chrome.runtime.lastError) {
            console.error('Chrome download failed:', chrome.runtime.lastError);
            // Fallback: 使用 a.click 方法
            const a = document.createElement('a');
            a.href = url;
            a.download = fullFilename;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
              document.body.removeChild(a);
              URL.revokeObjectURL(url);
              resolve();
            }, 100);
          } else {
            console.log('✅ Download started with ID:', downloadId);
            setTimeout(() => {
              URL.revokeObjectURL(url);
              resolve();
            }, 500);
          }
        });
      } else {
        // Fallback: 使用 a.click 方法
        const a = document.createElement('a');
        a.href = url;
        a.download = fullFilename;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          resolve();
        }, 100);
      }

    } catch (error) {
      console.error('Download error:', error);
      reject(error);
    }
  });
}

// ============================================
// 下载单个会话为 JSON
// ============================================

async function downloadSingleChatAsJSON(chatData, filename) {
  return new Promise((resolve, reject) => {
    try {
      // 生成 JSON 内容
      const jsonData = {
        title: chatData.title || 'Gemini Chat',
        url: chatData.url,
        exportTime: chatData.timestamp,
        messageCount: chatData.messages?.length || 0,
        messages: chatData.messages || [],
        metadata: {
          exporter: 'Gemini Chat Exporter v1.0.5',
          format: 'json'
        }
      };

      // 创建 JSON 字符串
      const jsonString = JSON.stringify(jsonData, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);

      const fullFilename = `${filename}.json`;

      // 使用 Chrome downloads API
      if (typeof chrome !== 'undefined' && chrome.downloads) {
        chrome.downloads.download({
          url: url,
          filename: fullFilename,
          saveAs: false
        }, (downloadId) => {
          if (chrome.runtime.lastError) {
            console.error('Chrome download failed:', chrome.runtime.lastError);
            // Fallback: 使用 a.click 方法
            const a = document.createElement('a');
            a.href = url;
            a.download = fullFilename;
            a.style.display = 'none';
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
              document.body.removeChild(a);
              URL.revokeObjectURL(url);
              resolve();
            }, 100);
          } else {
            console.log('✅ Download started with ID:', downloadId);
            setTimeout(() => {
              URL.revokeObjectURL(url);
              resolve();
            }, 500);
          }
        });
      } else {
        // Fallback: 使用 a.click 方法
        const a = document.createElement('a');
        a.href = url;
        a.download = fullFilename;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          document.body.removeChild(a);
          URL.revokeObjectURL(url);
          resolve();
        }, 100);
      }

    } catch (error) {
      console.error('Download error:', error);
      reject(error);
    }
  });
}

// ============================================
// Message Listener
// ============================================

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('📨 Received message:', message.action);

  // 使用 Promise 处理异步响应
  (async () => {
    let result;

    switch (message.action) {
      // Sidebar 滚动方法
      case 'sidebar_scrollTop_down':
        result = await sidebar_scrollTop_down();
        break;
      case 'sidebar_scrollTop_up':
        result = await sidebar_scrollTop_up();
        break;
      case 'sidebar_scrollIntoView':
        result = await sidebar_scrollIntoView();
        break;
      case 'sidebar_wheel_event':
        result = await sidebar_wheel_event();
        break;
      case 'sidebar_keyboard':
        result = await sidebar_keyboard();
        break;
      case 'sidebar_scrollTo':
        result = await sidebar_scrollTo();
        break;

      // Chat 滚动方法
      case 'chat_scrollTop_down':
        result = await chat_scrollTop_down();
        break;
      case 'chat_scrollTop_up':
        result = await chat_scrollTop_up();
        break;
      case 'chat_scrollIntoView':
        result = await chat_scrollIntoView();
        break;
      case 'chat_wheel_event':
        result = await chat_wheel_event();
        break;
      case 'chat_keyboard':
        result = await chat_keyboard();
        break;
      case 'chat_scrollBy':
        result = await chat_scrollBy();
        break;
      case 'chat_smooth_scroll':
        result = await chat_smooth_scroll();
        break;

      // 信息查询
      case 'sidebar_info':
        result = { container: getContainerInfo(findSidebarContainer()) };
        break;
      case 'chat_info':
        result = { container: getContainerInfo(findChatContainer()) };
        break;
      case 'detect_all':
        result = detectAllContainers();
        break;

      // 获取所有聊天标题
      case 'get_all_titles':
        result = await getAllChatTitles();
        break;

      // 进入下一个会话并滚动加载
      case 'enter_next_chat':
        result = await enterNextChat();
        break;

      // 向上滚动加载完整对话
      case 'scroll_chat_up':
        result = await scrollChatUpToLoadAll();
        break;

      // 提取当前会话消息
      case 'extract_current_messages':
        result = await extractCurrentChatMessages();
        break;

      // 自动化批量导出所有会话
      case 'auto_export_all':
        result = await autoExportAllChats();
        break;

      // 更新设置
      case 'update_settings':
        const settings = await loadSettings();
        if (settings.enablePanel) {
          await createFloatingPanel();
          if (floatingPanel) {
            floatingPanel.style.display = 'block';
          }
        } else if (floatingPanel) {
          floatingPanel.style.display = 'none';
        }
        result = { success: true, message: 'Settings updated' };
        break;

      // 创建悬浮面板
      case 'create_panel':
        await createFloatingPanel();
        result = { success: true, message: 'Panel created' };
        break;

      default:
        result = { error: 'Unknown action: ' + message.action };
    }

    sendResponse(result);
  })();

  return true; // 保持消息通道打开，等待异步响应
});

console.log('✅ Gemini Scroll Tester ready');