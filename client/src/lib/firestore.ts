import { collection, deleteDoc, doc, getDoc, getDocs, limit, orderBy, query, serverTimestamp, setDoc } from "firebase/firestore";
import { firebaseDb } from "@/lib/firebase";

export type StudyMessage = { id: number; sender: "ai" | "user"; text: string; time: string; tag?: string };

export type StudyState = {
  role: "teacher" | "learner";
  topic: string;
  messages: StudyMessage[];
  xp: number;
  streak: number;
  conversationId?: string;
  recentConversations?: ConversationSummary[];
};

export type ConversationSummary = {
  id: string;
  title: string;
  role: "teacher" | "learner";
  topic: string;
  messages: StudyMessage[];
  xp: number;
  streak: number;
  conversationId?: string;
  updatedAt?: number;
};

const studyStateRef = (uid: string) => doc(firebaseDb, "users", uid, "study", "current");
const conversationsRef = (uid: string) => collection(firebaseDb, "users", uid, "study", "conversations");
const conversationRef = (uid: string, conversationId: string) => doc(conversationsRef(uid), conversationId);
const clampNumber = (value: unknown, max: number) => typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.min(max, Math.round(value))) : 0;

function normalizeMessage(value: unknown, index: number): StudyMessage | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<StudyMessage>;
  if (candidate.sender !== "ai" && candidate.sender !== "user") return null;
  if (typeof candidate.text !== "string") return null;
  return {
    id: typeof candidate.id === "number" && Number.isFinite(candidate.id) ? candidate.id : Date.now() + index,
    sender: candidate.sender,
    text: candidate.text.slice(0, 12000),
    time: typeof candidate.time === "string" ? candidate.time.slice(0, 40) : "now",
    ...(typeof candidate.tag === "string" ? { tag: candidate.tag.slice(0, 80) } : {}),
  };
}

export function normalizeStudyState(data: Partial<StudyState> | null | undefined): StudyState {
  const rawMessages = Array.isArray(data?.messages) ? data.messages : [];
  return {
    role: data?.role === "learner" ? "learner" : "teacher",
    topic: typeof data?.topic === "string" ? data.topic.slice(0, 160) : "",
    messages: rawMessages.map(normalizeMessage).filter((message): message is StudyMessage => Boolean(message)).slice(-80),
    xp: clampNumber(data?.xp, 100000),
    streak: clampNumber(data?.streak, 3650),
    ...(typeof data?.conversationId === "string" ? { conversationId: data.conversationId.slice(0, 100) } : {}),
  };
}

function timestampMillis(value: unknown): number | undefined {
  if (value && typeof value === "object" && "toMillis" in value && typeof (value as { toMillis?: unknown }).toMillis === "function") {
    return (value as { toMillis: () => number }).toMillis();
  }
  return typeof value === "number" ? value : undefined;
}

function summaryFromData(id: string, data: Record<string, unknown>): ConversationSummary {
  const state = normalizeStudyState(data as Partial<StudyState>);
  return {
    ...state,
    id,
    title: typeof data.title === "string" && data.title.trim() ? data.title.slice(0, 160) : state.topic || "Untitled conversation",
    updatedAt: timestampMillis(data.updatedAt),
  };
}

function recentFromData(value: unknown): ConversationSummary[] {
  if (!Array.isArray(value)) return [];
  return value.map(item => {
    if (!item || typeof item !== "object") return null;
    const data = item as Record<string, unknown>;
    const id = typeof data.id === "string" ? data.id : "";
    return id ? summaryFromData(id, data) : null;
  }).filter((item): item is ConversationSummary => Boolean(item)).slice(0, 25);
}

export async function loadStudyState(uid: string): Promise<StudyState | null> {
  const snapshot = await getDoc(studyStateRef(uid));
  if (!snapshot.exists()) return null;
  const data = snapshot.data() as Partial<StudyState> & { recentConversations?: unknown };
  const state = normalizeStudyState(data);
  const recentConversations = recentFromData(data.recentConversations);
  return recentConversations.length ? { ...state, recentConversations } : state;
}

export async function saveStudyState(uid: string, state: StudyState): Promise<void> {
  const normalized = normalizeStudyState(state);
  const recentConversations = (state.recentConversations || []).slice(0, 25).map(item => ({
    ...summaryFromData(item.id, item as unknown as Record<string, unknown>),
    messages: item.messages.slice(-80),
  }));
  await setDoc(studyStateRef(uid), { ...normalized, recentConversations, updatedAt: serverTimestamp() }, { merge: true });
}

export async function clearStudyState(uid: string): Promise<void> {
  await deleteDoc(studyStateRef(uid));
}

export async function saveConversation(uid: string, conversationId: string, state: StudyState): Promise<void> {
  const normalized = normalizeStudyState({ ...state, conversationId });
  if (!normalized.messages.length && !normalized.topic.trim()) return;
  await setDoc(conversationRef(uid, conversationId), {
    ...normalized,
    title: normalized.topic || "Untitled conversation",
    messageCount: normalized.messages.length,
    updatedAt: serverTimestamp(),
  }, { merge: true });
}

export async function listConversations(uid: string): Promise<ConversationSummary[]> {
  const snapshot = await getDocs(query(conversationsRef(uid), orderBy("updatedAt", "desc"), limit(25)));
  return snapshot.docs.map(item => summaryFromData(item.id, item.data() as Record<string, unknown>));
}

export async function loadConversation(uid: string, conversationId: string): Promise<ConversationSummary | null> {
  const snapshot = await getDoc(conversationRef(uid, conversationId));
  return snapshot.exists() ? summaryFromData(snapshot.id, snapshot.data() as Record<string, unknown>) : null;
}
