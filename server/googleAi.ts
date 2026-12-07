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

const model = () => process.env.GOOGLE_AI_MODEL || "gemini-3.5-flash-lite";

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

function extractText(payload: unknown) {
  if (!payload || typeof payload !== "object") return "";
  const candidates = (payload as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> }).candidates;
  return candidates?.[0]?.content?.parts?.map(part => part.text || "").join("") || "";
}

export async function streamGeminiReply(request: ChatRequest, onText: (text: string) => void) {
  const apiKey = process.env.GOOGLE_AI_API_KEY;
  if (!apiKey) {
    throw new Error("GOOGLE_AI_API_KEY is not configured on the server");
  }

  const endpoint = new URL(`https://generativelanguage.googleapis.com/v1beta/models/${model()}:streamGenerateContent`);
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
      const text = extractText(JSON.parse(data));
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
