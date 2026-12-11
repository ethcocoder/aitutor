import { ArrowUpRight, Bell, BookOpen, Check, CheckCircle2, ChevronDown, ChevronRight, Flame, GraduationCap, Lightbulb, LogOut, Menu, MessageCircle, Moon, PanelLeftClose, PanelLeftOpen, Plus, RotateCcw, Send, Settings, Sparkles, Sun, Target, UserRound, X, Zap } from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useFirebaseAuth } from "@/contexts/FirebaseAuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import { clearStudyState, listConversations, loadConversation, loadStudyState, saveConversation, saveStudyState, ConversationSummary } from "@/lib/firestore";

type Role = "teacher" | "learner";
type Message = { id: number; sender: "ai" | "user"; text: string; time: string; tag?: string };
type SyncStatus = "loading" | "ready" | "offline";

const lessons = [
  { title: "Choose a topic", detail: "Start here", state: "active", icon: Sparkles },
  { title: "Ask your first question", detail: "After you begin", state: "next", icon: MessageCircle },
  { title: "Check your understanding", detail: "After a few turns", state: "locked", icon: Check },
  { title: "Teach it back", detail: "Locked", state: "locked", icon: GraduationCap },
];

const modeCopy: Record<Role, { label: string; title: string; description: string }> = {
  teacher: { label: "TEACHER MODE", title: "I’ll guide the way.", description: "Ask anything, or follow a clear path to understanding." },
  learner: { label: "LEARNER MODE", title: "I’m ready to be taught.", description: "Teach me clearly. I’ll ask precise questions along the way." },
};

const emptyMessages: Message[] = [];
const newConversationId = () => globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

export default function Dashboard() {
  const [, setLocation] = useLocation();
  const { user, signOutUser } = useFirebaseAuth();
  const { theme, toggleTheme } = useTheme();
  const [role, setRole] = useState<Role>("teacher");
  const [messages, setMessages] = useState<Message[]>(emptyMessages);
  const [conversationId, setConversationId] = useState<string>(newConversationId);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [input, setInput] = useState("");
  const [topic, setTopic] = useState("");
  const [mobileNav, setMobileNav] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => localStorage.getItem("arc-sidebar-collapsed") === "true");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [compactMode, setCompactMode] = useState(() => localStorage.getItem("arc-compact-mode") === "true");
  const [notifications, setNotifications] = useState(() => localStorage.getItem("arc-notifications") !== "false");
  const [xp, setXp] = useState(0);
  const [streak, setStreak] = useState(0);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState("");
  const [showReward, setShowReward] = useState(false);
  const [firestoreStatus, setFirestoreStatus] = useState<SyncStatus>("loading");
  const userName = user?.displayName || user?.email?.split("@")[0] || "Student";

  const levelProgress = useMemo(() => Math.min(100, xp), [xp]);
  const level = xp >= 100 ? Math.floor(xp / 100) + 1 : 1;
  const syncLabel = firestoreStatus === "ready" ? "Synced" : firestoreStatus === "loading" ? "Connecting" : "Local only";

  useEffect(() => {
    localStorage.setItem("arc-sidebar-collapsed", String(sidebarCollapsed));
  }, [sidebarCollapsed]);

  useEffect(() => {
    localStorage.setItem("arc-compact-mode", String(compactMode));
    document.documentElement.classList.toggle("compact-mode", compactMode);
  }, [compactMode]);

  useEffect(() => {
    localStorage.setItem("arc-notifications", String(notifications));
  }, [notifications]);

  useEffect(() => {
    let active = true;
    if (!user) return;
    setFirestoreStatus("loading");
    Promise.all([loadStudyState(user.uid), listConversations(user.uid).catch(() => [])]).then(([state, recent]) => {
      if (!active) return;
      if (state) {
        setRole(state.role);
        setTopic(state.topic);
        setMessages(state.messages);
        setXp(state.xp);
        setStreak(state.streak);
        setConversationId(state.conversationId || newConversationId());
      }
      setConversations(recent.length ? recent : state?.recentConversations || []);
      setFirestoreStatus("ready");
    }).catch(() => {
      if (active) setFirestoreStatus("offline");
    });
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    if (!user || firestoreStatus !== "ready") return;
    const timer = window.setTimeout(() => {
      const currentSummary: ConversationSummary = { id: conversationId, title: topic || "Untitled conversation", role, topic, messages, xp, streak, conversationId, updatedAt: Date.now() };
      const nextRecent = [currentSummary, ...conversations.filter(item => item.id !== conversationId)].slice(0, 25);
      const state = { role, topic, messages, xp, streak, conversationId, recentConversations: nextRecent };
      Promise.all([saveStudyState(user.uid, state), saveConversation(user.uid, conversationId, state)]).then(() => listConversations(user.uid)).then(setConversations).catch(() => setConversations(nextRecent));
    }, 650);
    return () => window.clearTimeout(timer);
  }, [conversationId, firestoreStatus, messages, role, streak, topic, user, xp]);

  const appendAssistantText = (id: number, text: string) => {
    setMessages(previous => {
      const existing = previous.find(message => message.id === id);
      if (existing) return previous.map(message => message.id === id ? { ...message, text } : message);
      return [...previous, { id, sender: "ai", text, time: "now" }];
    });
  };

  const archiveCurrentConversation = () => {
    if (!user || (!messages.length && !topic.trim())) return Promise.resolve();
    const state = { role, topic, messages, xp, streak, conversationId };
    return saveConversation(user.uid, conversationId, state)
      .then(() => listConversations(user.uid))
      .then(setConversations)
      .catch(() => {
        // The current document snapshot remains the fallback when nested rules are not deployed yet.
      });
  };

  const switchRole = (nextRole: Role) => {
    if (nextRole === role) return;
    archiveCurrentConversation().catch(() => setFirestoreStatus("offline"));
    setConversationId(newConversationId());
    setRole(nextRole);
    setMessages([]);
    setInput("");
    setError("");
    setShowReward(false);
  };

  const resetSession = async () => {
    try {
      await archiveCurrentConversation();
      if (user) await clearStudyState(user.uid);
    } catch {
      setFirestoreStatus("offline");
    }
    setMessages([]);
    setInput("");
    setError("");
    setTopic("");
    setConversationId(newConversationId());
    setShowReward(false);
    setMobileNav(false);
  };

  const openConversation = async (summary: ConversationSummary) => {
    try {
      await archiveCurrentConversation();
      const stored = user ? await loadConversation(user.uid, summary.id).catch(() => null) : summary;
      const selected = stored || summary;
      setConversationId(selected.id);
      setRole(selected.role);
      setTopic(selected.topic);
      setMessages(selected.messages);
      setXp(selected.xp);
      setStreak(selected.streak);
      setInput("");
      setError("");
      setMobileNav(false);
    } catch {
      setFirestoreStatus("offline");
      setError("That conversation could not be loaded. Check your connection and try again.");
    }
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

  const resetCloudData = async () => {
    if (!user) return;
    setSettingsOpen(false);
    resetSession();
    setRole("teacher");
    setXp(0);
    setStreak(0);
    try {
      await clearStudyState(user.uid);
      setFirestoreStatus("ready");
    } catch {
      setFirestoreStatus("offline");
      setError("Your local session was reset, but Firestore could not be reached.");
    }
  };

  return <div className={`dashboard-shell ${sidebarCollapsed ? "sidebar-collapsed" : ""} ${compactMode ? "dashboard-compact" : ""}`}>
    <header className="dash-topbar">
      <button className="mobile-menu" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu size={20} /></button>
      <button className="sidebar-toggle desktop-only" onClick={() => setSidebarCollapsed(value => !value)} aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"} title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}>{sidebarCollapsed ? <PanelLeftOpen size={17} /> : <PanelLeftClose size={17} />}</button>
      <Link href="/" className="brand-mark"><span className="brand-glyph"><BookOpen size={17} /></span><span>arc <i>/</i> tutor</span></Link>
      <div className="topbar-center"><span className="breadcrumb">My learning <ChevronRight size={13} /> <b>{topic || "New session"}</b></span></div>
      <div className="topbar-right"><div className="top-stat streak-stat"><Flame size={17} fill="currentColor" /><b>{streak}</b><span>day streak</span></div><div className="top-stat xp-stat"><Zap size={17} fill="currentColor" /><b>{xp}</b><span>XP</span></div><div className="profile-area"><button className="profile-chip" onClick={() => setProfileOpen(current => !current)}><span className="profile-avatar">{user?.photoURL ? <img src={user.photoURL} alt="" /> : userName.slice(0, 1).toUpperCase()}</span><span className="profile-chip-name">{userName}</span><ChevronDown size={14} /></button>{profileOpen && <div className="profile-menu"><div className="profile-menu-heading"><span className="profile-menu-avatar">{user?.photoURL ? <img src={user.photoURL} alt="" /> : userName.slice(0, 1).toUpperCase()}</span><div><b>{userName}</b><small>{user?.email}</small></div></div><div className={`profile-menu-sync ${firestoreStatus === "offline" ? "offline" : ""}`}><i /> Firestore · {syncLabel}</div><div className="profile-menu-provider">Signed in with {user?.providerData[0]?.providerId === "google.com" ? "Google" : "email"}</div><button className="profile-menu-signout" onClick={async () => { await signOutUser(); setLocation("/auth"); }}><LogOut size={15} /> Sign out</button></div>}</div></div>
    </header>
    <div className={`dash-layout ${mobileNav ? "nav-open" : ""}`}>
      <aside className="left-rail"><div className="rail-heading"><span>YOUR SPACE</span><button aria-label="Close navigation" className="mobile-close" onClick={() => setMobileNav(false)}><X size={16} /></button></div><button className="new-chat-button" onClick={resetSession}><Plus size={16} /><span>New conversation</span></button><div className="rail-section"><div className="rail-label"><span>CONVERSATIONS</span></div>{conversations.length ? <div className="conversation-list">{conversations.map(conversation => <button className={`conversation-item ${conversation.id === conversationId ? "active" : ""}`} key={conversation.id} onClick={() => openConversation(conversation)}><span className={`conversation-dot ${conversation.role === "learner" ? "orange" : "blue"}`}><MessageCircle size={13} /></span><span className="conversation-text"><b>{conversation.title}</b><small>{conversation.role === "learner" ? "Learner" : "Teacher"} · {conversation.messages.length} messages</small></span>{conversation.id === conversationId && <i className="active-dot" />}</button>)}</div> : <div className="empty-history"><MessageCircle size={16} /><p>No saved conversations yet.</p><small>Your first live lesson will appear here.</small></div>}</div><div className="rail-bottom"><button className="rail-link" onClick={() => setSettingsOpen(true)}><Settings size={16} /><span>Settings</span></button><button className="rail-link" onClick={() => setLocation("/")}><ArrowUpRight size={16} /><span>Exit workspace</span></button></div></aside>
      <main className="chat-canvas"><div className="chat-header"><div><div className="eyebrow"><span className="eyebrow-dot" /> {modeCopy[role].label}</div><h1>{modeCopy[role].title}</h1><p>{modeCopy[role].description}</p></div><div className="role-control"><span className="role-control-label">AI ROLE</span><div className="role-switch"><button className={role === "teacher" ? "selected" : ""} onClick={() => switchRole("teacher")}><GraduationCap size={15} /> Teacher</button><button className={role === "learner" ? "selected learner-selected" : ""} onClick={() => switchRole("learner")}><UserRound size={15} /> Learner</button></div></div></div><label className="topic-pill"><BookOpen size={14} /><input className="topic-input" value={topic} onChange={event => { setTopic(event.target.value); setError(""); }} placeholder="What are you learning today?" maxLength={160} /><span className="topic-count">{topic.length}/160</span></label>{messages.length === 0 ? <div className="empty-session"><div className="empty-session-icon"><Sparkles size={21} /></div><div className="eyebrow"><span className="eyebrow-dot" /> Fresh {role} session</div><h2>{role === "learner" ? "Start with a clear explanation." : "Start with one good question."}</h2><p>{role === "learner" ? "Your learner workspace is fresh. Explain a topic to me and I’ll ask the next useful question." : "Tell me the topic you want to understand, then ask a question or explain what you already know."}</p><div className="suggestion-row"><button onClick={() => setInput(role === "learner" ? "Teach me the big picture first." : "Give me the big picture first.")}>{role === "learner" ? "Teach me the big picture" : "Give me the big picture"}</button><button onClick={() => setInput("Quiz me on the fundamentals.")}>Quiz me</button><button onClick={() => setInput("I’ll explain what I know.")}>I’ll teach it back</button></div></div> : <div className="message-list">{messages.map(message => <div className={`message-row ${message.sender}`} key={message.id}>{message.sender === "ai" ? <div className="message-avatar"><BookOpen size={15} /></div> : <div className="message-avatar user-message-avatar">{userName.slice(0, 1).toUpperCase()}</div>}<div className="message-body">{message.tag && <div className="message-tag">{message.tag}</div>}<div className="message-text">{message.text.split("\n").map((line, index) => <p key={`${message.id}-${index}`}>{line || <br />}</p>)}</div><span className="message-time">{message.time}</span></div></div>)}{isStreaming && <div className="typing-row"><div className="message-avatar"><BookOpen size={15} /></div><div className="typing-status"><span className="typing-dots"><i/><i/><i/></span> arc is thinking about your question</div></div>}</div>}<form className="composer-wrap" onSubmit={sendMessage}><div className="composer-tools"><button type="button" title="Add context"><Plus size={18} /></button><button type="button" title="Ask for a hint" onClick={() => setInput("Give me a hint without giving away the answer.")}><Lightbulb size={17} /></button><input value={input} onChange={event => setInput(event.target.value)} className="composer-input" placeholder={role === "teacher" ? "Ask a question..." : "Explain it back to me..."} maxLength={8000} /><button className="send-button" type="submit" aria-label="Send message" disabled={isStreaming}><Send size={17} /></button></div><div className="composer-footer"><span><Sparkles size={13} /> Powered by Arc AI · conversations stay focused.</span><span>↵ Enter to send</span></div>{error && <p className="chat-error">{error}</p>}</form></main>
      <aside className="right-rail"><section className="progress-card"><div className="card-label"><span>YOUR MOMENTUM</span></div><div className="momentum-main"><div className="streak-big"><Flame size={22} fill="currentColor" /><strong>{streak}</strong><span>day streak</span></div><div className="level-circle"><svg viewBox="0 0 42 42"><circle cx="21" cy="21" r="17" className="circle-track"/><circle cx="21" cy="21" r="17" className="circle-value" style={{ strokeDasharray: `${levelProgress} 100` }} /></svg><span>{String(level).padStart(2, "0")}</span></div></div><div className="xp-copy"><span>LEVEL {String(level).padStart(2, "0")} · FRESH START</span><b>{xp} <small>/ 100 XP</small></b></div><div className="xp-bar"><span style={{ width: `${levelProgress}%` }} /></div><div className="xp-next"><span>{Math.max(0, 100 - xp)} XP to level {String(level + 1).padStart(2, "0")}</span><span><Target size={13} /> Keep going</span></div></section><section className="path-card"><div className="card-label"><span>YOUR LEARNING PATH</span></div><div className="path-title"><h2>{topic || "Your first topic"}</h2><span>{messages.length ? `${messages.length} turns` : "Not started"}</span></div><div className="lesson-path">{lessons.map((lesson, index) => { const Icon = lesson.icon; return <button className={`lesson-step ${lesson.state}`} key={lesson.title} onClick={() => lesson.state !== "locked" && (index === 0 ? document.querySelector<HTMLInputElement>(".topic-input")?.focus() : setInput("Help me practice this step."))}><span className="path-line" /><span className="lesson-icon"><Icon size={14} /></span><span className="lesson-copy"><b>{lesson.title}</b><small>{lesson.detail}</small></span>{lesson.state === "next" && <ChevronRight size={16} className="lesson-chevron" />}</button>; })}</div></section><section className="weekly-card"><div className="card-label"><span>THIS WEEK</span></div><div className="week-grid">{["M","T","W","T","F","S","S"].map((day, index) => <div className="week-day" key={`${day}-${index}`}><span>{day}</span><i className={index < streak ? "filled" : index === new Date().getDay() - 1 ? "today" : ""}>{index < streak ? <Check size={11} /> : ""}</i></div>)}</div><p><span className="week-dot" /> {streak ? `${streak} active day${streak === 1 ? "" : "s"}` : "Your activity will appear here"}</p></section></aside>
    </div>
    {settingsOpen && <div className="settings-backdrop" onClick={() => setSettingsOpen(false)}><section className="settings-panel" onClick={event => event.stopPropagation()}><div className="settings-heading"><div><span className="eyebrow"><Settings size={13} /> WORKSPACE</span><h2>Settings</h2><p>Make Arc feel right for the way you study.</p></div><button className="settings-close" onClick={() => setSettingsOpen(false)} aria-label="Close settings"><X size={18} /></button></div><div className="settings-list"><button className="settings-row" onClick={() => toggleTheme?.()}><span className="settings-icon">{theme === "dark" ? <Moon size={16} /> : <Sun size={16} />}</span><span><b>Appearance</b><small>{theme === "dark" ? "Dark mode" : "Light mode"}</small></span><span className="settings-value">{theme === "dark" ? "Dark" : "Light"}</span></button><button className="settings-row" onClick={() => setCompactMode(value => !value)}><span className="settings-icon"><PanelLeftClose size={16} /></span><span><b>Compact workspace</b><small>Reduce spacing for more focus</small></span><span className={`settings-switch ${compactMode ? "on" : ""}`}><i /></span></button><button className="settings-row" onClick={() => setNotifications(value => !value)}><span className="settings-icon"><Bell size={16} /></span><span><b>Study reminders</b><small>Keep gentle progress nudges on</small></span><span className={`settings-switch ${notifications ? "on" : ""}`}><i /></span></button><div className="settings-status"><CheckCircle2 size={15} /> Firestore sync: {syncLabel}</div><button className="settings-danger" onClick={resetCloudData}><RotateCcw size={15} /> Reset synced study data</button></div></section></div>}
    {showReward && <div className="reward-toast"><span><Zap size={17} fill="currentColor" /></span><div><b>+10 XP</b><small>Nice work — keep the thought moving.</small></div></div>}
  </div>;
}
