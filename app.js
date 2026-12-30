const form = document.querySelector("#chatForm");
const input = document.querySelector("#messageInput");
const messages = document.querySelector("#messages");
const sendButton = document.querySelector("#sendButton");
const resetButton = document.querySelector("#resetChat");

let previousResponseId = null;
let pending = null;

function addMessage(role, text, extraClass = ""){
  const wrapper = document.createElement("div");
  wrapper.className = `message ${role === "user" ? "user-message" : "assistant-message"}`;
  if (extraClass) wrapper.classList.add(extraClass);

  const avatar = document.createElement("div");
  avatar.className = "avatar";
  avatar.textContent = role === "user" ? "Tú" : "M";

  const bubble = document.createElement("div");
  bubble.className = "bubble";
  bubble.textContent = text;

  wrapper.append(avatar, bubble);
  messages.append(wrapper);
  messages.scrollTop = messages.scrollHeight;
  return wrapper;
}

function addTrace(trace) {
  if (!Array.isArray(trace) || trace.length === 0) return;
  const text = trace
    .map((item) => `${item.name}: ${item.result?.error || "consulta realizada"}`)
    .join("\n");
  addMessage("assistant", `Herramientas utilizadas:\n${text}`, "typing");
}

async function sendMessage(message) {
  const cleanMessage = message.trim();
  if (!cleanMessage || sendButton.disabled) return;
  addMessage("user", cleanMessage);
  input.value = "";
  sendButton.disabled = true;
  const typing = addMessage("assistant", "Mercadito está consultando el catálogo...", "typing");

  const controller = new AbortController(); 
  pending = controller;
  try{
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: cleanMessage, previousResponseId }),
      signal: controller.signal
    });

    const data = await response.json().catch(() => ({}));
    if (controller !== pending) return;
    typing.remove();

    if (!response.ok) {
      if (response.status === 409) previousResponseId = null;
      addMessage("assistant", data.error || "Ocurrió un error al consultar el agente.");
      return;
    }

  previousResponseId = data.responseId;
    addTrace(data.trace);
    addMessage("assistant", data.reply);
  } catch (error) {
    if (controller !== pending) return;
    typing.remove();
    addMessage("assistant", "No pude conectar con el servidor. Comprueba que npm run dev siga activo.");
    console.error(error);
  } finally {
    if (controller === pending) {
      pending = null;
      sendButton.disabled = false;
      input.focus();
    }
  }
}

form.addEventListener("submit", (event) => {
    event.preventDefault();
    sendMessage(input.value);
});

document.querySelectorAll("[data-preset]").forEach((button)=> {
    button.addEventListener("click", () => sendMessage(button.dataset.prompt));
});

resetButton.addEventListener("click", () => {
    pending?.abort();
    pending = null;
    sendButton.disabled = false;
    previousResponseId = null;
    messages.replaceChildren();
    addMessage("assistant", "¡Hola! Soy Mercadito. Puedo buscar productos," +
        "consultar existencias y calcular una vista previa. ¿Que necesitas hoy?"
    );
    input.focus();
})