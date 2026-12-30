import "dotenv/config";
import path from "node:path";
import express from "express";
import OpenAI from "openai";
import { runAgent } from "./agent.js";
import { demoClient } from "./demo-client.js";

const PORT = Number(process.env.PORT || 3000);
const DEMO = process.argv.includes("--demo");
const MODEL = DEMO ? "simulado" : process.env.OPENAI_MODEL || "gpt-6-luna";
const EFFORT = process.env.OPENAI_REASONING_EFFORT;
const PUBLIC_DIR = path.join(import.meta.dirname, "public");

// La clave solo existe en el servidor. Nunca la envíes al navegador.
const key = process.env.OPENAI_API_KEY;
const hasKey = Boolean(key) && key !== "pega_aqui_tu_clave";
const client = DEMO ? demoClient
  : hasKey ? new OpenAI({ apiKey: key, timeout: 30_000, maxRetries: 1 }) : null;

// Solo se continúan conversaciones que este servidor inició.
const issuedIds = new Set();

// Límite simple: 20 mensajes por minuto en total (suficiente para uso local).
let windowStart = Date.now();
let used = 0;
function overLimit() {
  if (Date.now() - windowStart > 60_000) { windowStart = Date.now(); used = 0; }
  used += 1;
  return used > 20;
}

function explain(status) {
  if (status === 401) return "La clave de API no es válida. Revisa .env y reinicia el servidor.";
  if (status === 404) return "El modelo no existe o tu proyecto no tiene acceso. Revisa OPENAI_MODEL.";
  if (status === 429) return "Límite de solicitudes o saldo agotado. Revisa la facturación de la API.";
  return "No pude completar la consulta. Revisa la conexión, la clave y el acceso al modelo.";
}

const app = express();
app.disable("x-powered-by");
app.use((_req, res, next) => {
  res.set("Content-Security-Policy", "default-src 'self'");
  res.set("X-Content-Type-Options", "nosniff");
  next();
});
app.use(express.json({ limit: "20kb" }));
app.use(express.static(PUBLIC_DIR));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, apiKeyConfigured: !DEMO && hasKey, demo: DEMO, model: MODEL });
});

app.post("/api/chat", async (req, res) => {
  const { message, previousResponseId } = req.body ?? {};

  if (typeof message !== "string" || !message.trim()) {
    return res.status(400).json({ error: "Escribe un mensaje antes de enviarlo." });
  }
  if (message.length > 1500) {
    return res.status(400).json({ error: "El mensaje no puede superar 1.500 caracteres." });
  }
  if (previousResponseId != null && !issuedIds.has(previousResponseId)) {
    return res.status(409).json({ error: "La conversación expiró. Envía tu mensaje de nuevo." });
  }
  if (!client) {
    return res.status(503).json({ error: "Configura OPENAI_API_KEY en el archivo .env antes de usar el agente." });
  }
  if (overLimit()) {
    return res.status(429).json({ error: "Demasiados mensajes. Espera un minuto." });
  }

  try {
    const result = await runAgent({
      client, model: MODEL, effort: EFFORT, message, previousResponseId
    });
    issuedIds.add(result.responseId);
    if (issuedIds.size > 500) issuedIds.delete(issuedIds.values().next().value);
    return res.json(result);
  } catch (error) {
    console.error("Error en /api/chat:", error?.message || error);
    const detail = process.env.NODE_ENV === "development" ? error?.message : undefined;
    return res.status(500).json({ error: explain(error?.status), ...(detail ? { detail } : {}) });
  }
});

// Errores del cuerpo de la solicitud: siempre JSON y con el código correcto.
app.use((error, _req, res, _next) => {
  if (error?.type === "entity.too.large") {
    return res.status(413).json({ error: "La solicitud es demasiado grande." });
  }
  if (error instanceof SyntaxError && "body" in error) {
    return res.status(400).json({ error: "El cuerpo enviado no contiene JSON válido." });
  }
  console.error("Error no controlado:", error?.message || error);
  return res.status(500).json({ error: "Error interno del servidor." });
});

// En Express 5 el callback también recibe los errores de arranque.
app.listen(PORT, "127.0.0.1", (error) => {
  if (error) {
    console.error(error.code === "EADDRINUSE"
      ? `El puerto ${PORT} está ocupado. Cierra el otro servidor o cambia PORT en .env.`
      : error.message);
    process.exit(1);
  }
  console.log(`Mercadito listo en http://127.0.0.1:${PORT}${DEMO ? " (MODO SIMULADO)" : ""}`);
  if (!client) console.log("Aviso: configura OPENAI_API_KEY en .env para activar el agente.");
});
