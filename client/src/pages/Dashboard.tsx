import { ArrowUpRight, BookOpen, Check, ChevronDown, ChevronRight, Flame, GraduationCap, Lightbulb, Lock, LogOut, Menu, MessageCircle, MoreHorizontal, Plus, Send, Settings, Sparkles, Target, UserRound, X, Zap } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useFirebaseAuth } from "@/contexts/FirebaseAuthContext";
import { loadStudyState, saveStudyState } from "@/lib/firestore";

type Role = "teacher" | "learner";
type Message = { id: number; sender: "ai" | "user"; text: string; time: string; tag?: string };

const lessons = [
  { title: "Choose a topic", detail: "Start here", state: "active", icon: Sparkles },
  { title: "Ask your first question", detail: "After you begin", state: "next", icon: MessageCircle },
  { title: "Check your understanding", detail: "After a few turns", state: "locked", icon: Check },
  { title: "Teach it back", detail: "Locked", state: "locked", icon: GraduationCap },
];

const modeCopy: Record<Role, { label: string; title: string; description: string }> = {
  teacher: { label: "TEACHER MODE", title: "I’ll guide the way.", description: "Ask me anything, or follow the lesson path." },
  learner: { label: "LEARNER MODE", title: "I’m ready to be taught.", description: "Explain it to me. I’ll ask the annoying questions." },
};

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { user, signOutUser } = useFirebaseAuth();
  const [role, setRole] = useState<Role>("teacher");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [topic, setTopic] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [xp, setXp] = useState(0);
  const [streak, setStreak] = useState(0);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState("");
  const [showReward, setShowReward] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [firestoreStatus, setFirestoreStatus] = useState<"loading" | "ready" | "offline">("loading");
  const userName = user?.displayName || user?.email?.split("@")[0] || "Student";

  const levelProgress = useMemo(() => Math.min(100, xp), [xp]);
  const level = xp >= 100 ? Math.floor(xp / 100) + 1 : 1;

  useEffect(() => {
    let active = true;
    if (!user) return;
    loadStudyState(user.uid).then(state => {
      if (!active) return;
      if (state) {
        setRole(state.role);
        setTopic(state.topic);
        setMessages(state.messages);
        setXp(state.xp);
        setStreak(state.streak);
      }
      setFirestoreStatus("ready");
    }).catch(() => {
      if (active) setFirestoreStatus("offline");
    });
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    if (!user || firestoreStatus !== "ready") return;
    const timer = window.setTimeout(() => {
      saveStudyState(user.uid, { role, topic, messages, xp, streak }).catch(() => setFirestoreStatus("offline"));
    }, 500);
    return () => window.clearTimeout(timer);
  }, [firestoreStatus, messages, role, streak, topic, user, xp]);

  const appendAssistantText = (id: number, text: string) => {
    setMessages(previous => {
      const existing = previous.find(message => message.id === id);
      if (existing) return previous.map(message => message.id === id ? { ...message, text } : message);
      return [...previous, { id, sender: "ai", text, time: "now" }];
    });
  };

  const sendMessage = async (event?: FormEvent) => {
    event?.preventDefault();
    const trimmed = input.trim();
    const selectedTopic = topic.trim();
    if (!trimmed || isStreaming) return;
    if (!selectedTopic) {
      setError("Add a topic above before starting your first lesson.");
      return;
    }

    setError("");
    const userMessage: Message = { id: Date.now(), sender: "user", text: trimmed, time: "now" };
    const assistantId = userMessage.id + 1;
    const nextMessages = [...messages, userMessage];
    setMessages(nextMessages);
    setInput("");
    setIsStreaming(true);
    let assistantText = "";

    try {
      const idToken = await user?.getIdToken();
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(idToken ? { Authorization: `Bearer ${idToken}` } : {}) },
        body: JSON.stringify({ role, topic: selectedTopic, messages: nextMessages.map(message => ({ sender: message.sender, text: message.text })) }),
      });
      if (!response.ok || !response.body) throw new Error("The AI service is unavailable.");

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      const consume = (event: string) => {
        const data = event.split(/\r?\n/).find(line => line.startsWith("data:"))?.slice(5).trim();
        if (!data || data === "[DONE]") return;
        const payload = JSON.parse(data) as { text?: string; error?: string };
        if (payload.error) throw new Error(payload.error);
        if (payload.text) {
          assistantText += payload.text;
          appendAssistantText(assistantId, assistantText);
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
        const events = buffer.split(/\r?\n\r?\n/);
        buffer = events.pop() || "";
        events.forEach(consume);
        if (done) break;
      }
      if (buffer.trim()) consume(buffer);
      if (!assistantText) throw new Error("The AI returned an empty answer. Try asking in a different way.");
      setXp(current => current + 10);
      setStreak(current => current || 1);
      setShowReward(true);
      window.setTimeout(() => setShowReward(false), 2600);
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "The AI could not answer right now.";
      setError(message);
      setMessages(previous => previous.filter(item => item.id !== assistantId));
    } finally {
      setIsStreaming(false);
    }
  };

  const startSuggestion = (suggestion: string) => {
    setInput(suggestion);
    setError("");
  };

  const resetSession = () => {
    setMessages([]);
    setInput("");
    setError("");
    setTopic("");
  };

  return <div className="dashboard-shell"><header className="dash-topbar"><button className="mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={20} /></button><Link href="/" className="brand-mark"><span className="brand-glyph"><BookOpen size={17} /></span><span>arc <i>/</i> tutor</span></Link><div className="topbar-center"><span className="breadcrumb">My learning <ChevronRight size={13} /> <b>{topic || "New session"}</b></span></div><div className="topbar-right"><div className="top-stat streak-stat"><Flame size={17} fill="currentColor" /><b>{streak}</b><span>day streak</span></div><div className="top-stat xp-stat"><Zap size={17} fill="currentColor" /><b>{xp}</b><span>XP</span></div><div className="profile-area"><button className="profile-chip" onClick={() => setProfileOpen(current => !current)}><span className="profile-avatar">{user?.photoURL ? <img src={user.photoURL} alt="" /> : userName.slice(0, 1).toUpperCase()}</span><span className="profile-chip-name">{userName}</span><ChevronDown size={14} /></button>{profileOpen && <div className="profile-menu"><div className="profile-menu-heading"><span className="profile-menu-avatar">{user?.photoURL ? <img src={user.photoURL} alt="" /> : userName.slice(0, 1).toUpperCase()}</span><div><b>{userName}</b><small>{user?.email}</small></div></div><div className={`profile-menu-sync ${firestoreStatus === "offline" ? "offline" : ""}`}><i /> Firestore sync · {firestoreStatus === "ready" ? "on" : firestoreStatus === "loading" ? "connecting" : "offline"}</div><div className="profile-menu-provider">Signed in with {user?.providerData[0]?.providerId === "google.com" ? "Google" : "email"}</div><button className="profile-menu-signout" onClick={async () => { await signOutUser(); setLocation("/auth"); }}><LogOut size={15} /> Sign out</button></div>}</div></div></header><div className={`dash-layout ${mobileNav ? "nav-open" : ""}`}><aside className="left-rail"><div className="rail-heading"><span>YOUR SPACE</span><button aria-label="Close navigation" className="mobile-close" onClick={() => setMobileNav(false)}><X size={16} /></button></div><button className="new-chat-button" onClick={resetSession}><Plus size={16} /> New conversation</button><div className="rail-section"><div className="rail-label"><span>CONVERSATIONS</span><button><MoreHorizontal size={15} /></button></div><div className="empty-history"><MessageCircle size={16} /><p>No saved conversations yet.</p><small>Your first live lesson will appear here.</small></div></div><div className="rail-bottom"><button className="rail-link"><Settings size={16} /> Settings</button><button className="rail-link" onClick={() => setLocation("/")}><ArrowUpRight size={16} /> Exit workspace</button></div></aside><main className="chat-canvas"><div className="chat-header"><div><div className="eyebrow"><span className="eyebrow-dot" /> {modeCopy[role].label}</div><h1>{modeCopy[role].title}</h1><p>{modeCopy[role].description}</p></div><div className="role-control"><span className="role-control-label">AI ROLE</span><button className="role-switch" onClick={() => setRole(current => current === "teacher" ? "learner" : "teacher")}><span className={role === "teacher" ? "selected" : ""}><GraduationCap size={15} /> Teacher</span><span className={role === "learner" ? "selected learner-selected" : ""}><UserRound size={15} /> Learner</span></button></div></div><label className="topic-pill"><BookOpen size={14} /><input className="topic-input" value={topic} onChange={event => { setTopic(event.target.value); setError(""); }} placeholder="What are you learning today?" maxLength={160} /><span className="topic-count">{topic.length}/160</span></label>{messages.length === 0 ? <div className="empty-session"><div className="empty-session-icon"><Sparkles size={21} /></div><div className="eyebrow"><span className="eyebrow-dot" /> Fresh session</div><h2>Start with one good question.</h2><p>Tell me the topic you want to understand, then ask a question or explain what you already know.</p><div className="suggestion-row"><button onClick={() => startSuggestion("Give me the big picture first.")}>Give me the big picture</button><button onClick={() => startSuggestion("Quiz me on the fundamentals.")}>Quiz me</button><button onClick={() => startSuggestion("I’ll explain what I know.")}>I’ll teach it back</button></div></div> : <div className="message-list">{messages.map(message => <div className={`message-row ${message.sender}`} key={message.id}>{message.sender === "ai" ? <div className="message-avatar"><BookOpen size={15} /></div> : <div className="message-avatar user-message-avatar">{userName.slice(0, 1).toUpperCase()}</div>}<div className="message-body">{message.tag && <div className="message-tag">{message.tag}</div>}<div className="message-text">{message.text.split("\n").map((line, index) => <p key={`${message.id}-${index}`}>{line || <br />}</p>)}</div><span className="message-time">{message.time}</span></div></div>)}{isStreaming && <div className="typing-row"><div className="message-avatar"><BookOpen size={15} /></div><div className="typing-status"><span className="typing-dots"><i/><i/><i/></span> arc is thinking about your question</div></div>}</div>}<form className="composer-wrap" onSubmit={sendMessage}><div className="composer-tools"><button type="button" title="Add context"><Plus size={18} /></button><button type="button" title="Ask for a hint" onClick={() => startSuggestion("Give me a hint without giving away the answer.")}><Lightbulb size={17} /></button><input value={input} onChange={event => setInput(event.target.value)} className="composer-input" placeholder={role === "teacher" ? "Ask a question..." : "Explain it back to me..."} maxLength={8000} /><button className="send-button" type="submit" aria-label="Send message" disabled={isStreaming}><Send size={17} /></button></div><div className="composer-footer"><span><Sparkles size={13} /> Powered by Google Gemini · arc can make mistakes.</span><span>↵ Enter to send</span></div>{error && <p className="chat-error">{error}</p>}</form></main><aside className="right-rail"><section className="progress-card"><div className="card-label"><span>YOUR MOMENTUM</span><button><MoreHorizontal size={15} /></button></div><div className="momentum-main"><div className="streak-big"><Flame size={22} fill="currentColor" /><strong>{streak}</strong><span>day streak</span></div><div className="level-circle"><svg viewBox="0 0 42 42"><circle cx="21" cy="21" r="17" className="circle-track"/><circle cx="21" cy="21" r="17" className="circle-value" style={{ strokeDasharray: `${levelProgress} 100` }} /></svg><span>{String(level).padStart(2, "0")}</span></div></div><div className="xp-copy"><span>LEVEL {String(level).padStart(2, "0")} · FRESH START</span><b>{xp} <small>/ 100 XP</small></b></div><div className="xp-bar"><span style={{ width: `${levelProgress}%` }} /></div><div className="xp-next"><span>{Math.max(0, 100 - xp)} XP to level {String(level + 1).padStart(2, "0")}</span><span><Target size={13} /> Keep going</span></div></section><section className="path-card"><div className="card-label"><span>YOUR LEARNING PATH</span><button><MoreHorizontal size={15} /></button></div><div className="path-title"><h2>{topic || "Your first topic"}</h2><span>{messages.length ? "1 turn" : "Not started"}</span></div><div className="lesson-path">{lessons.map((lesson, index) => { const Icon = lesson.icon; return <button className={`lesson-step ${lesson.state}`} key={lesson.title} onClick={() => lesson.state !== "locked" && (index === 0 ? document.querySelector<HTMLInputElement>(".topic-input")?.focus() : startSuggestion("Help me practice this step."))}><span className="path-line" /> <span className="lesson-icon"><Icon size={14} /></span><span className="lesson-copy"><b>{lesson.title}</b><small>{lesson.detail}</small></span>{lesson.state === "next" && <ChevronRight size={16} className="lesson-chevron" />}</button>; })}</div><button className="view-path-button">View full path <ArrowUpRight size={14} /></button></section><section className="weekly-card"><div className="card-label"><span>THIS WEEK</span><button><MoreHorizontal size={15} /></button></div><div className="week-grid">{["M","T","W","T","F","S","S"].map((day, index) => <div className="week-day" key={`${day}-${index}`}><span>{day}</span><i className={index < streak ? "filled" : index === new Date().getDay() - 1 ? "today" : ""}>{index < streak ? <Check size={11} /> : ""}</i></div>)}</div><p><span className="week-dot" /> {streak ? `${streak} active day${streak === 1 ? "" : "s"}` : "Your activity will appear here"}</p></section></aside></div>{showReward && <div className="reward-toast"><span><Zap size={17} fill="currentColor" /></span><div><b>+10 XP</b><small>Nice work — keep the thought moving.</small></div></div>}</div>;
}
