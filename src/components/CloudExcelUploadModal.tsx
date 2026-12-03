import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Lock,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  Athlete,
  TimeControlCategory,
  Tournament,
  TournamentStatus,
} from '../types/chess';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  FIREBASE_PROJECT_ID,
  signInWithGoogleAdmin,
} from '../utils/firebase';
import {
  formatRatingDelta,
  generateThreeSheetTournamentExcelBytes,
  getPlayerDisplayParts,
  parseThreeSheetTournamentExcelBuffer,
  type ThreeSheetTournamentParseResult,
} from '../utils/portalLogic';
import {
  hasStaticAdminClaimed,
  setupStaticAdmin,
  verifyStaticAdmin,
} from '../utils/staticAdminAuth';
import { downloadBinaryFile } from '../utils/storage';
import { TitleBadge } from './TitleBadge';

export interface CloudExcelUploadPayload {
  targetMode: 'existing' | 'new';
  targetTournamentId?: string;
  replaceExistingPairings?: boolean;
  newTournamentMeta?: {
    name: string;
    status: TournamentStatus;
    venue: string;
    startDate: string;
    endDate: string;
    timeControlCategory: TimeControlCategory;
    timeControlDetail: string;
    rounds: number;
    chiefArbiter: string;
    description: string;
  };
  parsed: ThreeSheetTournamentParseResult;
}

interface CloudExcelUploadModalProps {
  isOpen: boolean;
  tournaments: Tournament[];
  athletes: Athlete[];
  isCloudAdmin: boolean;
  cloudAdminEmail?: string | null;
  onClose: () => void;
  onCredentialVerified: (token: string, username: string) => void;
  onCloudConnected: (user: User) => void;
  onConfirmUpload: (payload: CloudExcelUploadPayload) => Promise<void>;
}

interface AdminStatusResponse {
  configured: boolean;
  source: 'env' | 'claimed' | 'unconfigured';
}

export function CloudExcelUploadModal({
  isOpen,
  tournaments,
  athletes,
  isCloudAdmin,
  cloudAdminEmail,
  onClose,
  onCredentialVerified,
  onCloudConnected,
  onConfirmUpload,
}: CloudExcelUploadModalProps) {
  const [statusLoading, setStatusLoading] = useState(true);
  const [backendMode, setBackendMode] = useState<'server' | 'static'>('server');
  const [configured, setConfigured] = useState(true);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [verifyingCred, setVerifyingCred] = useState(false);
  const [credVerified, setCredVerified] = useState(false);
  const [verifiedUsername, setVerifiedUsername] = useState('');
  const [credError, setCredError] = useState('');

  const [googleSubmitting, setGoogleSubmitting] = useState(false);
  const [cloudError, setCloudError] = useState('');
  const [cloudErrorCode, setCloudErrorCode] = useState('');
  const [copiedDomain, setCopiedDomain] = useState(false);

  const [targetMode, setTargetMode] = useState<'existing' | 'new'>('existing');
  const [targetTournamentId, setTargetTournamentId] = useState('');
  const [replaceExistingPairings, setReplaceExistingPairings] = useState(false);

  const [newName, setNewName] = useState('');
  const [newStatus, setNewStatus] = useState<TournamentStatus>('Selesai');
  const [newVenue, setNewVenue] = useState('Kepri Mall Batam');
  const [newStartDate, setNewStartDate] = useState('22 Nov 2026');
  const [newEndDate, setNewEndDate] = useState('23 Nov 2026');
  const [newTimeControlCategory, setNewTimeControlCategory] =
    useState<TimeControlCategory>('Rapid');
  const [newTimeControlDetail, setNewTimeControlDetail] = useState('15 menit + 10 detik');
  const [newRounds, setNewRounds] = useState('7');
  const [newChiefArbiter, setNewChiefArbiter] = useState('WN Agus Kurniawan, FA');
  const [newDescription, setNewDescription] = useState('');

  const [uploadedFileName, setUploadedFileName] = useState('');
  const [parsedResult, setParsedResult] =
    useState<ThreeSheetTournamentParseResult | null>(null);
  const [previewSheetTab, setPreviewSheetTab] = useState<
    'pairings' | 'standings'
  >('standings');

  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [uploadSuccess, setUploadSuccess] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    setCredVerified(false);
    setVerifiedUsername('');
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setCredError('');
    setCloudError('');
    setCloudErrorCode('');
    setCopiedDomain(false);
    setUploadedFileName('');
    setParsedResult(null);
    setUploadError('');
    setUploadSuccess('');
    setUploading(false);
    setReplaceExistingPairings(false);
    if (tournaments.length > 0) {
      setTargetMode('existing');
      setTargetTournamentId(tournaments[0]!.id);
    } else {
      setTargetMode('new');
      setTargetTournamentId('');
    }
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
          setConfigured(hasStaticAdminClaimed());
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
      if (e.key === 'Escape' && !uploading) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, uploading, onClose]);

  if (!isOpen) return null;

  const currentHostname =
    typeof window !== 'undefined'
      ? window.location.hostname
      : 'percasikotabatam.github.io';
  const firebaseAuthSettingsUrl = `https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`;

  const handleCopyDomain = async () => {
    try {
      await navigator.clipboard.writeText(currentHostname);
      setCopiedDomain(true);
      window.setTimeout(() => setCopiedDomain(false), 2500);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleVerifyCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setCredError('');
    const cleanUser = username.trim();
    if (!cleanUser || !password) {
      setCredError('Username dan password admin wajib diisi.');
      return;
    }
    if (!configured && password !== confirmPassword) {
      setCredError('Konfirmasi password tidak cocok.');
      return;
    }

    setVerifyingCred(true);
    try {
      if (backendMode === 'static') {
        const res = configured
          ? await verifyStaticAdmin(cleanUser, password)
          : await setupStaticAdmin(cleanUser, password);
        if (!res.ok) {
          setCredVerified(false);
          setCredError(res.error);
          return;
        }
        setConfigured(true);
        setCredVerified(true);
        setVerifiedUsername(res.username);
        setPassword('');
        setConfirmPassword('');
        onCredentialVerified(res.token, res.username);
        return;
      }

      const endpoint = configured ? '/api/admin/login' : '/api/admin/setup';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: cleanUser, password }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setBackendMode('static');
        setConfigured(hasStaticAdminClaimed());
        setCredError(
          'Server autentikasi tidak tersedia. Coba verifikasi ulang menggunakan kredensial lokal.'
        );
        return;
      }

      const payload = (await res.json()) as {
        token?: string;
        username?: string;
        error?: string;
      };
      if (!res.ok || !payload.token) {
        setCredVerified(false);
        setCredError(
          payload.error || 'Username atau password admin tidak sesuai.'
        );
        return;
      }

      setConfigured(true);
      setCredVerified(true);
      setVerifiedUsername(payload.username || cleanUser);
      setPassword('');
      setConfirmPassword('');
      onCredentialVerified(payload.token, payload.username || cleanUser);
    } catch {
      setCredVerified(false);
      setCredError('Gagal memverifikasi username dan password admin.');
    } finally {
      setVerifyingCred(false);
    }
  };

  const handleActivateCloudSync = async () => {
    setCloudError('');
    setCloudErrorCode('');
    setGoogleSubmitting(true);
    try {
      const result = await signInWithGoogleAdmin();
      if (result.ok === false) {
        setCloudError(result.error);
        setCloudErrorCode(result.code ?? '');
        return;
      }
      onCloudConnected(result.user);
    } finally {
      setGoogleSubmitting(false);
    }
  };

  const handleDownloadThreeSheetTemplate = () => {
    downloadBinaryFile(
      'template-turnamen-3-sheet-percasi-batam.xlsx',
      generateThreeSheetTournamentExcelBytes(),
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
  };

  const handleExcelFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    setUploadSuccess('');
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseThreeSheetTournamentExcelBuffer(buffer);
      setUploadedFileName(file.name);
      setParsedResult(parsed);
      if (parsed.standings.length > 0) {
        setPreviewSheetTab('standings');
      } else if (parsed.pairings.length > 0) {
        setPreviewSheetTab('pairings');
      }
    } finally {
      e.target.value = '';
    }
  };

  const hasValidWorkbookData = Boolean(
    parsedResult &&
      parsedResult.errors.length === 0 &&
      (parsedResult.pairings.length > 0 || parsedResult.standings.length > 0)
  );
  const targetValid =
    targetMode === 'existing'
      ? Boolean(targetTournamentId)
      : Boolean(newName.trim() && newVenue.trim() && newChiefArbiter.trim());
  const canSubmitUpload =
    credVerified && isCloudAdmin && hasValidWorkbookData && targetValid && !uploading;

  const handleExecuteUpload = async () => {
    setUploadError('');
    setUploadSuccess('');

    if (!credVerified) {
      setUploadError(
        'Masukkan dan verifikasi username & password admin yang benar terlebih dahulu.'
      );
      return;
    }
    if (!isCloudAdmin) {
      setUploadError(
        'Sinkron Cloud wajib aktif sebelum mengunggah data ke website.'
      );
      return;
    }
    if (!parsedResult || parsedResult.errors.length > 0) {
      setUploadError(
        'Unggah file Excel 3 sheet ("Pairing Babak", "Hasil Babak", "Klasemen Akhir") yang valid terlebih dahulu.'
      );
      return;
    }
    if (!targetValid) {
      setUploadError(
        targetMode === 'existing'
          ? 'Pilih turnamen tujuan terlebih dahulu.'
          : 'Lengkapi Nama Turnamen, Venue, dan Wasit Utama untuk turnamen baru.'
      );
      return;
    }

    setUploading(true);
    try {
      await onConfirmUpload({
        targetMode,
        targetTournamentId:
          targetMode === 'existing' ? targetTournamentId : undefined,
        replaceExistingPairings,
        newTournamentMeta:
          targetMode === 'new'
            ? {
                name: newName.trim(),
                status: newStatus,
                venue: newVenue.trim(),
                startDate: newStartDate.trim() || '22 Nov 2026',
                endDate:
                  newEndDate.trim() || newStartDate.trim() || '23 Nov 2026',
                timeControlCategory: newTimeControlCategory,
                timeControlDetail:
                  newTimeControlDetail.trim() || newTimeControlCategory,
                rounds: Number.parseInt(newRounds, 10) || 7,
                chiefArbiter: newChiefArbiter.trim(),
                description: newDescription.trim(),
              }
            : undefined,
        parsed: parsedResult,
      });

      setUploadSuccess(
        `Berhasil mengunggah & menyinkronkan ke Cloud (${parsedResult.pairings.length} meja pairing/hasil dan ${parsedResult.standings.length} baris klasemen akhir).`
      );
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : 'Gagal mengunggah dan menyinkronkan data ke Cloud.'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={() => {
        if (!uploading) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cloud-excel-upload-title"
        onClick={(e) => e.stopPropagation()}
        className="relative flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xl"
      >
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#0F2342] text-white shrink-0">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="cloud-excel-upload-title"
                className="text-lg font-extrabold text-[#0F2342]"
              >
                Upload Excel Turnamen ke Website
              </h2>
              <p className="text-xs text-slate-500">
                Wajib verifikasi Username &amp; Password Admin serta Sinkron Cloud aktif sebelum mengunggah 3 sheet Excel
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={uploading}
            onClick={onClose}
            aria-label="Tutup dialog upload excel ke website"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-6">
          {/* Two Mandatory Security Gates */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* Gate 1: Username & Password Verification */}
            <section
              aria-label="Syarat 1 Verifikasi Username dan Password"
              className={`rounded-lg border p-4 ${
                credVerified
                  ? 'border-emerald-300 bg-emerald-50/70'
                  : 'border-slate-200 bg-slate-50'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound
                    className={`h-4 w-4 ${
                      credVerified ? 'text-emerald-700' : 'text-[#0F2342]'
                    }`}
                    aria-hidden="true"
                  />
                  <h3 className="text-xs font-extrabold text-[#0F2342] uppercase tracking-wide">
                    1. Verifikasi Username &amp; Password *
                  </h3>
                </div>
                {credVerified ? (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Terverifikasi
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    Belum Verifikasi
                  </span>
                )}
              </div>

              {statusLoading ? (
                <p className="mt-3 text-xs text-slate-600">
                  Memeriksa status autentikasi...
                </p>
              ) : credVerified ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-200 bg-white px-3 py-2.5 text-xs">
                  <span className="font-semibold text-emerald-950">
                    Akun terverifikasi: <span className="font-mono">{verifiedUsername}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setCredVerified(false);
                      setVerifiedUsername('');
                      setPassword('');
                    }}
                    className="text-[11px] font-bold text-[#0F2342] hover:underline"
                  >
                    Verifikasi Ulang
                  </button>
                </div>
              ) : (
                <form onSubmit={handleVerifyCredentials} className="mt-3 space-y-3">
                  {!configured && (
                    <p className="rounded border border-amber-200 bg-amber-50 px-2.5 py-2 text-[11px] text-amber-950">
                      Akun admin belum diatur di {backendMode === 'server' ? 'server ini' : 'browser ini'}. Buat username &amp; password (min. 8 karakter) untuk mengaktifkan verifikasi upload.
                    </p>
                  )}
                  {credError && (
                    <div
                      role="alert"
                      className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-[#B91C1C]"
                    >
                      {credError}
                    </div>
                  )}
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <div>
                      <label
                        htmlFor="upload-gate-username"
                        className="mb-1 block text-[11px] font-semibold text-slate-700"
                      >
                        Username Admin
                      </label>
                      <input
                        id="upload-gate-username"
                        type="text"
                        required
                        minLength={3}
                        maxLength={64}
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Username admin"
                        className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs focus:border-[#0F2342] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="upload-gate-password"
                        className="mb-1 block text-[11px] font-semibold text-slate-700"
                      >
                        Password Admin
                      </label>
                      <div className="relative flex items-center">
                        <input
                          id="upload-gate-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          minLength={configured ? 1 : 8}
                          maxLength={128}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Password admin"
                          className="h-9 w-full rounded-md border border-slate-300 bg-white pr-8 pl-2.5 text-xs focus:border-[#0F2342] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={
                            showPassword
                              ? 'Sembunyikan password upload'
                              : 'Tampilkan password upload'
                          }
                          className="absolute right-1.5 inline-flex h-7 w-7 items-center justify-center rounded text-slate-500 hover:bg-slate-100"
                        >
                          {showPassword ? (
                            <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                  {!configured && (
                    <div>
                      <label
                        htmlFor="upload-gate-confirm-password"
                        className="mb-1 block text-[11px] font-semibold text-slate-700"
                      >
                        Konfirmasi Password
                      </label>
                      <input
                        id="upload-gate-confirm-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={8}
                        maxLength={128}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ulangi password admin"
                        className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs focus:border-[#0F2342] focus:outline-none"
                      />
                    </div>
                  )}
                  <button
                    type="submit"
                    disabled={verifyingCred}
                    className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-[#0F2342] px-3 text-xs font-bold text-white hover:bg-[#173360] disabled:opacity-60"
                  >
                    <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {verifyingCred
                        ? 'Memverifikasi...'
                        : configured
                          ? 'Verifikasi Username & Password'
                          : 'Aktifkan & Verifikasi Akun'}
                    </span>
                  </button>
                </form>
              )}
            </section>

            {/* Gate 2: Cloud Sync Active */}
            <section
              aria-label="Syarat 2 Status Sinkron Cloud"
              className={`rounded-lg border p-4 ${
                isCloudAdmin
                  ? 'border-emerald-300 bg-emerald-50/70'
                  : 'border-amber-300 bg-amber-50/70'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Cloud
                    className={`h-4 w-4 ${
                      isCloudAdmin ? 'text-emerald-700' : 'text-amber-800'
                    }`}
                    aria-hidden="true"
                  />
                  <h3 className="text-xs font-extrabold text-[#0F2342] uppercase tracking-wide">
                    2. Status Sinkron Cloud *
                  </h3>
                </div>
                {isCloudAdmin ? (
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Sinkron Cloud Aktif
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded bg-red-100 px-2 py-0.5 text-[11px] font-bold text-[#B91C1C]">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    Belum Aktif
                  </span>
                )}
              </div>

              {isCloudAdmin ? (
                <div className="mt-3 space-y-2">
                  <div className="rounded-md border border-emerald-200 bg-white px-3 py-2.5 text-xs text-emerald-950">
                    <p className="font-bold">Cloud Firestore Siap Digunakan</p>
                    <p className="mt-0.5 text-[11px] text-emerald-800">
                      Terhubung sebagai{' '}
                      <span className="font-mono font-semibold">
                        {cloudAdminEmail || BOOTSTRAPPED_ADMIN_EMAIL}
                      </span>
                      . Data yang diunggah akan langsung tersinkron di Laptop, HP Android, dan GitHub.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="mt-3 space-y-3">
                  <p className="text-xs leading-relaxed text-amber-950">
                    Hubungkan akun Google Admin ({BOOTSTRAPPED_ADMIN_EMAIL}) agar hasil upload Excel tersimpan permanen ke Cloud Firestore dan langsung tampil di semua perangkat.
                  </p>
                  {cloudError && (
                    <div
                      role="alert"
                      className="rounded border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-[#B91C1C]"
                    >
                      {cloudError}
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleActivateCloudSync()}
                    disabled={googleSubmitting}
                    className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-md bg-emerald-700 px-3 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-60"
                  >
                    <Cloud className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {googleSubmitting
                        ? 'Menghubungkan Sinkron Cloud...'
                        : 'Aktifkan Sinkron Cloud (Google Admin)'}
                    </span>
                  </button>

                  {cloudErrorCode === 'auth/unauthorized-domain' && (
                    <div className="space-y-2 rounded-md border border-amber-300 bg-white p-2.5 text-[11px] text-slate-700">
                      <p className="font-bold text-[#0F2342]">
                        Tambahkan domain {currentHostname} ke Firebase Authorized Domains:
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCopyDomain()}
                          className="inline-flex h-7 items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                        >
                          {copiedDomain ? (
                            <Check className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                          ) : (
                            <Copy className="h-3 w-3" aria-hidden="true" />
                          )}
                          <span>
                            {copiedDomain ? 'Tersalin' : `Salin ${currentHostname}`}
                          </span>
                        </button>
                        <a
                          href={firebaseAuthSettingsUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-7 items-center gap-1 rounded bg-[#0F2342] px-2.5 text-[11px] font-bold text-white hover:bg-[#173360]"
                        >
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          <span>Firebase Settings</span>
                        </a>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </section>
          </div>

          {/* Step 3: Target Tournament & 3-Sheet Excel Upload */}
          <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h3 className="text-sm font-extrabold text-[#0F2342]">
                  3. Pilih Turnamen &amp; File Excel (3 Sheet)
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  Struktur workbook wajib terdiri dari Sheet1: <strong>Pairing Babak</strong>, Sheet2: <strong>Hasil Babak</strong>, dan Sheet3: <strong>Klasemen Akhir</strong>.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadThreeSheetTemplate}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Unduh Template Excel (3 Sheet)</span>
              </button>
            </div>

            {/* Target tournament selection */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="cloud-upload-target-mode"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Tujuan Upload Turnamen
                </label>
                <select
                  id="cloud-upload-target-mode"
                  value={targetMode}
                  onChange={(e) =>
                    setTargetMode(e.target.value as 'existing' | 'new')
                  }
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F2342] focus:border-[#0F2342] focus:outline-none"
                >
                  <option value="existing">
                    Perbarui Turnamen yang Sudah Ada
                  </option>
                  <option value="new">Buat Turnamen Baru</option>
                </select>
              </div>

              {targetMode === 'existing' ? (
                <div>
                  <label
                    htmlFor="cloud-upload-existing-trn"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Pilih Turnamen Tujuan
                  </label>
                  <select
                    id="cloud-upload-existing-trn"
                    value={targetTournamentId}
                    onChange={(e) => setTargetTournamentId(e.target.value)}
                    className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F2342] focus:border-[#0F2342] focus:outline-none"
                  >
                    {tournaments.map((trn) => (
                      <option key={trn.id} value={trn.id}>
                        {trn.name} ({trn.startDate})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="cloud-upload-new-name"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Nama Turnamen Baru *
                  </label>
                  <input
                    id="cloud-upload-new-name"
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Contoh: Wali Kota Batam Cup 2026"
                    className="h-10 w-full rounded-md border border-slate-300 px-3 text-xs focus:border-[#0F2342] focus:outline-none"
                  />
                </div>
              )}
            </div>

            {targetMode === 'existing' ? (
              <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={replaceExistingPairings}
                  onChange={(e) => setReplaceExistingPairings(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-[#0F2342]"
                />
                <span>
                  Ganti seluruh pairing sebelumnya (jika tidak dicentang, hanya babak yang ada di Excel yang diperbarui)
                </span>
              </label>
            ) : (
              <div className="grid gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label
                    htmlFor="cloud-upload-new-status"
                    className="mb-1 block text-[11px] font-semibold text-slate-700"
                  >
                    Status
                  </label>
                  <select
                    id="cloud-upload-new-status"
                    value={newStatus}
                    onChange={(e) =>
                      setNewStatus(e.target.value as TournamentStatus)
                    }
                    className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs focus:border-[#0F2342] focus:outline-none"
                  >
                    <option value="Selesai">Selesai</option>
                    <option value="Sedang Berlangsung">Sedang Berlangsung</option>
                    <option value="Akan Datang">Akan Datang</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="cloud-upload-new-venue"
                    className="mb-1 block text-[11px] font-semibold text-slate-700"
                  >
                    Lokasi / Venue *
                  </label>
                  <input
                    id="cloud-upload-new-venue"
                    type="text"
                    value={newVenue}
                    onChange={(e) => setNewVenue(e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs focus:border-[#0F2342] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cloud-upload-new-arbiter"
                    className="mb-1 block text-[11px] font-semibold text-slate-700"
                  >
                    Wasit Utama *
                  </label>
                  <input
                    id="cloud-upload-new-arbiter"
                    type="text"
                    value={newChiefArbiter}
                    onChange={(e) => setNewChiefArbiter(e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs focus:border-[#0F2342] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cloud-upload-new-dates"
                    className="mb-1 block text-[11px] font-semibold text-slate-700"
                  >
                    Tanggal Mulai / Selesai
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <input
                      id="cloud-upload-new-dates"
                      type="text"
                      aria-label="Tanggal mulai turnamen baru"
                      value={newStartDate}
                      onChange={(e) => setNewStartDate(e.target.value)}
                      className="h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-xs"
                    />
                    <input
                      type="text"
                      aria-label="Tanggal selesai turnamen baru"
                      value={newEndDate}
                      onChange={(e) => setNewEndDate(e.target.value)}
                      className="h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="cloud-upload-new-tc"
                    className="mb-1 block text-[11px] font-semibold text-slate-700"
                  >
                    Kontrol Waktu &amp; Babak
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      id="cloud-upload-new-tc"
                      value={newTimeControlCategory}
                      onChange={(e) =>
                        setNewTimeControlCategory(
                          e.target.value as TimeControlCategory
                        )
                      }
                      className="h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-xs"
                    >
                      <option value="Catur Cepat">Catur Cepat</option>
                      <option value="Standard">Standard</option>
                      <option value="Rapid">Rapid</option>
                      <option value="Blitz">Blitz</option>
                    </select>
                    <input
                      type="number"
                      aria-label="Jumlah babak"
                      min={1}
                      max={20}
                      value={newRounds}
                      onChange={(e) => setNewRounds(e.target.value)}
                      className="font-mono-tabular h-9 w-full rounded-md border border-slate-300 bg-white px-2 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <label
                    htmlFor="cloud-upload-new-tc-detail"
                    className="mb-1 block text-[11px] font-semibold text-slate-700"
                  >
                    Detail Waktu
                  </label>
                  <input
                    id="cloud-upload-new-tc-detail"
                    type="text"
                    value={newTimeControlDetail}
                    onChange={(e) => setNewTimeControlDetail(e.target.value)}
                    className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label
                    htmlFor="cloud-upload-new-desc"
                    className="mb-1 block text-[11px] font-semibold text-slate-700"
                  >
                    Deskripsi Singkat (Opsional)
                  </label>
                  <input
                    id="cloud-upload-new-desc"
                    type="text"
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder="Keterangan penyelenggaraan turnamen..."
                    className="h-9 w-full rounded-md border border-slate-300 bg-white px-2.5 text-xs"
                  />
                </div>
              </div>
            )}

            {/* Excel Dropzone */}
            <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 p-4">
              <label
                htmlFor="cloud-three-sheet-excel-input"
                className="flex cursor-pointer flex-col items-center justify-center gap-1.5 py-2 text-center"
              >
                <Upload className="h-6 w-6 text-[#0F2342]" aria-hidden="true" />
                <span className="text-xs font-bold text-[#0F2342]">
                  Pilih File Excel 3 Sheet (.xlsx / .xls)
                </span>
                <span className="text-[11px] text-slate-500">
                  Sheet1: Pairing Babak · Sheet2: Hasil Babak · Sheet3: Klasemen Akhir
                </span>
                {uploadedFileName && (
                  <span className="mt-1 rounded border border-emerald-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                    Berkas dimuat: {uploadedFileName}
                  </span>
                )}
              </label>
              <input
                id="cloud-three-sheet-excel-input"
                type="file"
                accept=".xlsx,.xls"
                onChange={(e) => void handleExcelFileChange(e)}
                className="sr-only"
              />
            </div>

            {/* Parse Results & Sheet Status */}
            {parsedResult && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div
                    className={`rounded-md border p-3 text-xs ${
                      parsedResult.matchedSheets.pairingSheet
                        ? 'border-emerald-200 bg-emerald-50/60'
                        : 'border-red-200 bg-red-50'
                    }`}
                  >
                    <p className="font-bold text-[#0F2342]">
                      Sheet1: Pairing Babak
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      {parsedResult.matchedSheets.pairingSheet
                        ? `${parsedResult.pairingCount} meja terbaca`
                        : 'Sheet belum ditemukan'}
                    </p>
                  </div>
                  <div
                    className={`rounded-md border p-3 text-xs ${
                      parsedResult.matchedSheets.hasilSheet
                        ? 'border-emerald-200 bg-emerald-50/60'
                        : 'border-red-200 bg-red-50'
                    }`}
                  >
                    <p className="font-bold text-[#0F2342]">
                      Sheet2: Hasil Babak
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      {parsedResult.matchedSheets.hasilSheet
                        ? `${parsedResult.hasilCount} hasil pertandingan terbaca`
                        : 'Sheet belum ditemukan'}
                    </p>
                  </div>
                  <div
                    className={`rounded-md border p-3 text-xs ${
                      parsedResult.matchedSheets.klasemenSheet
                        ? 'border-emerald-200 bg-emerald-50/60'
                        : 'border-red-200 bg-red-50'
                    }`}
                  >
                    <p className="font-bold text-[#0F2342]">
                      Sheet3: Klasemen Akhir
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-600">
                      {parsedResult.matchedSheets.klasemenSheet
                        ? `${parsedResult.standings.length} peserta terbaca`
                        : 'Sheet belum ditemukan'}
                    </p>
                  </div>
                </div>

                {parsedResult.errors.length > 0 && (
                  <div
                    role="alert"
                    className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-[#B91C1C]"
                  >
                    <p className="font-bold">Kesalahan Struktur / Data Excel:</p>
                    <ul className="mt-1 list-disc pl-4 space-y-0.5">
                      {parsedResult.errors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {(parsedResult.standings.length > 0 ||
                  parsedResult.pairings.length > 0) && (
                  <div className="overflow-hidden rounded-md border border-slate-200">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3 py-2">
                      <div role="tablist" className="inline-flex gap-1">
                        <button
                          type="button"
                          role="tab"
                          aria-selected={previewSheetTab === 'standings'}
                          onClick={() => setPreviewSheetTab('standings')}
                          className={`h-8 rounded px-3 text-xs font-bold ${
                            previewSheetTab === 'standings'
                              ? 'bg-[#0F2342] text-white'
                              : 'text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          Pratinjau Klasemen Akhir ({parsedResult.standings.length})
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={previewSheetTab === 'pairings'}
                          onClick={() => setPreviewSheetTab('pairings')}
                          className={`h-8 rounded px-3 text-xs font-bold ${
                            previewSheetTab === 'pairings'
                              ? 'bg-[#0F2342] text-white'
                              : 'text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          Pratinjau Pairing &amp; Hasil ({parsedResult.pairings.length} Meja)
                        </button>
                      </div>
                      {parsedResult.detectedRounds.length > 0 && (
                        <span className="font-mono-tabular text-[11px] font-semibold text-slate-600">
                          Babak terdeteksi: {parsedResult.detectedRounds.join(', ')}
                        </span>
                      )}
                    </div>

                    {previewSheetTab === 'standings' ? (
                      parsedResult.standings.length === 0 ? (
                        <p className="p-4 text-center text-xs text-slate-500">
                          Sheet Klasemen Akhir belum berisi baris peringkat peserta.
                        </p>
                      ) : (
                        <div className="max-h-56 overflow-x-auto overflow-y-auto">
                          <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                            <thead>
                              <tr className="border-b border-slate-200 bg-white font-bold text-slate-600">
                                <th className="px-2.5 py-2 text-center whitespace-nowrap">Rank</th>
                                <th className="px-2.5 py-2 text-center whitespace-nowrap">S. No.</th>
                                <th className="min-w-[230px] px-3 py-2 text-center whitespace-nowrap">Name</th>
                                <th className="px-2.5 py-2 text-center whitespace-nowrap">Rating</th>
                                <th className="px-2.5 py-2 text-center whitespace-nowrap">FED</th>
                                <th className="px-2.5 py-2 text-left whitespace-nowrap">Club/Subdistrict</th>
                                <th className="px-2.5 py-2 text-center whitespace-nowrap">Pts.</th>
                                <th className="px-2.5 py-2 text-center whitespace-nowrap">Res</th>
                                <th className="px-2.5 py-2 text-center whitespace-nowrap">BH</th>
                                <th className="px-2.5 py-2 text-center whitespace-nowrap">SB</th>
                                <th className="px-2.5 py-2 text-center whitespace-nowrap">PS</th>
                                <th className="px-2.5 py-2 text-center whitespace-nowrap">Rating +/-</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {parsedResult.standings.map((row, idx) => {
                                const { displayName, masterTitle } =
                                  getPlayerDisplayParts(
                                    row.name,
                                    athletes,
                                    row.title
                                  );
                                return (
                                  <tr key={idx} className="hover:bg-slate-50">
                                    <td className="font-mono-tabular px-2.5 py-1.5 text-center font-bold text-[#0F2342]">
                                      {row.rank}
                                    </td>
                                    <td className="font-mono-tabular px-2.5 py-1.5 text-center text-slate-600">
                                      {row.sNo ?? '-'}
                                    </td>
                                    <td className="min-w-[230px] px-3 py-1.5 font-semibold text-slate-900 whitespace-nowrap">
                                      <div className="flex items-center gap-1.5 whitespace-nowrap">
                                        {masterTitle && (
                                          <TitleBadge title={masterTitle} />
                                        )}
                                        <span>{displayName}</span>
                                      </div>
                                    </td>
                                    <td className="font-mono-tabular px-2.5 py-1.5 text-center text-slate-700">
                                      {row.rating ?? '-'}
                                    </td>
                                    <td className="font-mono-tabular px-2.5 py-1.5 text-center text-slate-600">
                                      {row.fed ?? 'INA'}
                                    </td>
                                    <td className="px-2.5 py-1.5 text-slate-700 whitespace-nowrap">
                                      {row.club}
                                    </td>
                                    <td className="font-mono-tabular px-2.5 py-1.5 text-center font-bold text-[#0F2342]">
                                      {row.pointsDisplay ?? row.points.toFixed(1)}
                                    </td>
                                    <td className="font-mono-tabular px-2.5 py-1.5 text-center text-slate-600">
                                      {row.res ?? row.de ?? 0}
                                    </td>
                                    <td className="font-mono-tabular px-2.5 py-1.5 text-center text-slate-700">
                                      {row.bhDisplay ?? row.buchholz.toFixed(1)}
                                    </td>
                                    <td className="font-mono-tabular px-2.5 py-1.5 text-center text-slate-700">
                                      {row.sb ?? '-'}
                                    </td>
                                    <td className="font-mono-tabular px-2.5 py-1.5 text-center text-slate-700">
                                      {row.ps ?? '-'}
                                    </td>
                                    <td className="font-mono-tabular px-2.5 py-1.5 text-center font-bold">
                                      {formatRatingDelta(row.ratingChange)}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      )
                    ) : parsedResult.pairings.length === 0 ? (
                      <p className="p-4 text-center text-xs text-slate-500">
                        Sheet Pairing Babak dan Hasil Babak belum berisi data pertandingan.
                      </p>
                    ) : (
                      <div className="max-h-56 overflow-x-auto overflow-y-auto">
                        <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 bg-white font-bold text-slate-600">
                              <th className="px-2.5 py-2 text-center">Babak</th>
                              <th className="px-2.5 py-2 text-center">Meja</th>
                              <th className="px-3 py-2">Putih</th>
                              <th className="px-2.5 py-2 text-center">Hasil</th>
                              <th className="px-3 py-2">Hitam</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {parsedResult.pairings.map((m, idx) => {
                              const wParts = getPlayerDisplayParts(
                                m.whiteName,
                                athletes,
                                m.whiteTitle
                              );
                              const bParts = getPlayerDisplayParts(
                                m.blackName,
                                athletes,
                                m.blackTitle
                              );
                              return (
                                <tr key={idx} className="hover:bg-slate-50">
                                  <td className="font-mono-tabular px-2.5 py-1.5 text-center font-bold text-[#0F2342]">
                                    Babak {m.round}
                                  </td>
                                  <td className="font-mono-tabular px-2.5 py-1.5 text-center text-slate-600">
                                    {m.board}
                                  </td>
                                  <td className="px-3 py-1.5 font-semibold text-slate-900">
                                    <div className="flex items-center gap-1.5">
                                      {wParts.masterTitle && (
                                        <TitleBadge title={wParts.masterTitle} />
                                      )}
                                      <span>{wParts.displayName}</span>
                                    </div>
                                  </td>
                                  <td className="font-mono-tabular px-2.5 py-1.5 text-center font-bold text-[#0F2342]">
                                    {m.result === '*' ? 'Berlangsung' : m.result}
                                  </td>
                                  <td className="px-3 py-1.5 font-semibold text-slate-900">
                                    <div className="flex items-center gap-1.5">
                                      {bParts.masterTitle && (
                                        <TitleBadge title={bParts.masterTitle} />
                                      )}
                                      <span>{bParts.displayName}</span>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>

          {uploadError && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-[#B91C1C]"
            >
              {uploadError}
            </div>
          )}

          {uploadSuccess && (
            <div
              role="status"
              className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-950"
            >
              {uploadSuccess}
            </div>
          )}

        </div>

        {/* Pinned Footer: Gate Checklist & Actions */}
        <div className="flex shrink-0 flex-col justify-between gap-3 border-t border-slate-200 bg-slate-50/90 px-6 py-3.5 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
            <span
              className={
                credVerified ? 'text-emerald-700' : 'text-slate-500'
              }
            >
              {credVerified ? '✓' : '○'} Username &amp; Password
            </span>
            <span
              className={
                isCloudAdmin ? 'text-emerald-700' : 'text-slate-500'
              }
            >
              {isCloudAdmin ? '✓' : '○'} Sinkron Cloud Aktif
            </span>
            <span
              className={
                hasValidWorkbookData ? 'text-emerald-700' : 'text-slate-500'
              }
            >
              {hasValidWorkbookData ? '✓' : '○'} File Excel 3 Sheet
            </span>
          </div>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              disabled={uploading}
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-md border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
            >
              Tutup
            </button>
            <button
              type="button"
              disabled={!canSubmitUpload}
              onClick={() => void handleExecuteUpload()}
              className="inline-flex h-10 items-center gap-2 rounded-md bg-[#0F2342] px-5 text-xs font-bold text-white hover:bg-[#173360] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600"
            >
              {uploading ? (
                <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Upload className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {uploading
                  ? 'Mengunggah ke Cloud...'
                  : 'Upload & Sinkron ke Website'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
