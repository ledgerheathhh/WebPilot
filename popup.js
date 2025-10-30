document.addEventListener('DOMContentLoaded', () => {
  const apiKeyInput = document.getElementById('api-key-input');
  const saveApiKeyButton = document.getElementById('save-api-key');
  const resultDiv = document.getElementById('result');

  // Load API Key from storage
  chrome.storage.sync.get('apiKey', (data) => {
    if (data.apiKey) {
      apiKeyInput.value = data.apiKey;
    }
  });

  // Save API Key to storage
  saveApiKeyButton.addEventListener('click', () => {
    const apiKey = apiKeyInput.value;
    chrome.storage.sync.set({ apiKey: apiKey }, () => {
      alert('API Key saved!');
    });
  });

  // Listen for messages from background script to display results
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'displayResult') {
      resultDiv.textContent = message.data;
    } else if (message.type === 'loading') {
      resultDiv.textContent = '正在分析中...';
      resultDiv.classList.add('loading');
      resultDiv.style.color = 'black'; // 恢复默认颜色
    } else if (message.type === 'error') {
      resultDiv.textContent = '错误: ' + message.data;
      resultDiv.classList.remove('loading');
      resultDiv.style.color = 'red';
    } else if (message.type === 'debug') {
      // 显示调试信息，可以追加到结果区域或者单独的调试区域
      resultDiv.textContent += '\n[DEBUG] ' + message.data;
      resultDiv.scrollTop = resultDiv.scrollHeight; // 滚动到底部
    }
    sendResponse({ status: 'received' });
  });
});
