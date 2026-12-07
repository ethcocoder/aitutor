import { onAuthStateChanged, signOut, User } from "firebase/auth";
import { createContext, PropsWithChildren, useContext, useEffect, useMemo, useState } from "react";
import { firebaseAuth } from "@/lib/firebase";

type FirebaseAuthContextValue = {
  user: User | null;
  loading: boolean;
  signOutUser: () => Promise<void>;
};

const FirebaseAuthContext = createContext<FirebaseAuthContextValue | undefined>(undefined);

export function FirebaseAuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => onAuthStateChanged(firebaseAuth, currentUser => {
    setUser(currentUser);
    setLoading(false);
  }), []);

  const value = useMemo(() => ({
    user,
    loading,
    signOutUser: () => signOut(firebaseAuth),
  }), [user, loading]);

  return <FirebaseAuthContext.Provider value={value}>{children}</FirebaseAuthContext.Provider>;
}

export function useFirebaseAuth() {
  const context = useContext(FirebaseAuthContext);
  if (!context) throw new Error("useFirebaseAuth must be used inside FirebaseAuthProvider");
  return context;
}
