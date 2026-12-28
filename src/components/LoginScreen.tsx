import React, { useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  LogIn,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { FIREBASE_META } from '../lib/firebase';
import { CAMPUS_HERO, DEFAULT_LOGO } from '../lib/validation';

export function LoginScreen() {
  const {
    user,
    profile,
    authError,
    signInWithGoogle,
    signInWithEmail,
    resetPasswordByEmail,
    signOut,
    refreshProfile,
    isActive,
  } = useAuth();
  const [busy, setBusy] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetSent, setResetSent] = useState('');

  const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
  const authSettingsUrl = `https://console.firebase.google.com/project/${FIREBASE_META.projectId}/authentication/settings`;
  const authProvidersUrl = `https://console.firebase.google.com/project/${FIREBASE_META.projectId}/authentication/providers`;
  const isUnauthorizedDomain = authError === 'auth/unauthorized-domain' || (authError?.includes('unauthorized-domain') ?? false);
  const isEmailProviderDisabled = authError === 'auth/operation-not-allowed' || (authError?.includes('operation-not-allowed') ?? false);

  const handleCopyHost = async () => {
    if (!currentHost) return;
    try {
      await navigator.clipboard.writeText(currentHost);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback silently if clipboard denied in iframe
    }
  };

  const handleLogin = async () => {
    setBusy(true);
    setResetSent('');
    try {
      await signInWithGoogle();
    } catch {
      // Handled by context authError
    } finally {
      setBusy(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setEmailBusy(true);
    setResetSent('');
    try {
      await signInWithEmail(email, password);
    } catch {
      // Handled by context authError
    } finally {
      setEmailBusy(false);
    }
  };

  const handleForgotPassword = async () => {
    setResetSent('');
    setEmailBusy(true);
    try {
      await resetPasswordByEmail(email);
      setResetSent(`Link reset kata sandi telah dikirim ke ${email.trim()} (jika terdaftar).`);
    } catch {
      // Handled by context authError
    } finally {
      setEmailBusy(false);
    }
  };

  if (user && !isActive) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl p-8 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-navy-50 text-navy-900">
            <Clock className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-navy-900">
            {profile?.status === 'disabled' ? 'Akun Dinonaktifkan' : 'Menunggu Persetujuan Administrator'}
          </h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Akun <span className="font-medium text-slate-900">{user.email}</span> telah masuk melalui Google,
            namun {profile?.status === 'disabled'
              ? 'saat ini dinonaktifkan oleh Administrator sekolah.'
              : 'belum diaktifkan oleh Administrator sekolah. Silakan hubungi admin untuk menetapkan hak akses (Operator, Kepala Sekolah, atau Viewer).'}
          </p>
          <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => refreshProfile()}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 py-2 text-sm font-medium text-white hover:bg-navy-800 cursor-pointer w-full sm:w-auto"
            >
              <RefreshCw className="h-4 w-4" />
              Periksa Status
            </button>
            <button
              type="button"
              onClick={() => signOut()}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer w-full sm:w-auto"
            >
              <LogOut className="h-4 w-4" />
              Keluar
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white">
      <div className="relative hidden lg:flex lg:col-span-7 flex-col justify-between bg-navy-950 overflow-hidden">
        <img
          src={CAMPUS_HERO}
          alt="Gedung sekolah modern"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-navy-950 via-navy-950/55 to-navy-900/35" />

        <div className="relative z-10 flex items-center gap-3 p-10">
          <img
            src={DEFAULT_LOGO}
            alt="Logo BISD"
            referrerPolicy="no-referrer"
            className="h-11 w-11 rounded-lg bg-white p-1 object-contain"
          />
          <span className="text-lg font-bold tracking-tight text-white">Buku Induk Siswa Digital</span>
        </div>

        <div className="relative z-10 max-w-xl p-10 pb-12">
          <h2 className="text-3xl font-bold tracking-tight text-white leading-tight">
            Arsip Akademik Siswa Terpadu dari Penerimaan hingga Alumni
          </h2>
          <p className="mt-4 text-sm text-slate-200 leading-relaxed">
            Mengelola identitas, orang tua dan wali, riwayat pendidikan, kenaikan kelas massal, mutasi,
            kelulusan, impor Dapodik, serta cetak buku induk enam bagian untuk SD/MI, SMP/MTs, SMA/MA, dan SMK.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-slate-300">
            <span>Firebase Firestore (Spark Free Tier)</span>
            <span aria-hidden="true">·</span>
            <span>Aturan Keamanan RBAC</span>
            <span aria-hidden="true">·</span>
            <span>Ekspor Canvas & PHP/MySQL</span>
          </div>
        </div>
      </div>

      <div className="lg:col-span-5 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-14 bg-white">
        <div className="mx-auto w-full max-w-sm">
          <div className="flex items-center gap-3 mb-8 lg:hidden">
            <img
              src={DEFAULT_LOGO}
              alt="Logo BISD"
              referrerPolicy="no-referrer"
              className="h-10 w-10 rounded-lg border border-slate-200 p-1 object-contain"
            />
            <span className="text-lg font-bold text-navy-900">Buku Induk Siswa Digital</span>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-navy-900">Masuk ke Sistem</h1>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Masuk dengan akun Google sekolah atau email dan kata sandi (Admin / Guru) yang telah dibuat Administrator.
          </p>

          {authError && !isUnauthorizedDomain && !isEmailProviderDisabled && (
            <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {authError}
            </div>
          )}

          {resetSent && (
            <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
              {resetSent}
            </div>
          )}

          {isEmailProviderDisabled && (
            <div className="mt-5 rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 space-y-2">
              <p className="font-semibold text-sm">Login Email &amp; Sandi belum diaktifkan</p>
              <p className="leading-relaxed">
                Aktifkan metode <strong>Email/Password</strong> di Firebase Console (Authentication → Sign-in method) agar Admin &amp; Guru bisa masuk menggunakan email dan sandi.
              </p>
              <a
                href={authProvidersUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-navy-900 hover:underline"
              >
                Buka Sign-in Method Firebase
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}

          {isUnauthorizedDomain && (
            <div className="mt-5 rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 space-y-2.5">
              <p className="font-semibold text-sm">Domain belum diizinkan di Firebase Auth</p>
              <p className="leading-relaxed">
                Tambahkan domain di bawah ini ke daftar <strong>Authorized domains</strong> di Firebase Console (Authentication → Settings → Authorized domains):
              </p>
              <div className="flex items-center gap-2 rounded-md border border-amber-200 bg-white px-2.5 py-2">
                <code className="flex-1 text-[11px] font-mono text-slate-900 break-all">{currentHost}</code>
                <button
                  type="button"
                  onClick={handleCopyHost}
                  className="shrink-0 inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  {copied ? 'Tersalin' : 'Salin'}
                </button>
              </div>
              <a
                href={authSettingsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-navy-900 hover:underline"
              >
                Buka Pengaturan Firebase Authentication
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}

          <form onSubmit={handleEmailLogin} className="mt-6 space-y-3.5">
            <div>
              <label htmlFor="login-email" className="block text-xs font-medium text-slate-700 mb-1">
                Email Admin / Guru
              </label>
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="nama@sekolah.sch.id"
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
                  Kata Sandi
                </label>
                <button
                  type="button"
                  disabled={emailBusy}
                  onClick={handleForgotPassword}
                  className="text-xs font-medium text-navy-800 hover:underline cursor-pointer disabled:opacity-50"
                >
                  Lupa sandi?
                </button>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-navy-700 focus:outline-none focus:ring-2 focus:ring-navy-700/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-2.5 rounded p-0.5 text-slate-400 hover:text-navy-900 cursor-pointer"
                  aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={emailBusy || busy}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-navy-800 transition-colors cursor-pointer disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              {emailBusy ? 'Memverifikasi...' : 'Masuk dengan Email & Sandi'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
            <div className="h-px flex-1 bg-slate-200" />
            <span>atau</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            onClick={handleLogin}
            disabled={busy || emailBusy}
            className="w-full inline-flex items-center justify-center gap-3 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-navy-900 hover:bg-slate-50 transition-colors cursor-pointer disabled:opacity-60"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M21.35 11.1H12v2.9h5.35c-.23 1.48-1.72 4.35-5.35 4.35-3.22 0-5.85-2.67-5.85-5.95S8.78 6.45 12 6.45c1.83 0 3.06.78 3.76 1.45l2.56-2.47C16.68 3.9 14.55 3 12 3 7.03 3 3 7.03 3 12s4.03 9 9 9c5.19 0 8.64-3.65 8.64-8.79 0-.59-.06-1.04-.29-1.11z"
              />
            </svg>
            {busy ? 'Menghubungkan...' : 'Masuk dengan Google'}
          </button>

          <div className="mt-8 border-t border-slate-200 pt-6 space-y-3 text-xs text-slate-600">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="h-4 w-4 text-navy-700 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Database terhubung ke <strong className="text-slate-900">Firebase Firestore</strong> dengan
                isolasi data pribadi keluarga & kesehatan serta validasi peran (Administrator, Operator,
                Kepala Sekolah, Viewer).
              </p>
            </div>
            <p className="text-slate-500 leading-relaxed pl-6.5">
              Paket gratis (Spark Free Tier) menyediakan 50.000 pembacaan dan 40.000 penulisan per hari.
              File foto & lampiran disimpan di penyimpanan lokal browser (IndexedDB) agar kuota Firebase tetap hemat.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
