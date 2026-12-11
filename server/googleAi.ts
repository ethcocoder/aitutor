import { z } from "zod";

const chatTurnSchema = z.object({
  sender: z.enum(["user", "ai"]),
  text: z.string().min(1).max(8_000),
});

export const chatRequestSchema = z.object({
  role: z.enum(["teacher", "learner"]),
  topic: z.string().trim().min(1).max(160),
  messages: z.array(chatTurnSchema).max(30),
});

type ChatRequest = z.infer<typeof chatRequestSchema>;

type OpenAIChunk = {
  choices?: Array<{ delta?: { content?: string } }>;
};

const geminiModel = () => process.env.GOOGLE_AI_MODEL || "gemini-3.5-flash-lite";
const openAIModel = () => process.env.OPENAI_MODEL || "gpt-5-mini";

function systemInstruction(request: ChatRequest) {
  const shared = `You are arc tutor, a warm and rigorous conversational tutor. The student's current topic is: ${request.topic}. Keep replies focused and readable, usually 2-5 short paragraphs. Do not use markdown tables. Never claim to have taken an action you did not take. If the topic is ambiguous, ask one clarifying question.`;

  if (request.role === "teacher") {
    return `${shared}\n\nYou are in TEACHER MODE. Explain the idea in plain language, connect it to an intuitive example, then ask exactly one check question. Adapt to what the student just said: give a hint before revealing an answer when they are reasoning productively. Encourage a correct explanation without overpraising.`;
  }

  return `${shared}\n\nYou are in LEARNER MODE. Act like a curious student who wants to understand the explanation. Ask one precise follow-up question. When useful, make one clearly plausible misconception for the student to spot and correct, but never overwhelm the conversation with multiple mistakes. End by inviting the student to teach the idea back in their own words.`;
}

function toGeminiContents(request: ChatRequest) {
  return request.messages.map(message => ({
    role: message.sender === "ai" ? "model" : "user",
    parts: [{ text: message.text }],
  }));
}

function toOpenAIMessages(request: ChatRequest) {
  return [
    { role: "system", content: systemInstruction(request) },
    ...request.messages.map(message => ({
      role: message.sender === "ai" ? ("assistant" as const) : ("user" as const),
      content: message.text,
    })),
  ];
}

function extractGeminiText(payload: unknown) {
  if (!payload || typeof payload !== "object") return "";
  const candidates = (payload as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }).candidates;
  return candidates?.[0]?.content?.parts?.map(part => part.text || "").join("") || "";
}

async function streamGeminiProvider(request: ChatRequest, onText: (text: string) => void, apiKey: string) {
  const endpoint = new URL(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel()}:streamGenerateContent`);
  endpoint.searchParams.set("alt", "sse");
  endpoint.searchParams.set("key", apiKey);

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction(request) }] },
      contents: toGeminiContents(request),
      generationConfig: { temperature: 0.65, maxOutputTokens: 700 },
    }),
  });

  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => "");
    throw new Error(`Google Gemini request failed (${response.status}): ${detail.slice(0, 500)}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const consumeEvent = (event: string) => {
    const data = event.split(/\r?\n/).find(line => line.startsWith("data:"))?.slice(5).trim();
    if (!data || data === "[DONE]") return;
    try {
      const text = extractGeminiText(JSON.parse(data));
      if (text) onText(text);
    } catch {
      // Ignore an incomplete SSE frame; the next chunk will contain the full JSON.
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
    const events = buffer.split(/\r?\n\r?\n/);
    buffer = events.pop() || "";
    events.forEach(consumeEvent);
    if (done) break;
  }
  if (buffer.trim()) consumeEvent(buffer);
}

async function streamOpenAIReply(request: ChatRequest, onText: (text: string) => void, apiKey: string) {
  const baseUrl = (process.env.OPENAI_API_BASE || "https://api.openai.com/v1").replace(/\/$/, "");
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ model: openAIModel(), messages: toOpenAIMessages(request), temperature: 0.65, max_completion_tokens: 700 }),
  });

  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => "");
    throw new Error(`OpenAI request failed (${response.status}): ${detail.slice(0, 500)}`);
  }

  const payload = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const text = payload.choices?.[0]?.message?.content || "";
  if (text) onText(text);
}

export async function streamGeminiReply(request: ChatRequest, onText: (text: string) => void) {
  const geminiKey = process.env.GOOGLE_AI_API_KEY;
  if (geminiKey) return streamGeminiProvider(request, onText, geminiKey);

  const openAIKey = process.env.OPENAI_API_KEY;
  if (openAIKey) return streamOpenAIReply(request, onText, openAIKey);

  throw new Error("No AI provider is configured. Set GOOGLE_AI_API_KEY or OPENAI_API_KEY on the server.");
}
