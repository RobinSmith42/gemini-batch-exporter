// Gemini Scroll Tester - Popup Script

console.log('Popup script loaded');

// ============================================
// 全局变量存储聊天标题
// ============================================
let cachedTitles = null;
let cachedAllSessions = []; // 所有会话列表（用于导出状态管理）

// ============================================
// 辅助函数
// ============================================

function displayResult(elementId, result) {
  const resultDiv = document.getElementById(elementId);

  if (!resultDiv) {
    console.error('Result element not found:', elementId);
    return;
  }

  // 清空之前的内容
  resultDiv.innerHTML = '';

  // 创建结果内容
  const successClass = result.success ? 'success' : 'error';

  let html = `<div class="result-item ${successClass}">
    <div class="message">${result.message || '测试完成'}</div>
  </div>`;

  // 如果有容器信息，显示详细信息
  if (result.container) {
    html += `<div class="container-info">
      <div class="info-title">容器信息:</div>
      <div class="info-item"><span>标签:</span> ${result.container.tagName}</div>
      <div class="info-item"><span>类名:</span> ${result.container.className || '无'}</div>
      <div class="info-item"><span>ID:</span> ${result.container.id || '无'}</div>
      <div class="info-item"><span>可滚动:</span> ${result.container.scrollable ? '✅ 是' : '❌ 否'}</div>
      <div class="info-item"><span>滚动高度:</span> ${result.container.scrollHeight}px</div>
      <div class="info-item"><span>可视高度:</span> ${result.container.clientHeight}px</div>
      <div class="info-item"><span>当前位置:</span> ${result.container.scrollTop}px</div>
      <div class="info-item"><span>overflowY:</span> ${result.container.overflowY}</div>
    </div>`;
  }

  // 如果有滚动前后对比，显示详细数据
  if (result.before !== undefined && result.after !== undefined) {
    html += `<div class="scroll-info">
      <div class="info-title">滚动数据:</div>
      <div class="info-item"><span>滚动前:</span> ${result.before}px</div>
      <div class="info-item"><span>滚动后:</span> ${result.after}px</div>
      <div class="info-item"><span>变化量:</span> ${result.delta}px</div>
    </div>`;
  }

  // 如果是聊天标题列表，显示标题列表
  if (result.titles && result.titles.length > 0) {
    cachedTitles = result.titles; // 缓存标题数据

    html += `<div class="titles-list">
      <div class="info-title">聊天标题列表 (${result.titles.length} 个):</div>
      <div class="titles-scroll">`;

    result.titles.forEach((item, index) => {
      html += `<div class="title-item">
        <span class="title-index">#${item.index}</span>
        <span class="title-text">${item.title}</span>
      </div>`;
    });

    html += '</div></div>';
  }

  // 如果是 detect_all 结果，显示所有容器列表
  if (result.allScrollable) {
    html += `<div class="all-containers">
      <div class="info-title">找到 ${result.allScrollable.length} 个可滚动元素:</div>`;

    result.allScrollable.forEach((el, index) => {
      html += `<div class="container-item">
        <div class="item-header">#${index + 1} - ${el.tagName}</div>
        <div class="item-details">
          <div><span>类名:</span> ${el.className || '无'}</div>
          <div><span>ID:</span> ${el.id || '无'}</div>
          <div><span>尺寸:</span> ${el.clientHeight} / ${el.scrollHeight}px</div>
          <div><span>当前位置:</span> ${el.scrollTop}px</div>
          <div><span>有聊天链接:</span> ${el.hasChatLinks ? '✅' : '❌'}</div>
          <div><span>有消息:</span> ${el.hasMessages ? '✅' : '❌'}</div>
        </div>
      </div>`;
    });

    html += '</div>';
  }

  resultDiv.innerHTML = html;
}

function displayError(elementId, errorMsg) {
  const resultDiv = document.getElementById(elementId);

  resultDiv.innerHTML = `<div class="result-item error">
    <div class="message">❌ 错误: ${errorMsg}</div>
    <div class="hint">请确保当前页面是 gemini.google.com</div>
  </div>`;
}

async function sendMessageToContentScript(action) {
  return new Promise((resolve, reject) => {
    // 获取当前活动标签
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs.length === 0) {
        reject('未找到活动标签');
        return;
      }

      const tab = tabs[0];

      // 检查是否在 Gemini 页面
      if (!tab.url || !tab.url.includes('gemini.google.com')) {
        reject('当前页面不是 Gemini 页面');
        return;
      }

      // 发送消息到 content script
      chrome.tabs.sendMessage(tab.id, { action: action }, (response) => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError.message);
          return;
        }

        resolve(response);
      });
    });
  });
}

// ============================================
// 保存到本地文件
// ============================================

function saveTitlesToFile() {
  if (!cachedTitles || cachedTitles.length === 0) {
    displayError('titles-result', '没有可保存的标题数据，请先获取聊天标题');
    return;
  }

  try {
    // 准备数据
    const timestamp = new Date().toISOString();
    const dateStr = new Date().toISOString().split('T')[0];

    // 创建内容 - TXT 格式
    let content = `Gemini Chat Titles Export\n`;
    content += `导出时间: ${new Date().toLocaleString()}\n`;
    content += `总数: ${cachedTitles.length} 个聊天\n`;
    content += `\n${'='.repeat(60)}\n\n`;

    cachedTitles.forEach((item, index) => {
      content += `${index + 1}. ${item.title}\n`;
      content += `   URL: ${item.href}\n\n`;
    });

    content += `\n${'='.repeat(60)}\n`;
    content += `导出完成\n`;

    // 创建 Blob
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    // 创建下载链接
    const a = document.createElement('a');
    a.href = url;
    a.download = `gemini-chat-titles-${dateStr}.txt`;
    a.style.display = 'none';

    document.body.appendChild(a);
    a.click();

    // 清理
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);

    // 显示成功消息
    displayResult('titles-result', {
      success: true,
      message: `✅ 已保存 ${cachedTitles.length} 个标题到文件`,
      titles: cachedTitles
    });

    console.log('✅ Titles saved to file');

  } catch (error) {
    displayError('titles-result', '保存文件失败: ' + error.message);
    console.error('Save error:', error);
  }
}

// ============================================
// 会话导出状态管理功能
// ============================================

async function loadAndClassifySessions() {
  try {
    // 1. 获取所有标题
    const result = await sendMessageToContentScript('get_all_titles');
    if (!result.success || !result.titles) {
      throw new Error('获取标题失败');
    }

    cachedAllSessions = result.titles.map((title, index) => ({
      index: index + 1,
      title: title.title,
      url: title.href
    }));

    // 2. 加载已导出记录
    const stored = await chrome.storage.local.get(['geminiExportRecords']);
    const exportedRecords = stored.geminiExportRecords || [];
    const exportedUrls = new Set(exportedRecords.map(r => r.url));

    // 3. 分类
    const exported = [];
    const unexported = [];

    cachedAllSessions.forEach(session => {
      if (exportedUrls.has(session.url)) {
        const record = exportedRecords.find(r => r.url === session.url);
        session.messageCount = record?.messageCount || 0;
        session.exportTime = record?.exportTime || null;
        session.manuallyMarked = record?.manuallyMarked || false;
        exported.push(session);
      } else {
        unexported.push(session);
      }
    });

    // 4. 显示两个列表
    displayExportedList(exported);
    displayUnexportedList(unexported);

    console.log(`📊 Loaded ${cachedAllSessions.length} sessions (${exported.length} exported, ${unexported.length} unexported)`);
    return { exported, unexported };

  } catch (error) {
    console.error('Failed to load sessions:', error);
    throw error;
  }
}

function displayExportedList(exported) {
  const scrollDiv = document.getElementById('exported-scroll');
  document.getElementById('exported-count').textContent = `${exported.length}个`;

  if (exported.length === 0) {
    scrollDiv.innerHTML = '<div class="placeholder">暂无已导出的会话</div>';
    return;
  }

  let html = '';
  exported.forEach(session => {
    const manualBadge = session.manuallyMarked ? ' <span style="color: #fbbc04;">[手动]</span>' : '';
    html += `
      <div class="session-item" data-url="${session.url}">
        <input type="checkbox" class="session-checkbox" data-list="exported">
        <span class="session-index">#${session.index}</span>
        <span class="session-title">${session.title}${manualBadge}</span>
        <span class="session-count">${session.messageCount}条</span>
      </div>
    `;
  });

  scrollDiv.innerHTML = html;

  // 绑定 checkbox 变化事件
  scrollDiv.querySelectorAll('.session-checkbox').forEach(cb => {
    cb.addEventListener('change', updateSelectedCount);
  });
}

function displayUnexportedList(unexported) {
  const scrollDiv = document.getElementById('unexported-scroll');
  document.getElementById('unexported-count').textContent = `${unexported.length}个`;

  if (unexported.length === 0) {
    scrollDiv.innerHTML = '<div class="placeholder">所有会话已导出 ✅</div>';
    return;
  }

  let html = '';
  unexported.forEach(session => {
    html += `
      <div class="session-item" data-url="${session.url}">
        <input type="checkbox" class="session-checkbox" data-list="unexported">
        <span class="session-index">#${session.index}</span>
        <span class="session-title">${session.title}</span>
      </div>
    `;
  });

  scrollDiv.innerHTML = html;

  // 绑定 checkbox 变化事件
  scrollDiv.querySelectorAll('.session-checkbox').forEach(cb => {
    cb.addEventListener('change', updateSelectedCount);
  });
}

function updateSelectedCount() {
  // 更新未导出列表的选择数量
  const unexportedChecked = document.querySelectorAll('#unexported-scroll .session-checkbox:checked').length;
  document.getElementById('selected-unexported').textContent = `已选择: ${unexportedChecked}个`;

  // 更新已导出列表的选择数量
  const exportedChecked = document.querySelectorAll('#exported-scroll .session-checkbox:checked').length;
  document.getElementById('selected-exported').textContent = `已选择: ${exportedChecked}个`;
}

// ============================================
// 加载并显示已导出记录
// ============================================

async function loadAndDisplayExportHistory() {
  try {
    const stored = await chrome.storage.local.get(['geminiExportRecords']);
    const records = stored.geminiExportRecords || [];

    const historyDiv = document.getElementById('export-history');

    if (records.length === 0) {
      historyDiv.innerHTML = '<div class="placeholder">暂无已导出记录</div>';
      return;
    }

    // 显示已导出记录列表
    let html = `<div class="export-stats">
      <div class="info-title">✅ 已导出记录 (${records.length} 个会话)</div>
    </div>`;

    html += `<div class="export-list">`;

    records.forEach((record, index) => {
      html += `<div class="export-item">
        <span class="export-index">#${index + 1}</span>
        <span class="export-title">${record.title || 'Unknown'}</span>
        <span class="export-count">${record.messageCount || 0} 条消息</span>
      </div>`;
    });

    html += '</div>';

    historyDiv.innerHTML = html;

    console.log(`📊 Loaded ${records.length} export records`);

  } catch (error) {
    console.error('Failed to load export history:', error);
  }
}

// ============================================
// 事件监听器
// ============================================

document.addEventListener('DOMContentLoaded', () => {
  console.log('Popup DOM loaded');

  // ============================================
  // 加载已导出记录并显示
  // ============================================
  loadAndDisplayExportHistory();

  // ============================================
  // 会话导出状态管理相关按钮
  // ============================================

  // 加载会话列表
  document.getElementById('load-sessions')?.addEventListener('click', async () => {
    try {
      await loadAndClassifySessions();
    } catch (error) {
      displayError('export-progress', '加载失败: ' + error);
    }
  });

  // 未导出列表全选
  document.getElementById('select-all-unexported')?.addEventListener('click', () => {
    const checkboxes = document.querySelectorAll('#unexported-scroll .session-checkbox');
    const allChecked = Array.from(checkboxes).every(cb => cb.checked);

    checkboxes.forEach(cb => cb.checked = !allChecked);
    updateSelectedCount();

    // 更新按钮文本
    document.getElementById('select-all-unexported').textContent = allChecked ? '全选' : '取消全选';
  });

  // 已导出列表全选
  document.getElementById('select-all-exported')?.addEventListener('click', () => {
    const checkboxes = document.querySelectorAll('#exported-scroll .session-checkbox');
    const allChecked = Array.from(checkboxes).every(cb => cb.checked);

    checkboxes.forEach(cb => cb.checked = !allChecked);
    updateSelectedCount();

    // 更新按钮文本
    document.getElementById('select-all-exported').textContent = allChecked ? '全选' : '取消全选';
  });

  // 批量标记为已导出
  document.getElementById('mark-exported')?.addEventListener('click', async () => {
    const checkboxes = document.querySelectorAll('#unexported-scroll .session-checkbox:checked');

    if (checkboxes.length === 0) {
      alert('请先选择要标记的会话');
      return;
    }

    const selectedUrls = Array.from(checkboxes).map(cb =>
      cb.closest('.session-item').dataset.url
    );

    try {
      // 加载现有记录
      const stored = await chrome.storage.local.get(['geminiExportRecords']);
      const records = stored.geminiExportRecords || [];

      // 添加新记录
      selectedUrls.forEach(url => {
        const session = cachedAllSessions.find(s => s.url === url);

        records.push({
          url: url,
          title: session.title,
          messageCount: 0,
          exportTime: new Date().toISOString(),
          manuallyMarked: true
        });
      });

      // 保存到 storage
      await chrome.storage.local.set({ geminiExportRecords: records });

      // 刷新显示
      await loadAndClassifySessions();

      // 刷新已导出记录显示
      await loadAndDisplayExportHistory();

      alert(`✅ 已标记 ${selectedUrls.length} 个会话为已导出`);

    } catch (error) {
      alert('标记失败: ' + error);
    }
  });

  // 批量标记为未导出
  document.getElementById('mark-unexported')?.addEventListener('click', async () => {
    const checkboxes = document.querySelectorAll('#exported-scroll .session-checkbox:checked');

    if (checkboxes.length === 0) {
      alert('请先选择要取消标记的会话');
      return;
    }

    const selectedUrls = Array.from(checkboxes).map(cb =>
      cb.closest('.session-item').dataset.url
    );

    try {
      // 加载现有记录
      const stored = await chrome.storage.local.get(['geminiExportRecords']);
      const records = stored.geminiExportRecords || [];

      // 移除选中的记录
      const newRecords = records.filter(r => !selectedUrls.includes(r.url));

      // 保存到 storage
      await chrome.storage.local.set({ geminiExportRecords: newRecords });

      // 刷新显示
      await loadAndClassifySessions();

      // 刷新已导出记录显示
      await loadAndDisplayExportHistory();

      alert(`⏸ 已移除 ${selectedUrls.length} 个会话的导出标记`);

    } catch (error) {
      alert('移除失败: ' + error);
    }
  });

  // ============================================
  // 断点续传相关按钮
  // ============================================

  // 暂停导出
  document.getElementById('pause-export')?.addEventListener('click', async () => {
    try {
      await chrome.storage.local.set({ geminiExportPaused: true });
      const progressDiv = document.getElementById('export-progress');
      progressDiv.innerHTML = '<div class="result-item error"><div class="message">⏸ 导出已暂停，点击"开始/继续导出"可继续</div></div>';
    } catch (error) {
      displayError('export-progress', '暂停失败: ' + error);
    }
  });

  // 清除已导出记录按钮
  document.getElementById('clear-progress')?.addEventListener('click', async () => {
    try {
      await chrome.storage.local.remove(['geminiExportRecords', 'geminiExportPaused', 'geminiLastExportTime']);

      const historyDiv = document.getElementById('export-history');
      const progressDiv = document.getElementById('export-progress');
      const resultDiv = document.getElementById('export-result');

      historyDiv.innerHTML = '<div class="placeholder">暂无已导出记录</div>';
      progressDiv.innerHTML = '<div class="placeholder">已导出记录已清除，可以重新开始</div>';
      resultDiv.innerHTML = '<div class="placeholder">导出结果将在此显示</div>';

      // 同时清除会话管理列表
      document.getElementById('exported-scroll').innerHTML = '<div class="placeholder">加载后显示已导出的会话</div>';
      document.getElementById('unexported-scroll').innerHTML = '<div class="placeholder">加载后显示未导出的会话</div>';
      document.getElementById('exported-count').textContent = '0个';
      document.getElementById('unexported-count').textContent = '0个';

      console.log('✅ Export records cleared');
    } catch (error) {
      displayError('export-progress', '清除失败: ' + error);
    }
  });

  // 自动化批量导出所有会话
  document.getElementById('auto-export')?.addEventListener('click', async () => {
    try {
      // 恢复暂停状态（如果之前暂停了）
      await chrome.storage.local.set({ geminiExportPaused: false });

      // 显示开始状态
      const progressDiv = document.getElementById('export-progress');
      const resultDiv = document.getElementById('export-result');

      // 显示已导出的记录数量提示
      const stored = await chrome.storage.local.get(['geminiExportRecords']);
      const alreadyExported = stored.geminiExportRecords?.length || 0;

      if (alreadyExported > 0) {
        progressDiv.innerHTML = `<div class="result-item success">
          <div class="message">🔄 继续导出...（已跳过 ${alreadyExported} 个已导出的会话）</div>
        </div>`;
      } else {
        progressDiv.innerHTML = '<div class="result-item success"><div class="message">🔄 开始自动化批量导出...</div></div>';
      }

      resultDiv.innerHTML = '<div class="placeholder">正在导出会话，每个会话将自动下载...</div>';

      const result = await sendMessageToContentScript('auto_export_all');

      // 导出完成后刷新已导出记录显示
      await loadAndDisplayExportHistory();

      // 显示结果
      if (result.success) {
        progressDiv.innerHTML = `<div class="result-item success">
          <div class="message">${result.message}</div>
        </div>`;

        // 显示详细统计
        let html = `<div class="result-item success">
          <div class="message">✅ 批量导出完成！</div>
        </div>`;

        html += `<div class="export-stats">
          <div class="info-title">导出统计:</div>
          <div class="info-item"><span>总数:</span> ${result.totalChats} 个会话</div>
          <div class="info-item"><span>成功:</span> ${result.exportedCount} 个</div>
          <div class="info-item"><span>失败:</span> ${result.failedCount} 个</div>
          <div class="info-item"><span>保存位置:</span> Downloads/gemini-export/</div>
        </div>`;

        resultDiv.innerHTML = html;

      } else {
        displayError('export-progress', result.message || '导出失败');
        displayError('export-result', result.message || '导出失败');
      }

    } catch (error) {
      displayError('export-progress', error);
      displayError('export-result', error);
    }
  });
});

console.log('Popup script ready');

  document.getElementById('chat-2')?.addEventListener('click', async () => {
    try {
      const result = await sendMessageToContentScript('chat_scrollIntoView');
      displayResult('chat-result', result);
    } catch (error) {
      displayError('chat-result', error);
    }
  });

  document.getElementById('chat-3')?.addEventListener('click', async () => {
    try {
      const result = await sendMessageToContentScript('chat_wheel_event');
      displayResult('chat-result', result);
    } catch (error) {
      displayError('chat-result', error);
    }
  });

  document.getElementById('chat-4')?.addEventListener('click', async () => {
    try {
      const result = await sendMessageToContentScript('chat_keyboard');
      displayResult('chat-result', result);
    } catch (error) {
      displayError('chat-result', error);
    }
  });

  document.getElementById('chat-5')?.addEventListener('click', async () => {
    try {
      const result = await sendMessageToContentScript('chat_scrollBy');
      displayResult('chat-result', result);
    } catch (error) {
      displayError('chat-result', error);
    }
  });

  document.getElementById('chat-6')?.addEventListener('click', async () => {
    try {
      const result = await sendMessageToContentScript('chat_smooth_scroll');
      displayResult('chat-result', result);
    } catch (error) {
      displayError('chat-result', error);
    }
  });

  document.getElementById('chat-info')?.addEventListener('click', async () => {
    try {
      const result = await sendMessageToContentScript('chat_info');
      displayResult('chat-result', result);
    } catch (error) {
      displayError('chat-result', error);
    }
  });

  // 检测所有容器
  document.getElementById('detect-all')?.addEventListener('click', async () => {
    try {
      const result = await sendMessageToContentScript('detect_all');
      displayResult('info-output', result);
    } catch (error) {
      displayError('info-output', error);
    }
  });

  // 获取聊天标题
  document.getElementById('get-titles')?.addEventListener('click', async () => {
    try {
      const result = await sendMessageToContentScript('get_all_titles');
      displayResult('titles-result', result);
    } catch (error) {
      displayError('titles-result', error);
    }
  });

  // 保存标题到本地
  document.getElementById('save-titles')?.addEventListener('click', () => {
    saveTitlesToFile();
  });

  // 进入下一个会话
  document.getElementById('enter-chat')?.addEventListener('click', async () => {
    try {
      const result = await sendMessageToContentScript('enter_next_chat');
      displayResult('titles-result', result);
    } catch (error) {
      displayError('titles-result', error);
    }
  });

  // ============================================
  // 断点续传相关按钮
  // ============================================

  // 暂停导出
  document.getElementById('pause-export')?.addEventListener('click', async () => {
    try {
      await chrome.storage.local.set({ geminiExportPaused: true });
      const progressDiv = document.getElementById('export-progress');
      progressDiv.innerHTML = '<div class="result-item error"><div class="message">⏸ 导出已暂停，点击"开始/继续导出"可继续</div></div>';
    } catch (error) {
      displayError('export-progress', '暂停失败: ' + error);
    }
  });

  // ============================================
  // 会话导出状态管理相关按钮
  // ============================================

  // 加载会话列表
  document.getElementById('load-sessions')?.addEventListener('click', async () => {
    try {
      await loadAndClassifySessions();
    } catch (error) {
      displayError('export-progress', '加载失败: ' + error);
    }
  });

  // 未导出列表全选
  document.getElementById('select-all-unexported')?.addEventListener('click', () => {
    const checkboxes = document.querySelectorAll('#unexported-scroll .session-checkbox');
    const allChecked = Array.from(checkboxes).every(cb => cb.checked);

    checkboxes.forEach(cb => cb.checked = !allChecked);
    updateSelectedCount();

    // 更新按钮文本
    document.getElementById('select-all-unexported').textContent = allChecked ? '全选' : '取消全选';
  });

  // 已导出列表全选
  document.getElementById('select-all-exported')?.addEventListener('click', () => {
    const checkboxes = document.querySelectorAll('#exported-scroll .session-checkbox');
    const allChecked = Array.from(checkboxes).every(cb => cb.checked);

    checkboxes.forEach(cb => cb.checked = !allChecked);
    updateSelectedCount();

    // 更新按钮文本
    document.getElementById('select-all-exported').textContent = allChecked ? '全选' : '取消全选';
  });

  // 批量标记为已导出
  document.getElementById('mark-exported')?.addEventListener('click', async () => {
    const checkboxes = document.querySelectorAll('#unexported-scroll .session-checkbox:checked');

    if (checkboxes.length === 0) {
      alert('请先选择要标记的会话');
      return;
    }

    const selectedUrls = Array.from(checkboxes).map(cb =>
      cb.closest('.session-item').dataset.url
    );

    try {
      // 加载现有记录
      const stored = await chrome.storage.local.get(['geminiExportRecords']);
      const records = stored.geminiExportRecords || [];

      // 添加新记录
      selectedUrls.forEach(url => {
        const session = cachedAllSessions.find(s => s.url === url);

        records.push({
          url: url,
          title: session.title,
          messageCount: 0,
          exportTime: new Date().toISOString(),
          manuallyMarked: true
        });
      });

      // 保存到 storage
      await chrome.storage.local.set({ geminiExportRecords: records });

      // 刷新显示
      await loadAndClassifySessions();

      // 刷新已导出记录显示
      await loadAndDisplayExportHistory();

      alert(`✅ 已标记 ${selectedUrls.length} 个会话为已导出`);

    } catch (error) {
      alert('标记失败: ' + error);
    }
  });

  // 批量标记为未导出
  document.getElementById('mark-unexported')?.addEventListener('click', async () => {
    const checkboxes = document.querySelectorAll('#exported-scroll .session-checkbox:checked');

    if (checkboxes.length === 0) {
      alert('请先选择要取消标记的会话');
      return;
    }

    const selectedUrls = Array.from(checkboxes).map(cb =>
      cb.closest('.session-item').dataset.url
    );

    try {
      // 加载现有记录
      const stored = await chrome.storage.local.get(['geminiExportRecords']);
      const records = stored.geminiExportRecords || [];

      // 移除选中的记录
      const newRecords = records.filter(r => !selectedUrls.includes(r.url));

      // 保存到 storage
      await chrome.storage.local.set({ geminiExportRecords: newRecords });

      // 刷新显示
      await loadAndClassifySessions();

      // 刷新已导出记录显示
      await loadAndDisplayExportHistory();

      alert(`⏸ 已移除 ${selectedUrls.length} 个会话的导出标记`);

    } catch (error) {
      alert('移除失败: ' + error);
    }
  });

  // 清除已导出记录按钮
  document.getElementById('clear-progress')?.addEventListener('click', async () => {
    try {
      await chrome.storage.local.remove(['geminiExportRecords', 'geminiExportPaused', 'geminiLastExportTime']);

      const historyDiv = document.getElementById('export-history');
      const progressDiv = document.getElementById('export-progress');
      const resultDiv = document.getElementById('export-result');

      historyDiv.innerHTML = '<div class="placeholder">暂无已导出记录</div>';
      progressDiv.innerHTML = '<div class="placeholder">已导出记录已清除，可以重新开始</div>';
      resultDiv.innerHTML = '<div class="placeholder">导出结果将在此显示</div>';

      // 同时清除会话管理列表
      document.getElementById('exported-scroll').innerHTML = '<div class="placeholder">加载后显示已导出的会话</div>';
      document.getElementById('unexported-scroll').innerHTML = '<div class="placeholder">加载后显示未导出的会话</div>';
      document.getElementById('exported-count').textContent = '0个';
      document.getElementById('unexported-count').textContent = '0个';

      console.log('✅ Export records cleared');
    } catch (error) {
      displayError('export-progress', '清除失败: ' + error);
    }
  });

  // 自动化批量导出所有会话
  document.getElementById('auto-export')?.addEventListener('click', async () => {
    try {
      // 恢复暂停状态（如果之前暂停了）
      await chrome.storage.local.set({ geminiExportPaused: false });

      // 显示开始状态
      const progressDiv = document.getElementById('export-progress');
      const resultDiv = document.getElementById('export-result');

      // 显示已导出的记录数量提示
      const stored = await chrome.storage.local.get(['geminiExportRecords']);
      const alreadyExported = stored.geminiExportRecords?.length || 0;

      if (alreadyExported > 0) {
        progressDiv.innerHTML = `<div class="result-item success">
          <div class="message">🔄 继续导出...（已跳过 ${alreadyExported} 个已导出的会话）</div>
        </div>`;
      } else {
        progressDiv.innerHTML = '<div class="result-item success"><div class="message">🔄 开始自动化批量导出...</div></div>';
      }

      resultDiv.innerHTML = '<div class="placeholder">正在导出会话，每个会话将自动下载...</div>';

      const result = await sendMessageToContentScript('auto_export_all');

      // 导出完成后刷新已导出记录显示
      await loadAndDisplayExportHistory();

      // 显示结果
      if (result.success) {
        progressDiv.innerHTML = `<div class="result-item success">
          <div class="message">${result.message}</div>
        </div>`;

        // 显示详细统计
        let html = `<div class="result-item success">
          <div class="message">✅ 批量导出完成！</div>
        </div>`;

        html += `<div class="export-stats">
          <div class="info-title">导出统计:</div>
          <div class="info-item"><span>总数:</span> ${result.totalChats} 个会话</div>
          <div class="info-item"><span>成功:</span> ${result.exportedCount} 个</div>
          <div class="info-item"><span>失败:</span> ${result.failedCount} 个</div>
          <div class="info-item"><span>保存位置:</span> Downloads 文件夹</div>
        </div>`;

        resultDiv.innerHTML = html;

      } else {
        displayError('export-progress', result.message || '导出失败');
        displayError('export-result', result.message || '导出失败');
      }

    } catch (error) {
      displayError('export-progress', error);
      displayError('export-result', error);
    }
  });
});

console.log('Popup script ready');