// Gemini Scroll Tester - Popup Script

console.log('Popup script loaded');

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
// 事件监听器
// ============================================

document.addEventListener('DOMContentLoaded', () => {
  console.log('Popup DOM loaded');

  // Sidebar 滚动方法
  document.getElementById('sidebar-1')?.addEventListener('click', async () => {
    try {
      const result = await sendMessageToContentScript('sidebar_scrollTop_down');
      displayResult('sidebar-result', result);
    } catch (error) {
      displayError('sidebar-result', error);
    }
  });

  document.getElementById('sidebar-1b')?.addEventListener('click', async () => {
    try {
      const result = await sendMessageToContentScript('sidebar_scrollTop_up');
      displayResult('sidebar-result', result);
    } catch (error) {
      displayError('sidebar-result', error);
    }
  });

  document.getElementById('sidebar-2')?.addEventListener('click', async () => {
    try {
      const result = await sendMessageToContentScript('sidebar_scrollIntoView');
      displayResult('sidebar-result', result);
    } catch (error) {
      displayError('sidebar-result', error);
    }
  });

  document.getElementById('sidebar-3')?.addEventListener('click', async () => {
    try {
      const result = await sendMessageToContentScript('sidebar_wheel_event');
      displayResult('sidebar-result', result);
    } catch (error) {
      displayError('sidebar-result', error);
    }
  });

  document.getElementById('sidebar-4')?.addEventListener('click', async () => {
    try {
      const result = await sendMessageToContentScript('sidebar_keyboard');
      displayResult('sidebar-result', result);
    } catch (error) {
      displayError('sidebar-result', error);
    }
  });

  document.getElementById('sidebar-5')?.addEventListener('click', async () => {
    try {
      const result = await sendMessageToContentScript('sidebar_scrollTo');
      displayResult('sidebar-result', result);
    } catch (error) {
      displayError('sidebar-result', error);
    }
  });

  document.getElementById('sidebar-info')?.addEventListener('click', async () => {
    try {
      const result = await sendMessageToContentScript('sidebar_info');
      displayResult('sidebar-result', result);
    } catch (error) {
      displayError('sidebar-result', error);
    }
  });

  // Chat 滚动方法
  document.getElementById('chat-1')?.addEventListener('click', async () => {
    try {
      const result = await sendMessageToContentScript('chat_scrollTop_down');
      displayResult('chat-result', result);
    } catch (error) {
      displayError('chat-result', error);
    }
  });

  document.getElementById('chat-1b')?.addEventListener('click', async () => {
    try {
      const result = await sendMessageToContentScript('chat_scrollTop_up');
      displayResult('chat-result', result);
    } catch (error) {
      displayError('chat-result', error);
    }
  });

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
});

console.log('Popup script ready');