import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile as updateAuthProfile,
  type User,
} from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AppState } from 'react-native';
import { fetchProfile, saveProfile, type Profile } from '@/features/account/api';
import { getFirebaseAuth } from '@/lib/firebaseAuth';
import { flushPromptLogs } from '@/features/busyness/api';
import { accountError } from '@/lib/errors';

type AuthContextValue = {
  user: User | null;
  profile: Profile | null;
  loading: boolean;
  setupError: string | null;
  profileError: string | null;
  usernameSetup: { displayName: string; username: string; error: string } | null;
  refreshProfile: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, username: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
};
const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [setupError, setSetupError] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [usernameSetup, setUsernameSetup] = useState<AuthContextValue['usernameSetup']>(null);
  const authenticating = useRef(false);
  const sessionVersion = useRef(0);
  useEffect(() => {
    if (!user) return;
    void flushPromptLogs();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void flushPromptLogs();
    });
    return () => subscription.remove();
  }, [user?.uid]);

  const refreshProfile = useCallback(async () => {
    const currentUser = getFirebaseAuth().currentUser;
    if (!currentUser) return;
    const version = sessionVersion.current;
    try {
      const result = await fetchProfile();
      if (version !== sessionVersion.current) return;
      setProfile(result);
      setProfileError(null);
      if (result.username) setUsernameSetup(null);
    } catch (error) {
      if (version === sessionVersion.current) setProfileError(accountError(error));
    }
  }, []);

  const syncSession = useCallback(async (currentUser: User | null) => {
    const version = ++sessionVersion.current;
    setUser(currentUser);
    setProfile(null);
    setProfileError(null);
    if (currentUser) await refreshProfile();
    if (version === sessionVersion.current) setLoading(false);
  }, [refreshProfile]);

  useEffect(() => {
    try {
      return onAuthStateChanged(getFirebaseAuth(), (currentUser) => {
        if (!authenticating.current) void syncSession(currentUser);
      });
    } catch (error) {
      setSetupError(accountError(error));
      setLoading(false);
    }
  }, [syncSession]);

  const signIn = async (email: string, password: string) => {
    const auth = getFirebaseAuth();
    authenticating.current = true;
    setUsernameSetup(null);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } finally {
      authenticating.current = false;
      await syncSession(auth.currentUser);
    }
  };

  const signUp = async (name: string, username: string, email: string, password: string) => {
    const auth = getFirebaseAuth();
    authenticating.current = true;
    setUsernameSetup(null);
    try {
      const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      try {
        await updateAuthProfile(credential.user, { displayName: name.trim() });
        // Include the new name in the token used to create the Firestore profile.
        await credential.user.getIdToken(true);
        await saveProfile(name.trim(), username);
      } catch (err) {
        // Keep the new account signed in so a taken username can be corrected.
        setUsernameSetup({ displayName: name.trim(), username, error: accountError(err) });
      }
    } finally {
      authenticating.current = false;
      await syncSession(auth.currentUser);
    }
  };

  const signOut = async () => {
    await firebaseSignOut(getFirebaseAuth());
    setUsernameSetup(null);
    await syncSession(null);
  };

  return (
    <AuthContext.Provider value={{
      user, profile, loading, setupError, profileError, usernameSetup, refreshProfile, signIn, signUp, signOut,
      resetPassword: (email) => sendPasswordResetEmail(getFirebaseAuth(), email.trim()),
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider.');
  return context;
}
