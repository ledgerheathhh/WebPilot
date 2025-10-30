const API_ENDPOINT = "https://api-inference.modelscope.cn/v1/chat/completions"; // DashScope API 端点
// 请确保您已在插件弹窗中设置正确的 DASHSCOPE_API_KEY。

// 用于存储等待 content script 准备就绪的 tabId
const pendingTabs = new Set();

// 创建右键菜单
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "analyzePage",
    title: "使用AI分析当前页面",
    contexts: ["page"]
  });
});

// 监听右键菜单点击事件
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "analyzePage") {
    chrome.runtime.sendMessage({ type: 'debug', data: '右键菜单点击事件触发。' });

    // 检查是否是 chrome:// URL
    if (tab.url && tab.url.startsWith('chrome://')) {
      chrome.runtime.sendMessage({ type: 'error', data: '无法在 Chrome 内部页面上运行AI分析。请在普通网页上使用。' });
      return;
    }

    // 向 popup 发送加载状态
    chrome.runtime.sendMessage({ type: 'loading' });

    // 标记此 tab 正在等待 content script 准备就绪
    pendingTabs.add(tab.id);
    chrome.runtime.sendMessage({ type: 'debug', data: `正在注入 content.js 到 Tab ID: ${tab.id}` });

    // 注入内容脚本
    chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js']
    }, (injectionResults) => {
      if (chrome.runtime.lastError) {
        const errorMessage = `脚本注入失败: ${chrome.runtime.lastError.message}`;
        console.error(errorMessage);
        chrome.runtime.sendMessage({ type: 'error', data: errorMessage });
        pendingTabs.delete(tab.id); // 移除等待状态
      } else {
        chrome.runtime.sendMessage({ type: 'debug', data: `content.js 注入成功到 Tab ID: ${tab.id}` });
      }
      // 实际的消息发送将在 contentScriptReady 消息中处理
    });
  }
});

// 监听来自内容脚本的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "contentScriptReady") {
    chrome.runtime.sendMessage({ type: 'debug', data: `收到 contentScriptReady 消息来自 Tab ID: ${sender.tab.id}` });
    // 收到 content script 准备就绪的信号
    if (pendingTabs.has(sender.tab.id)) {
      pendingTabs.delete(sender.tab.id); // 移除等待状态
      chrome.runtime.sendMessage({ type: 'debug', data: `Tab ID ${sender.tab.id} 已准备好，发送 capturePageContent。` });
      // 现在 content script 已经准备好，发送捕获网页内容的指令
      chrome.tabs.sendMessage(sender.tab.id, { type: "capturePageContent" });
    }
    sendResponse({ status: 'ready' });
  } else if (message.type === "pageContent") {
    chrome.runtime.sendMessage({ type: 'debug', data: `收到页面内容来自 Tab ID: ${sender.tab.id}，内容长度: ${message.data.length}` });
    const pageContent = message.data;
    
    // 获取 API 密钥
    chrome.storage.sync.get('apiKey', async (data) => {
      const apiKey = data.apiKey;
      if (!apiKey) {
        chrome.runtime.sendMessage({ type: 'error', data: '请在插件弹窗中设置API Key。' });
        return;
      }
      chrome.runtime.sendMessage({ type: 'debug', data: 'API Key 已获取，正在调用大模型API。' });

      try {
        // 发送网页内容给大模型API
        const response = await fetch(API_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}` // 假设使用Bearer Token认证
          },
          body: JSON.stringify({
            "model": "Qwen/Qwen2.5-VL-72B-Instruct", // 使用用户提供的模型名称
            "messages": [
              {
                "role": "system",
                "content": "你是一个有用的助手，可以分析网页内容并根据指令操作网页。"
              },
              {
                "role": "user", 
                "content": `请分析以下网页内容并提供操作指令（结构化JSON对象，例如：[{ "type": "fillInput", "selector": "#username", "value": "testuser" }]）或总结：\n\n${pageContent}`
              }
            ]
          })
        });

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }

        const apiResponse = await response.json();
        chrome.runtime.sendMessage({ type: 'debug', data: '大模型API调用成功，收到结果。' });
        
        // 假设 DashScope 返回的结构是 { choices: [{ message: { content: "..." } }] }
        // 并且 content 包含 JSON 格式的 actions 和 analysis
        let analysisResult = "无分析结果";
        let actionsToExecute = [];

        if (apiResponse.choices && apiResponse.choices.length > 0 && apiResponse.choices[0].message && apiResponse.choices[0].message.content) {
          const content = apiResponse.choices[0].message.content;
          try {
            const parsedContent = JSON.parse(content);
            if (parsedContent.actions) {
              actionsToExecute = parsedContent.actions;
            }
            if (parsedContent.analysis) {
              analysisResult = parsedContent.analysis;
            } else {
              analysisResult = content; // 如果没有明确的 analysis 字段，则显示整个内容
            }
          } catch (e) {
            // 如果内容不是 JSON，则直接作为分析结果
            analysisResult = content;
          }
        }

        // 如果有操作指令，发送给内容脚本执行
        if (actionsToExecute.length > 0) {
          chrome.runtime.sendMessage({ type: 'debug', data: `发送 ${actionsToExecute.length} 条操作指令到 Tab ID: ${sender.tab.id}` });
          chrome.tabs.sendMessage(sender.tab.id, { type: "executeActions", actions: actionsToExecute });
        }

        // 将分析结果发送给 popup 显示
        chrome.runtime.sendMessage({ type: 'displayResult', data: analysisResult });

      } catch (error) {
        console.error("Error calling LLM API:", error);
        chrome.runtime.sendMessage({ type: 'error', data: `API请求失败: ${error.message}` });
      }
    });
  } else if (message.type === "actionResult") {
    chrome.runtime.sendMessage({ type: 'debug', data: `收到操作结果来自 Tab ID: ${sender.tab.id} - ${message.data}` });
    // 可以选择在 popup 中显示操作结果
    chrome.runtime.sendMessage({ type: 'displayResult', data: `操作完成: ${message.data}` });
  }
  sendResponse({ status: 'received' });
});
