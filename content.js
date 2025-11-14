(function() {
  // 模态弹窗的 HTML 结构和 CSS 样式
  const MODAL_ID = 'ai-assistant-modal';
  const MODAL_CONTENT_ID = 'ai-assistant-modal-content';
  const ANIMATION_OVERLAY_ID = 'ai-assistant-animation-overlay';

  function createModal() {
    let modal = document.getElementById(MODAL_ID);
    if (!modal) {
      modal = document.createElement('div');
      modal.id = MODAL_ID;
      modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: rgba(0, 0, 0, 0.5);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 99999;
        font-family: Arial, sans-serif; /* Ensure consistent font */
        transition: opacity 0.3s ease-in-out; /* Add transition for smooth appearance */
        opacity: 0; /* Start hidden */
      `;

      const modalContent = document.createElement('div');
      modalContent.id = MODAL_CONTENT_ID;
      modalContent.style.cssText = `
        background-color: white;
        padding: 20px;
        border-radius: 8px;
        box-shadow: 0 4px 8px rgba(0, 0, 0, 0.2);
        max-width: 600px;
        max-height: 80vh;
        overflow-y: auto;
        position: relative;
      color: black; /* Ensure text is visible */
    `;

    // Create close button
    const closeButton = document.createElement('button');
    closeButton.textContent = 'X';
    closeButton.style.cssText = `
      position: absolute;
      top: 10px;
      right: 10px;
      background-color: #f44336; /* Make it more visible */
      color: white;
      border: none;
      border-radius: 50%; /* Make it round */
      width: 30px;
      height: 30px;
      font-size: 1em;
      cursor: pointer;
      z-index: 100001; /* Ensure it's above everything else in the modal */
    `;
    closeButton.onclick = closeModal;
    modal.appendChild(closeButton); // Append to modal directly

    // Add button container
    const buttonContainer = document.createElement('div');
    buttonContainer.style.cssText = `
      margin-top: 20px;
      text-align: right;
      z-index: 100000; /* Ensure buttons are clickable */
    `;

      const confirmButton = document.createElement('button');
      confirmButton.textContent = '确认执行';
      confirmButton.style.cssText = `
        padding: 8px 15px;
        margin-left: 10px;
        background-color: #4CAF50;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 1em;
      `;
      confirmButton.onclick = () => {
        // Send message to background to execute actions
        chrome.runtime.sendMessage({ type: "executeConfirmedActions" });
        closeModal();
      };

      const cancelButton = document.createElement('button');
      cancelButton.textContent = '取消';
      cancelButton.style.cssText = `
        padding: 8px 15px;
        background-color: #f44336;
        color: white;
        border: none;
        border-radius: 4px;
        cursor: pointer;
        font-size: 1em;
      `;
      cancelButton.onclick = closeModal;

      buttonContainer.appendChild(cancelButton);
      buttonContainer.appendChild(confirmButton);
      modalContent.appendChild(buttonContainer); // Append button container to modal content

      modal.appendChild(modalContent);
      document.body.appendChild(modal);
      setTimeout(() => modal.style.opacity = '1', 10); // Small delay to ensure transition
    }
    modal.style.display = 'flex'; // Show modal
    return document.getElementById(MODAL_CONTENT_ID); // Return the content div
  }

  function updateModalContent(content, append = false, isError = false) {
    const modalContentDiv = document.getElementById(MODAL_CONTENT_ID);
    if (modalContentDiv) {
      // Clear previous content if not appending
      if (!append) {
        modalContentDiv.innerHTML = '';
      }

      if (append) {
        modalContentDiv.textContent += content;
        modalContentDiv.scrollTop = modalContentDiv.scrollHeight; // Scroll to bottom
      } else {
        // Simulate typing effect
        let i = 0;
        // Clear any existing typing interval to prevent multiple intervals running
        if (modalContentDiv.typingInterval) {
          clearInterval(modalContentDiv.typingInterval);
        }
        modalContentDiv.typingInterval = setInterval(() => {
          if (i < content.length) {
            modalContentDiv.textContent += content.charAt(i);
            modalContentDiv.scrollTop = modalContentDiv.scrollHeight; // Scroll to bottom
            i++;
          } else {
            clearInterval(modalContentDiv.typingInterval);
            modalContentDiv.typingInterval = null;
          }
        }, 50); // Adjust typing speed here (increased from 20ms to 50ms)
      }

      modalContentDiv.style.color = isError ? 'red' : 'black';
    }
  }

  function closeModal() {
    const modal = document.getElementById(MODAL_ID);
    if (modal) {
      modal.style.opacity = '0'; // Start fade out
      modal.addEventListener('transitionend', function handler() {
        modal.style.display = 'none';
        modal.removeEventListener('transitionend', handler);
      });
    }
    hideAnalysisAnimation(); // Also hide animation if modal is closed
  }

  function showAnalysisAnimation() {
    let overlay = document.getElementById(ANIMATION_OVERLAY_ID);
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = ANIMATION_OVERLAY_ID;
      overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background-color: rgba(0, 0, 0, 0.8);
        display: flex;
        justify-content: center;
        align-items: center;
        z-index: 99998; /* Below modal */
        color: white;
        font-size: 2em;
        flex-direction: column;
        transition: opacity 0.3s ease-in-out; /* Add transition for smooth appearance */
        opacity: 0; /* Start hidden */
      `;
      overlay.innerHTML = `
        <div class="spinner" style="
          border: 8px solid rgba(255,255,255,0.3); /* Light grey border */
          border-top: 8px solid #4CAF50; /* Green top border for visibility */
          border-radius: 50%;
          width: 60px;
          height: 60px;
          animation: spin 1s linear infinite;
          margin-bottom: 20px;
        "></div>
        <div>正在分析中<span class="ellipsis"><span>.</span><span>.</span><span>.</span></span></div>
      `;
      // Add keyframes for ellipsis animation
      if (!document.getElementById('ai-assistant-ellipsis-keyframes')) {
        const style = document.createElement('style');
        style.id = 'ai-assistant-ellipsis-keyframes';
        style.textContent = `
          @keyframes dot-fade {
            0%, 20% { opacity: 0; }
            50% { opacity: 1; }
            100% { opacity: 0; }
          }
          .ellipsis span {
            opacity: 0;
            animation: dot-fade 1.5s infinite;
          }
          .ellipsis span:nth-child(1) { animation-delay: 0s; }
          .ellipsis span:nth-child(2) { animation-delay: 0.5s; }
          .ellipsis span:nth-child(3) { animation-delay: 1s; }
        `;
        document.head.appendChild(style);
      }
      // Add keyframes directly to the document head to ensure it's parsed
      if (!document.getElementById('ai-assistant-keyframes')) {
        const style = document.createElement('style');
        style.id = 'ai-assistant-keyframes';
        style.textContent = `
          @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `;
        document.head.appendChild(style);
      }
      document.body.appendChild(overlay);
      setTimeout(() => overlay.style.opacity = '1', 10); // Small delay to ensure transition
    }
    overlay.style.display = 'flex';
  }

  function hideAnalysisAnimation() {
    const overlay = document.getElementById(ANIMATION_OVERLAY_ID);
    if (overlay) {
      overlay.style.opacity = '0'; // Start fade out
      overlay.addEventListener('transitionend', function handler() {
        overlay.style.display = 'none';
        overlay.removeEventListener('transitionend', handler);
      });
    }
  }

  // 监听来自 background 脚本的消息
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === "capturePageContent") {
      let pageContent;
      if (message.analysisType === 'selection' && message.content) {
        pageContent = message.content; // 使用选中的文本
        chrome.runtime.sendMessage({ type: "debug", data: `捕获选中文字内容，长度: ${pageContent.length}` });
      } else {
        pageContent = document.body.innerText; // 捕获整个网页的可见内容
        chrome.runtime.sendMessage({ type: "debug", data: `捕获整个页面内容，长度: ${pageContent.length}` });
      }
      chrome.runtime.sendMessage({ type: "pageContent", data: pageContent });
      sendResponse({ status: "content captured" });
    } else if (message.type === "executeActions") {
      const actions = message.actions;
      executeWebActions(actions);
      sendResponse({ status: "actions executed" });
    } else if (message.type === "displayLoadingInModal") {
      showAnalysisAnimation(); // 显示分析动画
    } else if (message.type === "displayErrorInModal") {
      hideAnalysisAnimation(); // 隐藏动画
      createModal(); // 确保模态弹窗存在
      updateModalContent('错误: ' + message.data, false, true);
    } else if (message.type === "displayAnalysisInModal") {
      hideAnalysisAnimation(); // 隐藏动画
      createModal(); // 确保模态弹窗存在
      updateModalContent(message.data); // 逐字打出分析结果
    } else if (message.type === "updateModalContent") {
      // 逐字输出时，append 为 false，每次更新整个内容
      updateModalContent(message.data, message.append || false); 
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
})();
