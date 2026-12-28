import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, googleProvider, testConnection } from '../lib/firebase';
import type { UserProfile, UserRole } from '../types/bisd';
import { clipStr, toOptionalStr } from '../lib/validation';

const BOOTSTRAPPED_ADMIN_EMAIL = 'ahmad.heru458@guru.smk.belajar.id';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  authReady: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  resetPasswordByEmail: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  isAdmin: boolean;
  canWrite: boolean;
  canReadPII: boolean;
  isActive: boolean;
  role: UserRole;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const loadOrCreateProfile = async (fbUser: User): Promise<UserProfile> => {
    const userRef = doc(db, 'users', fbUser.uid);
    const snap = await getDoc(userRef);
    const isBootstrap =
      fbUser.emailVerified && (fbUser.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

    if (snap.exists()) {
      const existing = { ...(snap.data() as UserProfile), uid: snap.id };
      // Update lastLoginAt quietly without changing role/status
      try {
        await updateDoc(userRef, {
          displayName: clipStr(fbUser.displayName || existing.displayName || 'Pengguna', 120),
          photoUrl: toOptionalStr(fbUser.photoURL || existing.photoUrl, 500) ?? '',
          lastLoginAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Non-fatal if user is unverified or offline
      }
      return existing;
    }

    const newProfile = {
      uid: fbUser.uid,
      email: clipStr(fbUser.email || '', 160),
      displayName: clipStr(fbUser.displayName || fbUser.email?.split('@')[0] || 'Pengguna Baru', 120),
      role: (isBootstrap ? 'admin' : 'viewer') as UserRole,
      status: (isBootstrap ? 'active' : 'pending') as UserProfile['status'],
      photoUrl: fbUser.photoURL ? clipStr(fbUser.photoURL, 500) : '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
    };
    await setDoc(userRef, newProfile);
    return {
      ...newProfile,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
    };
  };

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      setAuthError(null);
      if (!fbUser) {
        setProfile(null);
        setAuthReady(true);
        return;
      }
      try {
        const p = await loadOrCreateProfile(fbUser);
        setProfile(p);
      } catch (err) {
        console.error('Failed loading user profile:', err);
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat profil pengguna dari Firebase.'
        );
        setProfile(null);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  const signInWithGoogle = async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      const rawMsg = err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      if (code === 'auth/unauthorized-domain' || rawMsg.includes('auth/unauthorized-domain')) {
        setAuthError('auth/unauthorized-domain');
      } else if (code === 'auth/popup-closed-by-user') {
        setAuthError('Jendela login Google ditutup sebelum proses selesai.');
      } else if (code === 'auth/popup-blocked') {
        setAuthError('Popup login diblokir oleh browser. Izinkan popup untuk situs ini lalu coba lagi.');
      } else {
        setAuthError(rawMsg);
      }
      throw err;
    }
  };

  const signInWithEmail = async (email: string, password: string) => {
    setAuthError(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) {
      const msg = 'Email dan kata sandi wajib diisi.';
      setAuthError(msg);
      throw new Error(msg);
    }
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      const rawMsg = err instanceof Error ? err.message : 'Gagal masuk dengan email dan sandi.';
      if (code === 'auth/unauthorized-domain' || rawMsg.includes('auth/unauthorized-domain')) {
        setAuthError('auth/unauthorized-domain');
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError('auth/operation-not-allowed');
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setAuthError('Email atau kata sandi salah. Periksa kembali akun yang dibuat Administrator.');
      } else if (code === 'auth/invalid-email') {
        setAuthError('Format alamat email tidak valid.');
      } else if (code === 'auth/too-many-requests') {
        setAuthError('Terlalu banyak percobaan gagal. Tunggu beberapa menit lalu coba lagi.');
      } else if (code === 'auth/user-disabled') {
        setAuthError('Akun ini telah dinonaktifkan oleh Administrator.');
      } else {
        setAuthError(rawMsg);
      }
      throw err;
    }
  };

  const resetPasswordByEmail = async (email: string) => {
    setAuthError(null);
    const cleanEmail = email.trim();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      const msg = 'Masukkan alamat email yang valid untuk reset kata sandi.';
      setAuthError(msg);
      throw new Error(msg);
    }
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'auth/operation-not-allowed') {
        setAuthError('auth/operation-not-allowed');
      } else if (code === 'auth/invalid-email') {
        setAuthError('Format alamat email tidak valid.');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Gagal mengirim email reset kata sandi.');
      }
      throw err;
    }
  };

  const signOut = async () => {
    await firebaseSignOut(auth);
    setProfile(null);
  };

  const refreshProfile = async () => {
    if (!auth.currentUser) return;
    const p = await loadOrCreateProfile(auth.currentUser);
    setProfile(p);
  };

  const isBootstrap =
    Boolean(user?.emailVerified) && (user?.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
  const role: UserRole = isBootstrap ? 'admin' : profile?.role || 'viewer';
  const isActive = isBootstrap || profile?.status === 'active';
  const isAdmin = isActive && role === 'admin';
  const canWrite = isActive && (role === 'admin' || role === 'operator');
  const canReadPII = isActive && (role === 'admin' || role === 'operator' || role === 'kepala_sekolah');

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        authReady,
        authError,
        signInWithGoogle,
        signInWithEmail,
        resetPasswordByEmail,
        signOut,
        refreshProfile,
        isAdmin,
        canWrite,
        canReadPII,
        isActive,
        role,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
