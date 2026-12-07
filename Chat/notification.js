// Haley Chat popup: chèn khung chat vào trang, chỉ tải iframe khi người dùng mở chat lần đầu.
(function () {
  const CHAT_SRC = "/Chat/2.html?room=haley-global-chat";

  const css = `
.popup-notification {
  position: fixed;
  top: 85px;
  right: 20px;
  width: 400px;
  max-width: calc(100vw - 40px);
  background: #1e242e;
  color: #e4e6eb;
  border: 1px solid rgba(255,255,255,0.1);
  border-radius: 20px;
  box-shadow: 0 20px 50px rgba(0,0,0,0.5);
  overflow: hidden;
  z-index: 2000;
  display: none;
  opacity: 0;
  transform: translateY(20px) scale(0.97);
  transition: opacity 0.25s ease, transform 0.25s ease;
}
.popup-notification.show { opacity: 1; transform: none; }
.popup-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 10px 16px;
  background: #151921;
  border-bottom: 1px solid rgba(255,255,255,0.05);
}
.popup-title { font-weight: 700; color: #fff; font-size: 1rem; }
.popup-close {
  width: 32px; height: 32px;
  border: none; border-radius: 10px;
  background: rgba(255,255,255,0.05);
  color: #a0aec0; cursor: pointer; font-size: 14px;
  transition: background 0.2s, color 0.2s;
}
.popup-close:hover { background: #ff4757; color: #fff; }
.chat-container, .chat-container iframe {
  display: block; width: 100%; height: 580px; max-height: calc(100vh - 160px); border: 0;
}
.chat-loading { display: flex; align-items: center; justify-content: center; color: #b0b3b8; font-weight: 600; }
@media (max-width: 768px) {
  .popup-notification { top: 70px; right: 10px; left: 10px; width: auto; max-width: none; }
  .chat-container, .chat-container iframe { height: calc(100vh - 140px); height: calc(100dvh - 140px); max-height: none; }
}`;

  const html = `
<div class="popup-notification" id="popupNotification" role="dialog" aria-label="Haley Chat">
  <div class="popup-header">
    <span class="popup-title">💬 Haley Chat</span>
    <button class="popup-close" id="popupClose" title="Close" aria-label="Close chat">✖</button>
  </div>
  <div class="chat-container chat-loading" id="chat-container">Connecting to Haley Galaxy...</div>
</div>`;

  let popup = null;
  let iframeLoaded = false;
  let hideTimer = null;

  function init() {
    if (document.getElementById("popupNotification")) return;
    const style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);
    document.body.insertAdjacentHTML("beforeend", html);
    popup = document.getElementById("popupNotification");
    document.getElementById("popupClose").addEventListener("click", closePopup);
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && isOpen()) closePopup();
    });
  }

  function isOpen() {
    return popup && popup.classList.contains("show");
  }

  function loadIframe() {
    if (iframeLoaded) return;
    iframeLoaded = true;
    const box = document.getElementById("chat-container");
    const iframe = document.createElement("iframe");
    iframe.src = CHAT_SRC;
    iframe.title = "Chat Room";
    iframe.addEventListener("load", () => box.classList.remove("chat-loading"), { once: true });
    box.textContent = "";
    box.appendChild(iframe);
  }

  function openPopup() {
    if (!popup) init();
    loadIframe();
    clearTimeout(hideTimer);
    popup.style.display = "block";
    requestAnimationFrame(() => popup.classList.add("show"));
    // Báo cho khung chat: vừa mở -> nhảy xuống tin nhắn cuối cùng
    const iframe = popup.querySelector("iframe");
    if (iframe && iframe.contentWindow) {
      requestAnimationFrame(() => iframe.contentWindow.postMessage("haley-chat:opened", location.origin));
    }
  }

  function closePopup() {
    if (!popup) return;
    popup.classList.remove("show");
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { popup.style.display = "none"; }, 250);
  }

  function toggleChat() {
    isOpen() ? closePopup() : openPopup();
  }

  // Giữ tên hàm toàn cục cũ để app.js vẫn gọi được
  window.toggleChat = toggleChat;
  window.closePopup = closePopup;

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
