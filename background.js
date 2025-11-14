// 模拟 API 端点，因为现在是模拟功能
const API_ENDPOINT = "MOCK_API_ENDPOINT";

// 用于存储等待 content script 准备就绪的 tabId
const pendingTabs = new Set();

// 用于存储待执行的操作指令，以便在用户确认后执行
let actionsToExecuteOnConfirmation = {};

// 创建右键菜单
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "analyzePage",
    title: "使用AI灵犀助手分析当前页面",
    contexts: ["page"]
  });
  chrome.contextMenus.create({
    id: "analyzeSelection",
    title: "使用AI灵犀助手分析选中文字",
    contexts: ["selection"]
  });
});

// 监听右键菜单点击事件
chrome.contextMenus.onClicked.addListener((info, tab) => {
  let contentToAnalyze = '';
  let analysisType = '';

  if (info.menuItemId === "analyzePage") {
    analysisType = 'page';
    chrome.runtime.sendMessage({ type: 'debug', data: '右键菜单点击事件触发：分析整个页面。' });
  } else if (info.menuItemId === "analyzeSelection") {
    analysisType = 'selection';
    contentToAnalyze = info.selectionText;
    chrome.runtime.sendMessage({ type: 'debug', data: '右键菜单点击事件触发：分析选中文字。' });
  } else {
    return; // Not our menu item
  }

  // 检查是否是 chrome:// URL
  if (tab.url && tab.url.startsWith('chrome://')) {
    chrome.tabs.sendMessage(tab.id, { type: 'displayErrorInModal', data: '无法在 Chrome 内部页面上运行AI分析。请在普通网页上使用。' });
    return;
  }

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
      chrome.tabs.sendMessage(tab.id, { type: 'displayErrorInModal', data: errorMessage });
      pendingTabs.delete(tab.id); // 移除等待状态
    } else {
      chrome.runtime.sendMessage({ type: 'debug', data: `content.js 注入成功到 Tab ID: ${tab.id}` });
      // 实际的消息发送将在 contentScriptReady 消息中处理
      // 传递分析类型和内容
      chrome.tabs.sendMessage(tab.id, { type: "capturePageContent", analysisType: analysisType, content: contentToAnalyze });
    }
  });
});

// 监听来自内容脚本的消息
chrome.runtime.onMessage.addListener(async (message, sender, sendResponse) => { // 将回调函数标记为 async
  if (message.type === "contentScriptReady") {
    chrome.runtime.sendMessage({ type: 'debug', data: `收到 contentScriptReady 消息来自 Tab ID: ${sender.tab.id}` });
    // 收到 content script 准备就绪的信号
    if (pendingTabs.has(sender.tab.id)) {
      pendingTabs.delete(sender.tab.id); // 移除等待状态
      chrome.tabs.sendMessage(sender.tab.id, { type: 'displayLoadingInModal', data: '正在捕获页面内容...' });
      chrome.runtime.sendMessage({ type: 'debug', data: `Tab ID ${sender.tab.id} 已准备好，发送 capturePageContent。` });
      // 现在 content script 已经准备好，发送捕获网页内容的指令
      chrome.tabs.sendMessage(sender.tab.id, { type: "capturePageContent" });
    }
    sendResponse({ status: 'ready' });
  } else if (message.type === "pageContent") {
    chrome.runtime.sendMessage({ type: 'debug', data: `收到页面内容来自 Tab ID: ${sender.tab.id}，内容长度: ${message.data.length}` });
    const pageContent = message.data;
    
    // 模拟 API 调用
    chrome.tabs.sendMessage(sender.tab.id, { type: 'displayLoadingInModal', data: '正在模拟分析页面内容...' });
    chrome.runtime.sendMessage({ type: 'debug', data: '正在模拟调用大模型API。' });

    // 模拟延迟 (减少到 1 秒)
    await new Promise(resolve => setTimeout(resolve, 1000));

    const mockAnalysisResult = `水调歌头·明月几时有
    
    明月几时有？把酒问青天。
    不知天上宫阙，今夕是何年。
    我欲乘风归去，又恐琼楼玉宇，高处不胜寒。
    起舞弄清影，何似在人间。
    
    转朱阁，低绮户，照无眠。
    不应有恨，何事长向别时圆？
    人有悲欢离合，月有阴晴圆缺，此事古难全。
    但愿人长久，千里共婵娟。
    
    （模拟分析：此网页内容富有诗意，表达了作者对宇宙的思考和对人生的感悟。）`;

    const mockActionsToExecute = [
      { "type": "fillInput", "selector": "#search-input", "value": "模拟搜索内容" },
      { "type": "clickElement", "selector": "#submit-button" }
    ];

    // 存储待执行的操作指令，以便在用户确认后执行
    actionsToExecuteOnConfirmation[sender.tab.id] = mockActionsToExecute;

    // 模拟逐字输出
    for (let i = 0; i < mockAnalysisResult.length; i++) {
      const char = mockAnalysisResult.charAt(i);
      chrome.tabs.sendMessage(sender.tab.id, { type: 'updateModalContent', data: char, append: true });
      await new Promise(resolve => setTimeout(resolve, 20)); // 逐字输出延迟
    }

    // 确保最终结果显示在模态弹窗中 (如果需要，可以再次发送完整内容，但逐字输出已经完成)
    // chrome.tabs.sendMessage(sender.tab.id, { type: 'displayAnalysisInModal', data: mockAnalysisResult });
    // 逐字输出完成后，发送一个最终消息，确保模态弹窗显示完整内容
    chrome.tabs.sendMessage(sender.tab.id, { type: 'displayAnalysisInModal', data: mockAnalysisResult });

  } else if (message.type === "actionResult") {
    chrome.runtime.sendMessage({ type: 'debug', data: `收到操作结果来自 Tab ID: ${sender.tab.id} - ${message.data}` });
    // 可以选择在模态弹窗中显示操作结果
    chrome.tabs.sendMessage(sender.tab.id, { type: 'updateModalContent', data: `\n操作完成: ${message.data}`, append: true });
  } else if (message.type === "executeConfirmedActions") {
    // 用户点击了“确认执行”按钮
    const tabId = sender.tab.id;
    const actions = actionsToExecuteOnConfirmation[tabId];
    if (actions && actions.length > 0) {
      chrome.runtime.sendMessage({ type: 'debug', data: `用户确认执行 ${actions.length} 条操作指令到 Tab ID: ${tabId}` });
      chrome.tabs.sendMessage(tabId, { type: "executeActions", actions: actions });
      delete actionsToExecuteOnConfirmation[tabId]; // 清除已执行的操作
    } else {
      chrome.runtime.sendMessage({ type: 'debug', data: `Tab ID ${tabId} 没有待执行的操作指令。` });
    }
  } else if (message.type === "debug") {
    // 转发 content.js 的调试信息到 background 的控制台
    console.log(`[Content Debug - Tab ${sender.tab.id}]: ${message.data}`);
  }
  sendResponse({ status: 'received' });
});
