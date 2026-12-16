const API_BASE = "http://127.0.0.1:8000";
const CHAT_ENDPOINT = `${API_BASE}/chat`;
const UPLOAD_ENDPOINT = `${API_BASE}/upload`;
const HEALTH_ENDPOINT = `${API_BASE}/health`;

const chatContainer = document.getElementById("chat-container");
const chatViewport = document.getElementById("chat-viewport");
const welcomeScreen = document.getElementById("welcome-screen");
const promptInput = document.getElementById("prompt-input");
const sendBtn = document.getElementById("send-btn");
const sidebar = document.getElementById("sidebar");
const fileUpload = document.getElementById("file-upload");
const attachmentsBar = document.getElementById("attachments-bar");
const historyList = document.getElementById("history-list");
const statusDot = document.getElementById("status-dot");
const statusText = document.getElementById("status-text");
const composerBox = document.getElementById("composer-box");

let attachedFiles = [];
let conversationHistory = [];

if (typeof marked !== "undefined") {
    marked.setOptions({ breaks: true, gfm: true });
}

async function checkBackendStatus() {
    try {
        const res = await fetch(HEALTH_ENDPOINT);
        if (res.ok) {
            statusDot.classList.add("online");
            statusText.textContent = "En ligne";
        } else {
            throw new Error();
        }
    } catch {
        statusDot.classList.remove("online");
        statusText.textContent = "Hors ligne";
    }
}
checkBackendStatus();
setInterval(checkBackendStatus, 10000);

document.getElementById("toggle-sidebar").addEventListener("click", () => {
    sidebar.classList.toggle("collapsed");
});

document.getElementById("new-chat-btn").addEventListener("click", () => {
    conversationHistory = [];
    attachedFiles = [];
    attachmentsBar.innerHTML = "";
    chatContainer.innerHTML = "";
    if (welcomeScreen) {
        chatContainer.appendChild(welcomeScreen);
        welcomeScreen.style.display = "flex";
    }
});

document.querySelectorAll(".prompt-card").forEach(card => {
    card.addEventListener("click", () => {
        promptInput.value = card.dataset.prompt;
        updateSendButton();
        sendMessage();
    });
});

function updateSendButton() {
    sendBtn.disabled = !(promptInput.value.trim().length > 0 || attachedFiles.length > 0);
}

promptInput.addEventListener("input", () => {
    promptInput.style.height = "auto";
    promptInput.style.height = Math.min(promptInput.scrollHeight, 180) + "px";
    updateSendButton();
});

promptInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        if (!sendBtn.disabled) sendMessage();
    }
});

fileUpload.addEventListener("change", (e) => {
    handleFiles(e.target.files);
    fileUpload.value = "";
});

composerBox.addEventListener("dragover", (e) => {
    e.preventDefault();
    composerBox.style.borderColor = "rgba(255, 255, 255, 0.35)";
});

composerBox.addEventListener("dragleave", () => {
    composerBox.style.borderColor = "";
});

composerBox.addEventListener("drop", (e) => {
    e.preventDefault();
    composerBox.style.borderColor = "";
    if (e.dataTransfer.files.length > 0) {
        handleFiles(e.dataTransfer.files);
    }
});

function handleFiles(files) {
    Array.from(files).forEach(file => attachedFiles.push(file));
    renderAttachments();
    updateSendButton();
}

function renderAttachments() {
    attachmentsBar.innerHTML = "";
    attachedFiles.forEach((file, index) => {
        const chip = document.createElement("span");
        chip.className = "file-chip";
        chip.innerHTML = `📄 ${file.name} <strong style="cursor:pointer;margin-left:6px;">×</strong>`;
        chip.querySelector("strong").addEventListener("click", () => {
            attachedFiles.splice(index, 1);
            renderAttachments();
            updateSendButton();
        });
        attachmentsBar.appendChild(chip);
    });
}

function renderFormattedContent(targetElement, rawText) {
    if (typeof marked !== "undefined") {
        targetElement.innerHTML = marked.parse(rawText);
    } else {
        targetElement.textContent = rawText;
    }

    targetElement.querySelectorAll("pre").forEach(pre => {
        const code = pre.querySelector("code");
        if (code && typeof hljs !== "undefined") {
            hljs.highlightElement(code);
        }

        if (!pre.querySelector(".copy-code-btn")) {
            pre.style.position = "relative";
            const btn = document.createElement("button");
            btn.className = "copy-code-btn";
            btn.textContent = "Copier";
            Object.assign(btn.style, {
                position: "absolute",
                top: "8px",
                right: "8px",
                background: "#27272a",
                color: "#e4e4e7",
                border: "1px solid rgba(255,255,255,0.1)",
                borderRadius: "5px",
                padding: "3px 8px",
                fontSize: "11px",
                cursor: "pointer"
            });
            btn.addEventListener("click", () => {
                navigator.clipboard.writeText(pre.innerText.replace("Copier", "").trim());
                btn.textContent = "Copié !";
                setTimeout(() => (btn.textContent = "Copier"), 1500);
            });
            pre.appendChild(btn);
        }
    });
}

function appendMessage(role, content, isThinking = false) {
    if (welcomeScreen) welcomeScreen.style.display = "none";

    const msg = document.createElement("div");
    msg.className = `message ${role}`;

    const avatar = document.createElement("div");
    avatar.className = "avatar";
    avatar.textContent = role === "user" ? "U" : "N";

    const body = document.createElement("div");
    body.className = "message-body";

    if (isThinking) {
        body.innerHTML = `<span class="thinking-pulse">Réflexion en cours...</span>`;
    } else if (role === "ai") {
        renderFormattedContent(body, content);
    } else {
        body.textContent = content;
    }

    msg.appendChild(avatar);
    msg.appendChild(body);
    chatContainer.appendChild(msg);
    chatViewport.scrollTop = chatViewport.scrollHeight;
    return body;
}

function addToHistorySidebar(firstPrompt) {
    if (conversationHistory.length === 1) {
        const item = document.createElement("div");
        item.className = "history-item active";
        item.textContent = firstPrompt.slice(0, 30) + (firstPrompt.length > 30 ? "..." : "");
        historyList.querySelectorAll(".history-item").forEach(el => el.classList.remove("active"));
        historyList.prepend(item);
    }
}

sendBtn.addEventListener("click", sendMessage);

async function sendMessage() {
    const text = promptInput.value.trim();
    if (!text && attachedFiles.length === 0) return;

    if (attachedFiles.length > 0) {
        const formData = new FormData();
        attachedFiles.forEach(file => formData.append("files", file));
        try {
            await fetch(UPLOAD_ENDPOINT, { method: "POST", body: formData });
        } catch (e) {
            console.warn("Erreur lors de l'envoi des fichiers.");
        }
    }

    const displayMessage = attachedFiles.length > 0
        ? `${text}\n[Fichiers joints : ${attachedFiles.map(f => f.name).join(", ")}]`
        : text;

    appendMessage("user", displayMessage);
    conversationHistory.push({ role: "user", content: text });
    addToHistorySidebar(text || attachedFiles[0].name);

    promptInput.value = "";
    promptInput.style.height = "auto";
    attachedFiles = [];
    attachmentsBar.innerHTML = "";
    updateSendButton();

    const aiBody = appendMessage("ai", "", true);

    try {
        const response = await fetch(CHAT_ENDPOINT, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                message: text,
                history: conversationHistory.slice(-6),
                modules: {
                    rag: document.getElementById("mod-rag")?.checked ?? true,
                    files: document.getElementById("mod-files")?.checked ?? true,
                    python: document.getElementById("mod-python")?.checked ?? true
                }
            })
        });

        if (!response.ok) throw new Error(`HTTP ${response.status}`);

        const contentType = response.headers.get("content-type") || "";
        if (contentType.includes("text/event-stream") || contentType.includes("text/plain")) {
            const reader = response.body.getReader();
            const decoder = new TextDecoder("utf-8");
            let fullText = "";

            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                const chunk = decoder.decode(value, { stream: true });
                fullText += chunk.replace(/^data:\s*/gm, "");
                renderFormattedContent(aiBody, fullText);
                chatViewport.scrollTop = chatViewport.scrollHeight;
            }
            conversationHistory.push({ role: "assistant", content: fullText });
        } else {
            const data = await response.json();
            const reply = data.response || data.reply || data.answer || data.message || JSON.stringify(data);
            renderFormattedContent(aiBody, reply);
            conversationHistory.push({ role: "assistant", content: reply });
        }

        statusDot.classList.add("online");
        statusText.textContent = "En ligne";
    } catch (error) {
        aiBody.innerHTML = `<div style="color:#f87171; font-size:14px;">Impossible de joindre le serveur local. Vérifiez qu'il est bien démarré.</div>`;
    }
}
