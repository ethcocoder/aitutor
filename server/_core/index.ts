import "dotenv/config";
import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { chatRequestSchema, streamGeminiReply } from "../googleAi";

export function createApp() {
  const app = express();
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });

  app.post("/api/chat", async (req, res) => {
    const parsed = chatRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: { code: "INVALID_CHAT_REQUEST", message: "Add a topic and a valid message history before chatting." } });
    }

    res.status(200).set({
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.flushHeaders();

    try {
      let answer = "";
      await streamGeminiReply(parsed.data, text => { answer += text; });
      if (!answer.trim()) throw new Error("The AI provider returned an empty response.");
      if (!res.writableEnded) res.write(`data: ${JSON.stringify({ text: answer })}\n\n`);
      if (!res.writableEnded) res.end("data: [DONE]\n\n");
    } catch (error) {
      const message = error instanceof Error ? error.message : "Google Gemini could not answer right now.";
      console.error("[Google AI] request failed:", message);
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify({ error: "The AI could not answer right now. Check the Google AI configuration and try again." })}\n\n`);
        res.end();
      }
    }
  });

  registerOAuthRoutes(app);
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );

  return app;
}
