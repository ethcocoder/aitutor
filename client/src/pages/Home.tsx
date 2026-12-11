import { ArrowUpRight, BookOpen, Check, ChevronRight, CirclePlay, Loader2, Sparkles } from "lucide-react";
import { Link } from "wouter";
import { useEffect, useMemo, useState } from "react";
import { useFirebaseAuth } from "@/contexts/FirebaseAuthContext";
import { loadStudyState, StudyState } from "@/lib/firestore";

const steps = [
  { number: "01", title: "Pick a topic", body: "Start with the idea you need to untangle, from cellular biology to calculus." },
  { number: "02", title: "Choose your role", body: "Let your tutor teach you, or explain it back to a curious AI learner." },
  { number: "03", title: "Build momentum", body: "Every useful turn becomes XP, a stronger streak, and your next unlocked step." },
];

const fallbackStory = {
  topic: "BIOLOGY · CELLULAR RESPIRATION",
  title: "Let's make ATP",
  subtitle: "less mysterious.",
  question: "Okay, teach me back: why does the mitochondria need oxygen?",
  answer: "It's the final electron acceptor, so the chain can keep moving...",
  progress: "Lesson 03 / 08",
  xp: "+20 XP earned",
};

function DynamicStudyStory({ state }: { state: StudyState | null }) {
  const story = useMemo(() => {
    if (!state?.messages.length) return fallbackStory;
    const lastUser = [...state.messages].reverse().find(message => message.sender === "user");
    const lastAi = [...state.messages].reverse().find(message => message.sender === "ai");
    const topic = state.topic.trim() || "YOUR CURRENT STUDY SESSION";
    return {
      topic: topic.toUpperCase(),
      title: state.topic.trim() || "Your study session",
      subtitle: state.role === "learner" ? "teach it back." : "make it make sense.",
      question: lastUser?.text || "Your next question is waiting.",
      answer: lastAi?.text || "Continue in your workspace to keep the conversation moving...",
      progress: `${state.messages.length} ${state.messages.length === 1 ? "turn" : "turns"} saved`,
      xp: `+${state.xp} XP saved`,
    };
  }, [state]);

  return <>
    <div className="hero-card-top"><span className="live-pill"><span /> {state?.messages.length ? "SAVED STUDY SESSION" : "LIVE STUDY SESSION"}</span><span className="hero-card-dots">•••</span></div>
    <div className="lesson-kicker">{story.topic}</div>
    <h2>{story.title}<br />{story.subtitle}</h2>
    <div className="question-bubble"><div className="mini-avatar">AT</div><div><strong>{state?.messages.length ? "your recent question" : "arc tutor"}</strong><p>{story.question}</p></div></div>
    <div className="answer-bubble"><div className="answer-label">{state?.messages.length ? "LATEST TUTOR RESPONSE" : "YOUR EXPLANATION"} <span>● SAVED</span></div><p>{story.answer}</p><div className="waveform"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div></div>
    <div className="hero-card-footer"><span><Sparkles size={14} /> {story.xp}</span><span>{story.progress}</span></div>
  </>;
}

export default function Home() {
  const { user, loading: authLoading } = useFirebaseAuth();
  const [studyState, setStudyState] = useState<StudyState | null>(null);
  const [studyLoading, setStudyLoading] = useState(false);

  useEffect(() => {
    let active = true;
    if (!user) {
      setStudyState(null);
      return;
    }
    setStudyLoading(true);
    loadStudyState(user.uid).then(state => {
      if (active) setStudyState(state);
    }).catch(() => {
      if (active) setStudyState(null);
    }).finally(() => {
      if (active) setStudyLoading(false);
    });
    return () => { active = false; };
  }, [user]);

  const workspaceHref = user ? "/dashboard" : "/auth";
  const workspaceLabel = user ? "Go to workspace" : "Start learning";
  const heroLabel = user ? `Welcome back${user.displayName ? `, ${user.displayName.split(" ")[0]}` : ""}` : "The tutor that listens back";

  return <div className="site-shell landing-page">
    <header className="landing-nav">
      <Link href="/" className="brand-mark" aria-label="AI Tutor home"><span className="brand-glyph"><BookOpen size={18} strokeWidth={2.5} /></span><span>arc <i>/</i> tutor</span></Link>
      <nav className="nav-links" aria-label="Main navigation"><a href="#how-it-works">How it works</a><a href="#why-arc">Why arc</a></nav>
      <div className="nav-actions"><Link href={workspaceHref} className="text-link">{user ? "Workspace" : "Sign in"}</Link><Link href={workspaceHref} className="button button-dark button-small">{workspaceLabel} <ArrowUpRight size={15} /></Link></div>
    </header>

    <main>
      <section className="hero-section">
        <div className="hero-copy"><div className="eyebrow"><span className="eyebrow-dot" /> {heroLabel}</div><h1>{user ? <>Pick up where<br /><em>you left off.</em></> : <>Make the idea<br /><em>make sense.</em></>}</h1><p className="hero-subtitle">{user ? "Your saved study story is ready. Continue the conversation, ask a sharper question, and keep your momentum." : "A conversational AI tutor for students who learn best by talking it through — and teaching it back."}</p><div className="hero-actions"><Link href={workspaceHref} className="button button-primary">{user ? "Open your workspace" : "Try your first lesson"} <ArrowUpRight size={17} /></Link><a href="#how-it-works" className="button button-quiet"><CirclePlay size={16} /> See how it works</a></div><div className="hero-proof"><div className="avatar-stack"><span>{user ? (user.displayName || user.email || "S").slice(0, 1).toUpperCase() : "J"}</span><span>M</span><span>A</span><span>+</span></div><span>{user ? `${studyState?.streak || 0} day streak · ${studyState?.xp || 0} XP saved` : "Join 2,400+ curious learners"}</span></div></div>

        <div className="hero-visual" aria-label={user ? "Preview of your saved AI Tutor learning session" : "Preview of an AI Tutor learning session"}><div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="hero-card hero-card-main">{studyLoading ? <div className="hero-story-loading"><Loader2 size={20} className="auth-spinner" /><span>Loading your saved study story…</span></div> : <DynamicStudyStory state={studyState} />}</div><div className="floating-note note-streak"><span className="note-icon orange">✦</span><div><b>{user ? `${studyState?.streak || 0} day streak` : "7 day streak"}</b><small>Keep the momentum</small></div></div><div className="floating-note note-level"><span className="note-icon blue">↗</span><div><b>{user ? `${studyState?.xp || 0} XP` : "Level 04"}</b><small>{user ? "Saved progress" : "Concept builder"}</small></div></div></div>
      </section>

      <section className="social-strip" id="why-arc"><span>FOR STUDENTS WHO ARE</span><div><b>curious</b><b>social</b><b>unstuck</b><b>in motion</b></div></section>
      <section className="how-section" id="how-it-works"><div className="section-heading"><div><div className="eyebrow">A better loop for learning</div><h2>Don&apos;t just get the answer.<br /><em>Get the idea.</em></h2></div><p>arc tutor turns studying into a two-way conversation. Ask questions when you&apos;re stuck. Teach it back when you&apos;re ready. The difference sticks.</p></div><div className="steps-grid">{steps.map(step => <div className="step-card" key={step.number}><span className="step-number">{step.number}</span><div className="step-arrow"><ChevronRight size={18} /></div><h3>{step.title}</h3><p>{step.body}</p></div>)}</div></section>
      <section className="quote-section"><div className="quote-mark">“</div><blockquote>The fastest way to find out if you understand something is to try to explain it to someone who keeps asking <em>why.</em></blockquote><div className="quote-caption"><span className="line" /> The arc method</div></section>
      <section className="landing-cta"><div><div className="eyebrow light"><span className="eyebrow-dot" /> Your next breakthrough is a conversation away</div><h2>{user ? <>Your workspace is<br /><em>ready for you.</em></> : <>Study out loud.<br /><em>Remember more.</em></>}</h2></div><Link href={workspaceHref} className="button button-light">{user ? "Go to workspace" : "Open your workspace"} <ArrowUpRight size={17} /></Link></section>
    </main>
    <footer className="landing-footer"><span className="brand-mark"><span className="brand-glyph"><BookOpen size={15} /></span><span>arc <i>/</i> tutor</span></span><span>Built for the beautifully stuck.</span><span>© 2026 arc learning</span></footer>
  </div>;
}
