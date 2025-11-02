// script.js
const API_URL = "http://127.0.0.1:8000/chat"; // backend endpoint
const messagesEl = document.getElementById("messages");
const inputEl = document.getElementById("input");
const sendBtn = document.getElementById("send");

let chatHistory = []; // array of { role: 'user'|'bot', text: '...' }
const STORAGE_KEY = "supportbot.history";

// --- helpers --------------------------------------------------
function saveHistory() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(chatHistory)); } catch(e){/* ignore */}
}
function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    chatHistory = JSON.parse(raw);
  } catch (e) { chatHistory = []; }
}
function appendMessage(role, text, opts={}) {
  const el = document.createElement("div");
  el.className = `msg ${role === "user" ? "user" : "bot"}`;
  el.innerHTML = `<div>${escapeHtml(text)}</div>`;
  messagesEl.appendChild(el);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  if (!opts.skipSave) {
    chatHistory.push({ role, text });
    saveHistory();
  }
}
function escapeHtml(s) {
  return s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}
function showLoading() {
  const wrap = document.createElement("div");
  wrap.className = "msg bot loading";
  wrap.id = "loading-indicator";
  wrap.innerHTML = '<span class="loading"><span class="dot"></span><span class="dot"></span><span class="dot"></span></span>';
  messagesEl.appendChild(wrap);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}
function hideLoading() {
  const el = document.getElementById("loading-indicator");
  if (el) el.remove();
}
function showError(text) {
  const el = document.createElement("div");
  el.className = "small error";
  el.textContent = text;
  messagesEl.appendChild(el);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

// --- network call with basic retry ---------------------------
async function sendToServer(message, { retries = 1 } = {}) {
  try {
    const resp = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
    });
    if (!resp.ok) {
      const txt = await resp.text();
      throw new Error(`HTTP ${resp.status}: ${txt}`);
    }
    return await resp.json();
  } catch (err) {
    if (retries > 0) return sendToServer(message, { retries: retries-1 });
    throw err;
  }
}

// --- main send flow -----------------------------------------
async function handleSend() {
  const message = inputEl.value.trim();
  if (!message) return;
  // show user message immediately
  appendMessage("user", message);
  inputEl.value = "";
  inputEl.disabled = true;
  sendBtn.disabled = true;

  // show loading in bot place
  showLoading();

  try {
    const data = await sendToServer(message, { retries: 1 });
    hideLoading();
    const reply = (data && data.reply) ? data.reply : "No reply";
    appendMessage("bot", reply);
  } catch (err) {
    hideLoading();
    showError("Failed to contact server. Check backend or try again.");
    // show a bot message with retry button
    const wrapper = document.createElement("div");
    wrapper.className = "msg bot";
    wrapper.innerHTML = `<div class="error">Request failed: ${err.message}</div>
      <div style="margin-top:6px;"><button id="retry-btn">Retry</button></div>`;
    messagesEl.appendChild(wrapper);
    document.getElementById("retry-btn").addEventListener("click", async () => {
      wrapper.remove();
      showLoading();
      try {
        const data = await sendToServer(message, { retries: 1 });
        hideLoading();
        appendMessage("bot", data.response || "No reply");
      } catch (e) {
        hideLoading();
        showError("Retry failed.");
      }
    });
  } finally {
    inputEl.disabled = false;
    sendBtn.disabled = false;
    inputEl.focus();
  }
}

// --- wire events ---------------------------------------------
sendBtn.addEventListener("click", handleSend);
inputEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter") handleSend();
});

// --- restore history on load --------------------------------
loadHistory();
if (chatHistory.length) {
  chatHistory.forEach(item => appendMessage(item.role, item.text, { skipSave: true }));
}
inputEl.focus();
