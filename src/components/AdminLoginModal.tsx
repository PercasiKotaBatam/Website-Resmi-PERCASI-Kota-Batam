import { Check, Cloud, Copy, ExternalLink, Eye, EyeOff, KeyRound, Lock, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  FIREBASE_PROJECT_ID,
  signInWithGoogleAdmin,
} from '../utils/firebase';

interface AdminLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (token: string, username: string, firebaseUser?: User) => void;
}

interface AdminStatusResponse {
  configured: boolean;
  source: 'env' | 'claimed' | 'unconfigured';
}

type AuthBackendMode = 'server' | 'static';

export function AdminLoginModal({
  isOpen,
  onClose,
  onSuccess,
}: AdminLoginModalProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [backendMode, setBackendMode] = useState<AuthBackendMode>('server');
  const [configured, setConfigured] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [copiedDomain, setCopiedDomain] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setError('');
    setErrorCode('');
    setCopiedDomain(false);
    setPassword('');
    setShowPassword(false);
    setGoogleSubmitting(false);
    setStatusLoading(true);

    fetch('/api/admin/status', { cache: 'no-store' })
      .then(async (res) => {
        const contentType = res.headers.get('content-type') || '';
        if (!res.ok || !contentType.includes('application/json')) {
          throw new Error('STATIC_HOST');
        }
        return (await res.json()) as AdminStatusResponse;
      })
      .then((data) => {
        if (!cancelled) {
          setBackendMode('server');
          setConfigured(Boolean(data.configured));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setBackendMode('static');
          setConfigured(false);
        }
      })
      .finally(() => {
        if (!cancelled) setStatusLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleGoogleSignIn = async () => {
    setError('');
    setErrorCode('');
    setCopiedDomain(false);
    setGoogleSubmitting(true);
    try {
      const result = await signInWithGoogleAdmin();
      if (result.ok === false) {
        setError(result.error);
        setErrorCode(result.code ?? '');
        return;
      }
      onSuccess(
        `firebase:${result.user.uid}`,
        result.user.email || BOOTSTRAPPED_ADMIN_EMAIL,
        result.user
      );
      onClose();
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const currentHostname =
    typeof window !== 'undefined' ? window.location.hostname : 'percasikotabatam.github.io';
  const firebaseAuthSettingsUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`;

  const handleCopyDomain = async () => {
    try {
      await navigator.clipboard.writeText(currentHostname);
      setCopiedDomain(true);
      window.setTimeout(() => setCopiedDomain(false), 2500);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (backendMode !== 'server' || !configured) {
      setError(
        'Login username & password belum dikonfigurasi di server. Gunakan akun Google Admin resmi.'
      );
      return;
    }

    const cleanUsername = username.trim();
    if (!cleanUsername || !password) {
      setError('Username dan password wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUsername, password }),
      });

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setBackendMode('static');
        setConfigured(false);
        setError(
          'Server autentikasi tidak tersedia. Silakan masuk menggunakan akun Google Admin resmi.'
        );
        return;
      }

      const payload = (await res.json()) as {
        token?: string;
        username?: string;
        error?: string;
      };

      if (!res.ok || !payload.token) {
        setError(payload.error || 'Username atau password admin tidak sesuai.');
        return;
      }

      onSuccess(payload.token, payload.username || cleanUsername);
      setUsername('');
      setPassword('');
      onClose();
    } catch {
      setError('Gagal terhubung ke layanan autentikasi admin. Periksa koneksi lalu coba kembali.');
    } finally {
      setSubmitting(false);
    }
  };

  const isServerConfigured = backendMode === 'server' && configured;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-login-title"
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#0F2342] text-white">
              {isServerConfigured ? (
                <KeyRound className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Lock className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2
                id="admin-login-title"
                className="text-base font-extrabold text-[#0F2342]"
              >
                Masuk Mode Admin
              </h2>
              <p className="text-[11px] text-slate-500">
                Otorisasi Pengurus PERCASI Kota Batam
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog login admin"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {statusLoading ? (
          <div className="p-6 text-center text-sm text-slate-600">
            Memeriksa status keamanan admin...
          </div>
        ) : (
          <div className="space-y-4 p-6">
            {/* Primary Cloud Sync Login (Google Admin) */}
            <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
              <div className="flex items-start gap-2.5">
                <Cloud className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-extrabold text-emerald-950">
                    Akses Resmi Pengurus (Sinkron Cloud)
                  </p>
                  <p className="mt-1 text-[11px] leading-relaxed text-emerald-900">
                    Masuk dengan akun Google Admin{' '}
                    <span className="font-mono font-semibold">{BOOTSTRAPPED_ADMIN_EMAIL}</span>{' '}
                    agar perubahan atlet, turnamen, peringkat awal, dan pairing tersimpan permanen di Cloud Firestore. Hanya akun terdaftar yang dapat masuk dan mengedit situs.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={googleSubmitting || submitting}
                className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-md bg-[#0F2342] px-4 text-xs font-bold text-white transition-colors hover:bg-[#173360] disabled:opacity-60"
              >
                <Cloud className="h-4 w-4" aria-hidden="true" />
                <span>
                  {googleSubmitting
                    ? 'Menghubungkan akun Google...'
                    : 'Masuk dengan Google Admin'}
                </span>
              </button>

              {errorCode === 'auth/unauthorized-domain' && (
                <div className="mt-3 space-y-2 rounded-md border border-amber-300 bg-white p-3 text-[11px] text-slate-700">
                  <p className="font-bold text-[#0F2342]">
                    Cara Mengaktifkan Login Google di {currentHostname}:
                  </p>
                  <ol className="list-decimal space-y-1 pl-4 leading-relaxed">
                    <li>
                      Salin domain <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[10px] font-bold">{currentHostname}</code>.
                    </li>
                    <li>
                      Buka Firebase Console → <strong>Authentication → Settings → Authorized domains → Add domain</strong>, lalu tempel domain tersebut.
                    </li>
                  </ol>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleCopyDomain()}
                      className="inline-flex h-8 items-center gap-1.5 rounded border border-slate-300 bg-slate-50 px-2.5 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      {copiedDomain ? (
                        <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>{copiedDomain ? 'Domain Tersalin' : `Salin ${currentHostname}`}</span>
                    </button>
                    <a
                      href={firebaseAuthSettingsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded bg-emerald-700 px-3 text-[11px] font-bold text-white hover:bg-emerald-800"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Buka Pengaturan Firebase</span>
                    </a>
                  </div>
                </div>
              )}
            </div>

            {error && !isServerConfigured && (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-[#B91C1C]"
              >
                {error}
              </div>
            )}

            {isServerConfigured ? (
              <>
                <div className="relative flex items-center py-1">
                  <div className="grow border-t border-slate-200" />
                  <span className="mx-3 shrink-0 text-[11px] font-semibold text-slate-500">
                    atau Login Username &amp; Password Admin
                  </span>
                  <div className="grow border-t border-slate-200" />
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  {error && (
                    <div
                      role="alert"
                      className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-[#B91C1C]"
                    >
                      {error}
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="admin-auth-username"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Username Admin
                    </label>
                    <input
                      id="admin-auth-username"
                      type="text"
                      autoComplete="username"
                      required
                      minLength={1}
                      maxLength={64}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Masukkan username admin"
                      className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#0F2342] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="admin-auth-password"
                      className="mb-1 block text-xs font-semibold text-slate-700"
                    >
                      Password Admin
                    </label>
                    <div className="relative flex items-center">
                      <input
                        id="admin-auth-password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        required
                        minLength={1}
                        maxLength={128}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan password admin"
                        className="h-10 w-full rounded-md border border-slate-300 pr-10 pl-3 text-sm focus:border-[#0F2342] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                        className="absolute right-2 inline-flex h-8 w-8 items-center justify-center rounded text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
                    <button
                      type="button"
                      onClick={onClose}
                      className="inline-flex h-10 items-center rounded-md border border-slate-300 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      disabled={submitting || googleSubmitting}
                      className="inline-flex h-10 items-center rounded-md bg-[#0F2342] px-5 text-xs font-bold text-white hover:bg-[#173360] disabled:opacity-60"
                    >
                      {submitting ? 'Memverifikasi...' : 'Masuk Mode Admin'}
                    </button>
                  </div>
                </form>
              </>
            ) : (
              <div
                data-testid="admin-login-locked-notice"
                className="space-y-3"
              >
                <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs leading-relaxed text-slate-700">
                  <p className="flex items-center gap-1.5 font-bold text-[#0F2342]">
                    <Lock className="h-3.5 w-3.5 shrink-0 text-slate-600" aria-hidden="true" />
                    <span>Pendaftaran Akun Admin Ditutup</span>
                  </p>
                  <p className="mt-1 text-[11px] text-slate-600">
                    {backendMode === 'server'
                      ? 'Login username & password dikunci hingga pemilik situs mengatur ADMIN_USERNAME dan ADMIN_PASSWORD di Settings → Secrets. Pengunjung umum tidak dapat membuat akun admin.'
                      : 'Pada situs publik ini, akses Mode Admin dikunci khusus untuk akun Google Admin resmi PERCASI Kota Batam. Pengunjung umum tidak dapat membuat akun admin lokal.'}
                  </p>
                </div>
                <div className="flex items-center justify-end border-t border-slate-200 pt-3">
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex h-10 items-center rounded-md border border-slate-300 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
