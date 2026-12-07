import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { firebaseDb } from "@/lib/firebase";

export type StudyMessage = { id: number; sender: "ai" | "user"; text: string; time: string; tag?: string };

export type StudyState = {
  role: "teacher" | "learner";
  topic: string;
  messages: StudyMessage[];
  xp: number;
  streak: number;
};

const studyStateRef = (uid: string) => doc(firebaseDb, "users", uid, "study", "current");

export async function loadStudyState(uid: string): Promise<StudyState | null> {
  const snapshot = await getDoc(studyStateRef(uid));
  if (!snapshot.exists()) return null;
  const data = snapshot.data() as Partial<StudyState>;
  return {
    role: data.role === "learner" ? "learner" : "teacher",
    topic: typeof data.topic === "string" ? data.topic : "",
    messages: Array.isArray(data.messages) ? data.messages : [],
    xp: typeof data.xp === "number" ? data.xp : 0,
    streak: typeof data.streak === "number" ? data.streak : 0,
  };
}

export async function saveStudyState(uid: string, state: StudyState) {
  await setDoc(studyStateRef(uid), { ...state, updatedAt: serverTimestamp() }, { merge: true });
}
