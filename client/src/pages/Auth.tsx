import { ArrowLeft, ArrowUpRight, BookOpen, Check, LockKeyhole, Mail, Loader2 } from "lucide-react";
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup, updateProfile } from "firebase/auth";
import { FormEvent, useEffect, useState } from "react";
import { Link, useLocation } from "wouter";
import { firebaseAuth, googleProvider } from "@/lib/firebase";
import { useFirebaseAuth } from "@/contexts/FirebaseAuthContext";

function authErrorMessage(error: unknown) {
  const code = (error as { code?: string })?.code || "";
  const messages: Record<string, string> = {
    "auth/email-already-in-use": "That email already has an account. Try signing in instead.",
    "auth/invalid-credential": "That email or password is not correct.",
    "auth/invalid-email": "Enter a valid email address.",
    "auth/weak-password": "Use a password with at least 6 characters.",
    "auth/popup-closed-by-user": "The Google sign-in window was closed before it finished.",
    "auth/popup-blocked": "Your browser blocked the Google sign-in popup. Allow popups and try again.",
    "auth/network-request-failed": "The network request failed. Check your connection and try again.",
  };
  return messages[code] || "We could not complete authentication. Please try again.";
}

export default function Auth() {
  const [, setLocation] = useLocation();
  const { user, loading: authLoading } = useFirebaseAuth();
  const [mode, setMode] = useState<"signup" | "login">("signup");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && user) setLocation("/dashboard");
  }, [authLoading, setLocation, user]);

  const handleGoogle = async () => {
    setBusy(true);
    setError("");
    try {
      await signInWithPopup(firebaseAuth, googleProvider);
      setLocation("/dashboard");
    } catch (caught) {
      setError(authErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    if (mode === "signup" && password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "signup") {
        const result = await createUserWithEmailAndPassword(firebaseAuth, email.trim(), password);
        if (name.trim()) await updateProfile(result.user, { displayName: name.trim() });
      } else {
        await signInWithEmailAndPassword(firebaseAuth, email.trim(), password);
      }
      setLocation("/dashboard");
    } catch (caught) {
      setError(authErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  };

  return <div className="auth-page"><div className="auth-side"><Link href="/" className="brand-mark"><span className="brand-glyph"><BookOpen size={17} /></span><span>arc <i>/</i> tutor</span></Link><div className="auth-side-copy"><div className="eyebrow light"><span className="eyebrow-dot" /> Your study space, waiting</div><h1>Start with<br /><em>one good question.</em></h1><p>Save your conversations, keep your streak alive, and pick up exactly where you left off.</p><div className="auth-benefits"><span><Check size={15} /> Your learning history, in one place</span><span><Check size={15} /> A tutor that adapts to your answers</span><span><Check size={15} /> Progress you can actually feel</span></div></div><span className="auth-side-footer">The arc method · Learn by explaining</span></div><div className="auth-panel"><Link href="/" className="back-link"><ArrowLeft size={15} /> Back to home</Link><div className="auth-form-wrap"><div className="auth-form-heading"><span className="mobile-brand">arc <i>/</i> tutor</span><h2>{mode === "signup" ? "Create your study space" : "Welcome back"}</h2><p>{mode === "signup" ? "Your next breakthrough starts here." : "Pick up where you left off."}</p></div><div className="auth-tabs"><button type="button" className={mode === "signup" ? "active" : ""} onClick={() => { setMode("signup"); setError(""); }}>Create account</button><button type="button" className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setError(""); }}>Sign in</button></div><form onSubmit={handleSubmit}>{mode === "signup" && <label>Name<input value={name} onChange={event => setName(event.target.value)} placeholder="What should we call you?" autoComplete="name" /></label>}<label>Email address<div className="input-icon"><Mail size={16} /><input value={email} onChange={event => setEmail(event.target.value)} type="email" placeholder="you@example.com" autoComplete="email" required /></div></label><label>Password<div className="input-icon"><LockKeyhole size={16} /><input value={password} onChange={event => setPassword(event.target.value)} type="password" placeholder="At least 6 characters" autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={6} required /></div></label>{mode === "signup" && <label>Confirm password<div className="input-icon"><LockKeyhole size={16} /><input value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} type="password" placeholder="Repeat your password" autoComplete="new-password" minLength={6} required /></div></label>}<button disabled={busy} type="submit" className="button button-primary button-full">{busy ? <Loader2 size={16} className="auth-spinner" /> : mode === "signup" ? "Create my account" : "Continue learning"}{!busy && <ArrowUpRight size={16} />}</button></form>{error && <p className="auth-error">{error}</p>}<div className="auth-divider"><span>or continue with</span></div><button disabled={busy} className="social-button" onClick={handleGoogle}><span className="google-mark">G</span> Continue with Google</button><p className="fine-print">By continuing, you agree to arc tutor&apos;s Terms and Privacy Policy.</p></div></div></div>;
}
