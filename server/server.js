import "dotenv/config";
import app from "./src/app.js";
import {
  ensureVipSchemaBootstrapped,
  startVipExpirationScheduler,
} from "./src/modules/vip-tickets/vip-settings.service.js";

const PORT = process.env.PORT || 5000;

app.listen(PORT, async () => {
  console.log(`🚀 Hawassa MESOB API running on http://localhost:${PORT}`);
  console.log(`📡 Chat endpoint: POST http://localhost:${PORT}/api/chat`);

  await ensureVipSchemaBootstrapped().catch(() => {});
  startVipExpirationScheduler(60000);

  if (!process.env.GEMINI_API_KEY) {
    console.warn("⚠️  GEMINI_API_KEY is not set. Chatbot Tier 3 (Gemini AI) will be unavailable.");
  }
});
