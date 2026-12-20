import { Download, RotateCcw, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { PortalData } from '../types/chess';
import { MAX_BACKUP_JSON_BYTES, validatePortalBackup } from '../utils/portalLogic';
import { downloadTextFile } from '../utils/storage';

export interface RestoreResult {
  ok: boolean;
  error?: string;
}

interface BackupModalProps {
  isOpen: boolean;
  portalData: PortalData;
  onClose: () => void;
  onRestoreData: (data: PortalData) => Promise<RestoreResult> | RestoreResult;
  onResetToSeed: () => void;
}

export function BackupModal({
  isOpen,
  portalData,
  onClose,
  onRestoreData,
  onResetToSeed,
}: BackupModalProps) {
  const [statusTitle, setStatusTitle] = useState('');
  const [statusDetail, setStatusDetail] = useState('');
  const [errorTitle, setErrorTitle] = useState('');
  const [errorDetail, setErrorDetail] = useState('');
  const [isRestoring, setIsRestoring] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setStatusTitle('');
    setStatusDetail('');
    setErrorTitle('');
    setErrorDetail('');
    setIsRestoring(false);
    setConfirmReset(false);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleExportJson = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `percasi-batam-backup-${stamp}.json`,
      JSON.stringify(portalData, null, 2),
      'application/json;charset=utf-8'
    );
    setErrorTitle('');
    setErrorDetail('');
    setStatusTitle('Berkas backup JSON berhasil diunduh.');
    setStatusDetail('');
  };

  const handleExportPortalDataJson = () => {
    downloadTextFile(
      'portal-data.json',
      JSON.stringify(portalData, null, 2),
      'application/json;charset=utf-8'
    );
    setErrorTitle('');
    setErrorDetail('');
    setStatusTitle('Berkas portal-data.json berhasil diunduh.');
    setStatusDetail(
      'Simpan di folder public/data/ sebelum push ke GitHub jika mengedit dari mode statis.'
    );
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    if (!file) return;

    setErrorTitle('');
    setErrorDetail('');
    setStatusTitle('');
    setStatusDetail('');
    setIsRestoring(true);

    try {
      const lowerName = file.name.toLowerCase();
      if (!lowerName.endsWith('.json') && file.type !== 'application/json') {
        setErrorTitle('Pemulihan database gagal');
        setErrorDetail('Berkas harus berformat .json yang valid.');
        return;
      }

      if (file.size === 0) {
        setErrorTitle('Pemulihan database gagal');
        setErrorDetail('Berkas JSON kosong.');
        return;
      }

      if (file.size > MAX_BACKUP_JSON_BYTES) {
        setErrorTitle('Pemulihan database gagal');
        setErrorDetail('Ukuran berkas backup melebihi batas aman 15 MB.');
        return;
      }

      const text = await file.text();
      const validation = validatePortalBackup(text);
      if (!validation.valid || !validation.data) {
        setErrorTitle('Pemulihan database gagal');
        setErrorDetail(validation.error ?? 'Berkas backup JSON tidak valid.');
        return;
      }

      const result = await onRestoreData(validation.data);
      if (!result.ok) {
        setErrorTitle('Pemulihan database gagal');
        setErrorDetail(
          result.error ?? 'Terjadi kendala saat menyimpan data hasil pemulihan.'
        );
        return;
      }

      setStatusTitle('Pemulihan database berhasil');
      setStatusDetail(
        `${validation.data.athletes.length} atlet, ${validation.data.tournaments.length} turnamen, dan ${validation.data.news.length} berita telah dipulihkan.`
      );
    } catch (err) {
      setErrorTitle('Pemulihan database gagal');
      setErrorDetail(
        err instanceof Error && err.message
          ? err.message
          : 'Berkas JSON tidak dapat dibaca atau terjadi kesalahan sistem.'
      );
    } finally {
      setIsRestoring(false);
      inputEl.value = '';
    }
  };

  const handleReset = () => {
    onResetToSeed();
    setConfirmReset(false);
    setErrorTitle('');
    setErrorDetail('');
    setStatusTitle('Data portal berhasil dikembalikan ke data awal resmi.');
    setStatusDetail('');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="backup-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <h2
            id="backup-modal-title"
            className="text-lg font-extrabold text-[#0F2342]"
          >
            Backup &amp; Restore Data Portal
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal backup dan restore"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-5 p-6">
          <div className="rounded-md border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700">
            <p className="font-bold text-[#0F2342]">Ringkasan Data Tersimpan</p>
            <p className="font-mono-tabular mt-1">
              {portalData.athletes.length} Atlet · {portalData.tournaments.length}{' '}
              Turnamen · {portalData.news.length} Berita
            </p>
          </div>

          {statusTitle && (
            <div
              role="status"
              data-testid="restore-status-message"
              className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs"
            >
              <p className="text-sm font-bold text-emerald-700">{statusTitle}</p>
              {statusDetail && (
                <p className="mt-0.5 font-medium text-emerald-800">{statusDetail}</p>
              )}
            </div>
          )}

          {errorTitle && (
            <div
              role="alert"
              data-testid="restore-error-message"
              className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs"
            >
              <p className="text-sm font-bold text-red-700">{errorTitle}</p>
              {errorDetail && (
                <p className="mt-0.5 font-medium text-red-700">{errorDetail}</p>
              )}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              onClick={handleExportJson}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-md bg-[#0F2342] px-4 text-xs font-bold text-white hover:bg-[#173360]"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Export / Unduh Backup JSON</span>
            </button>

            <button
              type="button"
              onClick={handleExportPortalDataJson}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-md border border-slate-300 bg-slate-50 px-4 text-xs font-bold text-slate-800 hover:bg-slate-100"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Unduh portal-data.json (Publikasi GitHub Pages)</span>
            </button>

            <label
              htmlFor="restore-json-input"
              className={`flex h-11 w-full items-center justify-center gap-2 rounded-md border border-[#0F2342] bg-white px-4 text-xs font-bold text-[#0F2342] ${
                isRestoring
                  ? 'cursor-not-allowed opacity-60'
                  : 'cursor-pointer hover:bg-slate-50'
              }`}
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>
                {isRestoring
                  ? 'Memulihkan database...'
                  : 'Import / Restore dari Berkas JSON'}
              </span>
            </label>
            <input
              id="restore-json-input"
              type="file"
              accept=".json,application/json"
              disabled={isRestoring}
              onChange={handleImportJson}
              className="sr-only"
            />
          </div>

          <div className="border-t border-slate-200 pt-4">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex h-10 items-center gap-1.5 text-xs font-semibold text-[#B91C1C] hover:underline"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Kembalikan ke Data Bawaan Awal</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50 p-3">
                <span className="text-xs font-semibold text-[#B91C1C]">
                  Hapus perubahan lokal dan pulihkan data awal?
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="rounded bg-[#B91C1C] px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Ya, Pulihkan
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
