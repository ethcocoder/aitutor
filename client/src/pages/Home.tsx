import { ArrowUpRight, BookOpen, Check, ChevronRight, CirclePlay, Sparkles, Users } from "lucide-react";
import { Link } from "wouter";

const steps = [
  { number: "01", title: "Pick a topic", body: "Start with the idea you need to untangle, from cellular biology to calculus." },
  { number: "02", title: "Choose your role", body: "Let your tutor teach you, or explain it back to a curious AI learner." },
  { number: "03", title: "Build momentum", body: "Every useful turn becomes XP, a stronger streak, and your next unlocked step." },
];

export default function Home() {
  return (
    <div className="site-shell landing-page">
      <header className="landing-nav">
        <Link href="/" className="brand-mark" aria-label="AI Tutor home">
          <span className="brand-glyph"><BookOpen size={18} strokeWidth={2.5} /></span>
          <span>arc <i>/</i> tutor</span>
        </Link>
        <nav className="nav-links" aria-label="Main navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#why-arc">Why arc</a>
        </nav>
        <div className="nav-actions">
          <Link href="/auth" className="text-link">Sign in</Link>
          <Link href="/auth" className="button button-dark button-small">Start learning <ArrowUpRight size={15} /></Link>
        </div>
      </header>

      <main>
        <section className="hero-section">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> The tutor that listens back</div>
            <h1>Make the idea<br /><em>make sense.</em></h1>
            <p className="hero-subtitle">A conversational AI tutor for students who learn best by talking it through — and teaching it back.</p>
            <div className="hero-actions">
              <Link href="/auth" className="button button-primary">Try your first lesson <ArrowUpRight size={17} /></Link>
              <a href="#how-it-works" className="button button-quiet"><CirclePlay size={16} /> See how it works</a>
            </div>
            <div className="hero-proof"><div className="avatar-stack"><span>J</span><span>M</span><span>A</span><span>+</span></div><span>Join 2,400+ curious learners</span></div>
          </div>

          <div className="hero-visual" aria-label="Preview of an AI Tutor learning session">
            <div className="orbit orbit-one" /><div className="orbit orbit-two" />
            <div className="hero-card hero-card-main">
              <div className="hero-card-top"><span className="live-pill"><span /> LIVE STUDY SESSION</span><span className="hero-card-dots">•••</span></div>
              <div className="lesson-kicker">BIOLOGY · CELLULAR RESPIRATION</div>
              <h2>Let&apos;s make ATP<br />less mysterious.</h2>
              <div className="question-bubble"><div className="mini-avatar">AT</div><div><strong>arc tutor</strong><p>Okay, teach me back: why does the mitochondria need oxygen?</p></div></div>
              <div className="answer-bubble"><div className="answer-label">YOUR EXPLANATION <span>● RECORDING</span></div><p>It&apos;s the final electron acceptor, so the chain can keep moving...</p><div className="waveform"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div></div>
              <div className="hero-card-footer"><span><Sparkles size={14} /> +20 XP earned</span><span>Lesson 03 / 08</span></div>
            </div>
            <div className="floating-note note-streak"><span className="note-icon orange">✦</span><div><b>7 day streak</b><small>Keep the momentum</small></div></div>
            <div className="floating-note note-level"><span className="note-icon blue">↗</span><div><b>Level 04</b><small>Concept builder</small></div></div>
          </div>
        </section>

        <section className="social-strip" id="why-arc"><span>FOR STUDENTS WHO ARE</span><div><b>curious</b><b>social</b><b>unstuck</b><b>in motion</b></div></section>

        <section className="how-section" id="how-it-works">
          <div className="section-heading"><div><div className="eyebrow">A better loop for learning</div><h2>Don&apos;t just get the answer.<br /><em>Get the idea.</em></h2></div><p>arc tutor turns studying into a two-way conversation. Ask questions when you&apos;re stuck. Teach it back when you&apos;re ready. The difference sticks.</p></div>
          <div className="steps-grid">{steps.map((step) => <div className="step-card" key={step.number}><span className="step-number">{step.number}</span><div className="step-arrow"><ChevronRight size={18} /></div><h3>{step.title}</h3><p>{step.body}</p></div>)}</div>
        </section>

        <section className="quote-section"><div className="quote-mark">“</div><blockquote>The fastest way to find out if you understand something is to try to explain it to someone who keeps asking <em>why.</em></blockquote><div className="quote-caption"><span className="line" /> The arc method</div></section>

        <section className="landing-cta"><div><div className="eyebrow light"><span className="eyebrow-dot" /> Your next breakthrough is a conversation away</div><h2>Study out loud.<br /><em>Remember more.</em></h2></div><Link href="/auth" className="button button-light">Open your workspace <ArrowUpRight size={17} /></Link></section>
      </main>
      <footer className="landing-footer"><span className="brand-mark"><span className="brand-glyph"><BookOpen size={15} /></span><span>arc <i>/</i> tutor</span></span><span>Built for the beautifully stuck.</span><span>© 2026 arc learning</span></footer>
    </div>
  );
}
