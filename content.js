// 监听来自 background 脚本的消息
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "capturePageContent") {
    // 捕获当前网页的可见内容
    const pageContent = document.body.innerText; // 简单示例，可以根据需要进行更复杂的DOM遍历
    chrome.runtime.sendMessage({ type: "pageContent", data: pageContent });
    sendResponse({ status: "content captured" });
  } else if (message.type === "executeActions") {
    const actions = message.actions;
    executeWebActions(actions);
    sendResponse({ status: "actions executed" });
  }
});

// 在内容脚本加载后立即发送一个“已准备好”的消息
chrome.runtime.sendMessage({ type: "contentScriptReady" });


// 执行大模型指令的函数
function executeWebActions(actions) {
  actions.forEach(action => {
    try {
      switch (action.type) {
        case "fillInput":
          const inputElement = document.querySelector(action.selector);
          if (inputElement) {
            inputElement.value = action.value;
            // 触发 input 事件，确保一些框架能够响应
            inputElement.dispatchEvent(new Event('input', { bubbles: true }));
            inputElement.dispatchEvent(new Event('change', { bubbles: true }));
            chrome.runtime.sendMessage({ type: "actionResult", data: `填写输入框 ${action.selector} 成功` });
          } else {
            chrome.runtime.sendMessage({ type: "actionResult", data: `未找到输入框 ${action.selector}` });
          }
          break;
        case "clickElement":
          const clickElement = document.querySelector(action.selector);
          if (clickElement) {
            clickElement.click();
            chrome.runtime.sendMessage({ type: "actionResult", data: `点击元素 ${action.selector} 成功` });
          } else {
            chrome.runtime.sendMessage({ type: "actionResult", data: `未找到元素 ${action.selector}` });
          }
          break;
        case "scrollTo":
          const scrollElement = document.querySelector(action.selector);
          if (scrollElement) {
            scrollElement.scrollIntoView({ behavior: 'smooth' });
            chrome.runtime.sendMessage({ type: "actionResult", data: `滚动到元素 ${action.selector} 成功` });
          } else {
            window.scrollTo(action.x, action.y);
            chrome.runtime.sendMessage({ type: "actionResult", data: `滚动到坐标 (${action.x}, ${action.y}) 成功` });
          }
          break;
        // 可以添加更多操作类型，例如 selectOption, submitForm 等
        default:
          chrome.runtime.sendMessage({ type: "actionResult", data: `未知操作类型: ${action.type}` });
      }
    } catch (error) {
      console.error("Error executing action:", action, error);
      chrome.runtime.sendMessage({ type: "actionResult", data: `执行操作失败: ${action.type} - ${error.message}` });
    }
  });
}
