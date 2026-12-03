import { Download, Plus, Trash2, Upload, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  Athlete,
  RoundPairing,
  StandingEntry,
  TimeControlCategory,
  Tournament,
  TournamentStatus,
} from '../types/chess';
import {
  formatRatingDelta,
  generateSampleCsvTemplate,
  generateSampleExcelBytes,
  generateSamplePairingsExcelBytes,
  mergeRoundPairings,
  parsePairingsCsv,
  parsePairingsExcelBuffer,
  parseStandingsCsv,
  parseStandingsExcelBuffer,
  parseStandingsJson,
  type ParticipantRename,
  resolvePlayerMasterTitle,
  stripTitleSuffix,
} from '../utils/portalLogic';
import { downloadBinaryFile, downloadTextFile } from '../utils/storage';

interface UploadTournamentModalProps {
  isOpen: boolean;
  editingTournament?: Tournament | null;
  athletes?: Athlete[];
  onClose: () => void;
  onSaveTournament: (
    tournament: Tournament,
    isEdit: boolean,
    renames?: ParticipantRename[]
  ) => void;
}

type StandingExtraMeta = Pick<StandingEntry, 'category' | 'de'>;

interface EditableRow {
  originalName?: string;
  rank: string;
  sNo: string;
  title: string;
  name: string;
  rating: string;
  fed: string;
  club: string;
  points: string;
  res: string;
  buchholz: string;
  sb: string;
  ps: string;
  ratingChange: string;
  meta?: StandingExtraMeta;
}

const DEFAULT_ROW: EditableRow = {
  originalName: '',
  rank: '1',
  sNo: '1',
  title: 'Non-Gelar',
  name: '',
  rating: '0',
  fed: 'INA',
  club: 'Semanggi Chess Club',
  points: '5.0',
  res: '0',
  buchholz: '24.5',
  sb: '0,00',
  ps: '0',
  ratingChange: '0',
};

function parseScoreText(raw: string): number {
  const normalized = raw.trim().replace(/½/g, '.5').replace(',', '.');
  if (!normalized) return 0;
  const parsed = Number.parseFloat(normalized === '.5' ? '0.5' : normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function UploadTournamentModal({
  isOpen,
  editingTournament = null,
  athletes = [],
  onClose,
  onSaveTournament,
}: UploadTournamentModalProps) {
  const [inputMethod, setInputMethod] = useState<'file' | 'table'>('file');
  const [name, setName] = useState('');
  const [status, setStatus] = useState<TournamentStatus>('Selesai');
  const [venue, setVenue] = useState('Kepri Mall Batam');
  const [startDate, setStartDate] = useState('22 Nov 2026');
  const [endDate, setEndDate] = useState('23 Nov 2026');
  const [timeControlCategory, setTimeControlCategory] =
    useState<TimeControlCategory>('Rapid');
  const [timeControlDetail, setTimeControlDetail] = useState('15 menit + 10 detik');
  const [rounds, setRounds] = useState('7');
  const [chiefArbiter, setChiefArbiter] = useState('WN Agus Kurniawan, FA');
  const [description, setDescription] = useState('');

  const [rawText, setRawText] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [parsedStandings, setParsedStandings] = useState<StandingEntry[]>([]);
  const [parseErrors, setParseErrors] = useState<string[]>([]);

  const [rows, setRows] = useState<EditableRow[]>([
    { ...DEFAULT_ROW, rank: '1', sNo: '1' },
    { ...DEFAULT_ROW, rank: '2', sNo: '2', points: '4.5', buchholz: '23.0', ratingChange: '4' },
  ]);
  const [draftPairings, setDraftPairings] = useState<RoundPairing[]>([]);
  const [pairingTargetRound, setPairingTargetRound] = useState<number | 'auto'>(1);
  const [pairingUploadedFile, setPairingUploadedFile] = useState('');
  const [recentUploadedPairings, setRecentUploadedPairings] = useState<RoundPairing[]>([]);
  const [pairingParseErrors, setPairingParseErrors] = useState<string[]>([]);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingTournament) {
      setInputMethod('table');
      setName(editingTournament.name);
      setStatus(editingTournament.status);
      setVenue(editingTournament.venue);
      setStartDate(editingTournament.startDate);
      setEndDate(editingTournament.endDate);
      setTimeControlCategory(editingTournament.timeControlCategory);
      setTimeControlDetail(editingTournament.timeControlDetail);
      setRounds(String(editingTournament.rounds));
      setChiefArbiter(editingTournament.chiefArbiter);
      setDescription(editingTournament.description);
      setRows(
        editingTournament.standings.map((s, idx) => {
          const cleanName = stripTitleSuffix(s.name);
          return {
            originalName: cleanName,
            rank: String(s.rank),
            sNo: s.sNo !== undefined ? String(s.sNo) : String(idx + 1),
            title: s.title,
            name: cleanName,
          rating: s.rating !== undefined ? String(s.rating) : '0',
          fed: s.fed ?? 'INA',
          club: s.club ?? '-',
          points: s.pointsDisplay ?? String(s.points),
          res: String(s.res ?? s.de ?? 0),
          buchholz: s.bhDisplay ?? String(s.buchholz),
          sb: s.sb !== undefined ? String(s.sb) : '0,00',
          ps: s.ps !== undefined ? String(s.ps) : '0',
          ratingChange: String(s.ratingChange),
          meta: {
            category: s.category,
            de: s.de,
          },
          };
        })
      );
      setDraftPairings(editingTournament.pairings ?? []);
      const existingMaxRound =
        editingTournament.pairings.length > 0
          ? Math.max(...editingTournament.pairings.map((p) => p.round))
          : 0;
      setPairingTargetRound(existingMaxRound > 0 ? existingMaxRound : 1);
    } else {
      setInputMethod('file');
      setName('');
      setStatus('Selesai');
      setVenue('Kepri Mall Batam');
      setStartDate('22 Nov 2026');
      setEndDate('23 Nov 2026');
      setTimeControlCategory('Rapid');
      setTimeControlDetail('15 menit + 10 detik');
      setRounds('7');
      setChiefArbiter('WN Agus Kurniawan, FA');
      setDescription('');
      setRows([
        { ...DEFAULT_ROW, rank: '1', sNo: '1' },
        { ...DEFAULT_ROW, rank: '2', sNo: '2', points: '4.5', buchholz: '23.0', ratingChange: '4' },
      ]);
      setDraftPairings([]);
      setPairingTargetRound(1);
    }
    setRawText('');
    setUploadedFileName('');
    setParsedStandings([]);
    setParseErrors([]);
    setPairingUploadedFile('');
    setRecentUploadedPairings([]);
    setPairingParseErrors([]);
    setFormError('');
  }, [isOpen, editingTournament]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const parseRawInput = (text: string, isJsonHint = false) => {
    setRawText(text);
    setUploadedFileName('');
    if (!text.trim()) {
      setParsedStandings([]);
      setParseErrors([]);
      return;
    }
    const trimmed = text.trim();
    const result =
      isJsonHint || trimmed.startsWith('{') || trimmed.startsWith('[')
        ? parseStandingsJson(trimmed)
        : parseStandingsCsv(trimmed);
    setParsedStandings(result.standings);
    setParseErrors(result.errors);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const lowerName = file.name.toLowerCase();

    try {
      if (lowerName.endsWith('.xls') || lowerName.endsWith('.xlsx')) {
        const buffer = await file.arrayBuffer();
        const result = parseStandingsExcelBuffer(buffer);
        setUploadedFileName(file.name);
        setRawText('');
        setParsedStandings(result.standings);
        setParseErrors(result.errors);
        return;
      }

      const text = await file.text();
      const isJson = lowerName.endsWith('.json');
      parseRawInput(text, isJson);
      setUploadedFileName(file.name);
    } finally {
      e.target.value = '';
    }
  };

  const handleDownloadTemplate = () => {
    downloadTextFile(
      'template-hasil-swiss-manager-percasi-batam.csv',
      generateSampleCsvTemplate(),
      'text/csv;charset=utf-8'
    );
  };

  const handleDownloadExcelTemplate = () => {
    downloadBinaryFile(
      'template-hasil-swiss-manager-percasi-batam.xlsx',
      generateSampleExcelBytes(),
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
  };

  const handleUseSampleInPreview = () => {
    parseRawInput(generateSampleCsvTemplate(), false);
  };

  const handleDownloadPairingExcelTemplate = () => {
    const rnd = typeof pairingTargetRound === 'number' ? pairingTargetRound : 1;
    downloadBinaryFile(
      `template-pairing-babak-${rnd}-percasi-batam.xlsx`,
      generateSamplePairingsExcelBytes(rnd),
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
  };

  const handlePairingFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const lowerName = file.name.toLowerCase();
    const targetRnd =
      pairingTargetRound === 'auto' ? undefined : pairingTargetRound;

    try {
      const result =
        lowerName.endsWith('.xls') || lowerName.endsWith('.xlsx')
          ? parsePairingsExcelBuffer(await file.arrayBuffer(), targetRnd)
          : parsePairingsCsv(await file.text(), targetRnd);

      setPairingUploadedFile(file.name);
      if (result.errors.length > 0 && result.pairings.length === 0) {
        setPairingParseErrors(result.errors);
        setRecentUploadedPairings([]);
        return;
      }
      setPairingParseErrors(result.errors);
      setRecentUploadedPairings(result.pairings);
      if (result.pairings.length > 0) {
        setDraftPairings((prev) =>
          mergeRoundPairings(
            prev,
            result.pairings,
            targetRnd !== undefined ? [targetRnd] : result.detectedRounds
          )
        );
      }
    } finally {
      e.target.value = '';
    }
  };

  const handleRemoveRoundPairings = (roundNumber: number) => {
    setDraftPairings((prev) => prev.filter((p) => p.round !== roundNumber));
    setRecentUploadedPairings((prev) =>
      prev.filter((p) => p.round !== roundNumber)
    );
  };

  const updateRow = (idx: number, field: keyof EditableRow, value: string) => {
    setRows((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: value } : row))
    );
  };

  const addRow = () => {
    setRows((prev) => [
      ...prev,
      {
        ...DEFAULT_ROW,
        rank: String(prev.length + 1),
        sNo: String(prev.length + 1),
        title: 'Non-Gelar',
        points: '3.0',
        res: '0',
        buchholz: '20.0',
        sb: '0,00',
        ps: '0',
        ratingChange: '0',
      },
    ]);
  };

  const removeRow = (idx: number) => {
    setRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!name.trim()) {
      setFormError('Nama turnamen wajib diisi.');
      return;
    }
    if (!venue.trim() || !chiefArbiter.trim()) {
      setFormError('Lokasi venue dan nama Wasit Utama wajib diisi.');
      return;
    }

    let finalStandings: StandingEntry[] = [];
    const collectedRenames: ParticipantRename[] = [];

    if (inputMethod === 'file') {
      if (parseErrors.length > 0) {
        setFormError('Perbaiki kesalahan format Excel/CSV/JSON sebelum menyimpan.');
        return;
      }
      if (parsedStandings.length > 0) {
        finalStandings = parsedStandings;
      } else if (editingTournament && !rawText.trim() && !uploadedFileName) {
        finalStandings = editingTournament.standings;
      } else if (draftPairings.length > 0) {
        finalStandings = [];
      } else {
        setFormError(
          'Unggah berkas Excel (.xls/.xlsx), CSV/JSON klasemen atau pairing babak terlebih dahulu.'
        );
        return;
      }
    } else {
      const validRows = rows.filter((r) => r.name.trim());
      if (
        validRows.length === 0 &&
        draftPairings.length === 0 &&
        !(editingTournament?.initialRankings && editingTournament.initialRankings.length > 0) &&
        (!editingTournament || status === 'Selesai')
      ) {
        setFormError(
          'Masukkan minimal satu pemain pada tabel klasemen interaktif.'
        );
        return;
      }
      finalStandings = validRows.map((r, idx) => {
        const rawPoints = r.points.trim();
        const rawBh = r.buchholz.trim();
        const pts = parseScoreText(rawPoints);
        const bh = parseScoreText(rawBh);
        const parsedSNo = Number.parseInt(r.sNo.trim(), 10);
        const rawRtg = r.rating.trim();
        const parsedRtg = Number.parseInt(rawRtg, 10);
        const ratingValue: number | string =
          rawRtg === ''
            ? 0
            : /^\d+$/.test(rawRtg) && Number.isFinite(parsedRtg)
              ? parsedRtg
              : rawRtg;
        const parsedRes = Number.parseInt(r.res.trim(), 10);
        const resolvedTitle =
          resolvePlayerMasterTitle(r.name, athletes, r.title) ??
          (r.title.trim() || 'Non-Gelar');
        const cleanPlayerName = stripTitleSuffix(r.name.trim()) || r.name.trim();
        if (
          r.originalName &&
          r.originalName.toUpperCase() !== 'BYE' &&
          cleanPlayerName.toUpperCase() !== 'BYE' &&
          r.originalName !== cleanPlayerName
        ) {
          collectedRenames.push({
            fromName: r.originalName,
            toName: cleanPlayerName,
          });
        }

        const entry: StandingEntry = {
          ...(r.meta ?? {}),
          rank: Number.parseInt(r.rank.trim(), 10) || idx + 1,
          sNo: Number.isFinite(parsedSNo) && parsedSNo > 0 ? parsedSNo : idx + 1,
          title: resolvedTitle,
          name: cleanPlayerName,
          rating: ratingValue,
          fed: r.fed.trim().toUpperCase() || 'INA',
          club: r.club.trim() || '-',
          points: pts,
          pointsDisplay: rawPoints || (Number.isInteger(pts) ? String(pts) : pts.toFixed(1)),
          res: Number.isFinite(parsedRes) ? parsedRes : 0,
          buchholz: bh,
          bhDisplay: rawBh || (Number.isInteger(bh) ? String(bh) : bh.toFixed(1)),
          ratingChange: Number.parseInt(r.ratingChange.replace('+', '').trim(), 10) || 0,
        };
        if (r.sb.trim()) entry.sb = r.sb.trim();
        if (r.ps.trim()) entry.ps = r.ps.trim();
        return entry;
      });
      finalStandings.sort((a, b) => a.rank - b.rank);
    }

    if (pairingParseErrors.length > 0 && recentUploadedPairings.length === 0) {
      setFormError('Perbaiki kesalahan pada berkas Excel pairing babak sebelum menyimpan.');
      return;
    }

    const isEdit = Boolean(editingTournament);
    const maxDraftRound =
      draftPairings.length > 0
        ? Math.max(...draftPairings.map((p) => p.round))
        : 0;
    const configuredRounds = Number.parseInt(rounds, 10) || 7;
    const savedTournament: Tournament = {
      id: editingTournament?.id ?? `trn-${Date.now()}`,
      name: name.trim(),
      status,
      startDate: startDate.trim() || '22 Nov 2026',
      endDate: endDate.trim() || startDate.trim() || '23 Nov 2026',
      venue: venue.trim(),
      timeControlCategory,
      timeControlDetail: timeControlDetail.trim() || timeControlCategory,
      rounds: Math.max(configuredRounds, maxDraftRound),
      chiefArbiter: chiefArbiter.trim(),
      organizer: editingTournament?.organizer ?? 'Pengkot PERCASI Kota Batam',
      participantsCount:
        finalStandings.length > 0
          ? finalStandings.length
          : editingTournament?.participantsCount ?? 0,
      description: isEdit
        ? description.trim()
        : description.trim() ||
          `Turnamen resmi ${timeControlCategory} di ${venue.trim()} di bawah pengawasan Wasit Utama ${chiefArbiter.trim()}.`,
      initialRankings: editingTournament?.initialRankings,
      standings: finalStandings,
      pairings: draftPairings,
    };

    onSaveTournament(savedTournament, isEdit, collectedRenames);
    setName('');
    setDescription('');
    setRawText('');
    setUploadedFileName('');
    setParsedStandings([]);
    setParseErrors([]);
    setPairingUploadedFile('');
    setRecentUploadedPairings([]);
    setPairingParseErrors([]);
    setFormError('');
    onClose();
  };

  const draftRoundNumbers = Array.from(
    new Set(draftPairings.map((p) => p.round))
  ).sort((a, b) => a - b);
  const roundSelectLimit = Math.max(
    Number.parseInt(rounds, 10) || 7,
    draftRoundNumbers[draftRoundNumbers.length - 1] ?? 0,
    12
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upload-tournament-title"
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[90vh] w-full max-w-6xl overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <h2
            id="upload-tournament-title"
            className="text-lg font-extrabold text-[#0F2342]"
          >
            {editingTournament
              ? `Edit Turnamen: ${editingTournament.name}`
              : 'Buat Turnamen & Upload Hasil Pertandingan'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal upload hasil turnamen"
            className="inline-flex h-10 w-10 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6 p-6">
          {formError && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-[#B91C1C]"
            >
              {formError}
            </div>
          )}

          {/* Tournament Metadata */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="trn-name"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Nama Turnamen *
              </label>
              <input
                id="trn-name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Contoh: Batam Open Rapid Championship 2026"
                className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#0F2342] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="trn-status"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Status
              </label>
              <select
                id="trn-status"
                value={status}
                onChange={(e) => setStatus(e.target.value as TournamentStatus)}
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2342] focus:outline-none"
              >
                <option value="Selesai">Selesai</option>
                <option value="Sedang Berlangsung">Sedang Berlangsung</option>
                <option value="Akan Datang">Akan Datang</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="trn-venue"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Lokasi / Venue *
              </label>
              <input
                id="trn-venue"
                type="text"
                required
                value={venue}
                onChange={(e) => setVenue(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#0F2342] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="trn-dates"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Tanggal Mulai / Selesai
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  id="trn-dates"
                  type="text"
                  aria-label="Tanggal mulai"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 px-2.5 text-xs focus:border-[#0F2342] focus:outline-none"
                />
                <input
                  type="text"
                  aria-label="Tanggal selesai"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="h-10 w-full rounded-md border border-slate-300 px-2.5 text-xs focus:border-[#0F2342] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="trn-arbiter"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Wasit Utama *
              </label>
              <input
                id="trn-arbiter"
                type="text"
                required
                value={chiefArbiter}
                onChange={(e) => setChiefArbiter(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#0F2342] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="trn-tc-cat"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Kategori Kontrol Waktu
              </label>
              <select
                id="trn-tc-cat"
                value={timeControlCategory}
                onChange={(e) =>
                  setTimeControlCategory(e.target.value as TimeControlCategory)
                }
                className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm focus:border-[#0F2342] focus:outline-none"
              >
                <option value="Catur Cepat">Catur Cepat</option>
                <option value="Standard">Standard</option>
                <option value="Rapid">Rapid</option>
                <option value="Blitz">Blitz</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="trn-tc-detail"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Detail Kontrol Waktu
              </label>
              <input
                id="trn-tc-detail"
                type="text"
                value={timeControlDetail}
                onChange={(e) => setTimeControlDetail(e.target.value)}
                className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#0F2342] focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="trn-rounds"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Jumlah Babak
              </label>
              <input
                id="trn-rounds"
                type="number"
                min={3}
                max={15}
                value={rounds}
                onChange={(e) => setRounds(e.target.value)}
                className="font-mono-tabular h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#0F2342] focus:outline-none"
              />
            </div>
          </div>

          {/* Method Switch */}
          <div className="border-t border-slate-200 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div
                role="tablist"
                aria-label="Metode input hasil turnamen"
                className="inline-flex rounded-md bg-slate-100 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={inputMethod === 'file'}
                  onClick={() => setInputMethod('file')}
                  className={`h-9 rounded px-4 text-xs font-bold transition-colors ${
                    inputMethod === 'file'
                      ? 'bg-[#0F2342] text-white'
                      : 'text-slate-700 hover:text-[#0F2342]'
                  }`}
                >
                  Upload Excel / CSV / JSON
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={inputMethod === 'table'}
                  onClick={() => setInputMethod('table')}
                  className={`h-9 rounded px-4 text-xs font-bold transition-colors ${
                    inputMethod === 'table'
                      ? 'bg-[#0F2342] text-white'
                      : 'text-slate-700 hover:text-[#0F2342]'
                  }`}
                >
                  Input Tabel Interaktif
                </button>
              </div>

              {inputMethod === 'file' && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadExcelTemplate}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Unduh Template Excel</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Unduh Template CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleUseSampleInPreview}
                    className="inline-flex h-9 items-center rounded-md border border-[#0F2342] px-3 text-xs font-semibold text-[#0F2342] hover:bg-slate-50"
                  >
                    Muat Contoh CSV
                  </button>
                </div>
              )}
            </div>

            {inputMethod === 'file' ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 p-4">
                  <label
                    htmlFor="standings-file-input"
                    className="flex cursor-pointer flex-col items-center justify-center gap-2 py-2 text-center"
                  >
                    <Upload className="h-6 w-6 text-[#0F2342]" aria-hidden="true" />
                    <span className="text-xs font-bold text-[#0F2342]">
                      Pilih berkas Excel (.xls / .xlsx), CSV, atau JSON hasil ekspor Swiss-Manager
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Mendukung Microsoft Excel (.xls, .xlsx), CSV pemisah koma (,) / titik koma (;), serta JSON
                    </span>
                    {uploadedFileName && (
                      <span className="mt-1 rounded bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                        Berkas dimuat: {uploadedFileName}
                      </span>
                    )}
                  </label>
                  <input
                    id="standings-file-input"
                    type="file"
                    accept=".xls,.xlsx,.csv,.json,.txt"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </div>

                <div>
                  <label
                    htmlFor="standings-raw-textarea"
                    className="mb-1.5 block text-xs font-semibold text-slate-700"
                  >
                    Atau Tempel Langsung Data CSV / JSON
                  </label>
                  <textarea
                    id="standings-raw-textarea"
                    rows={5}
                    value={rawText}
                    onChange={(e) => parseRawInput(e.target.value, false)}
                    placeholder="Rank,S. No.,Name,Rating,FED,Club,Pts.,Res,BH,SB,PS,Rating +/-&#10;1,1,Godfrid Harry Mollyson Siregar,2243,INA,Semanggi Chess Club,6.5,0,31.5,&quot;31,5&quot;,27,14"
                    className="font-mono-tabular w-full rounded-md border border-slate-300 p-3 text-xs focus:border-[#0F2342] focus:outline-none"
                  />
                </div>

                {parseErrors.length > 0 && (
                  <div className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-[#B91C1C]">
                    <p className="font-bold">Ditemukan kesalahan parsing:</p>
                    <ul className="mt-1 list-disc pl-4">
                      {parseErrors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {parsedStandings.length > 0 && (
                  <div className="overflow-hidden rounded-md border border-slate-200">
                    <div className="border-b border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-[#0F2342]">
                      Pratinjau Klasemen Tervalidasi ({parsedStandings.length} Pemain)
                    </div>
                    <div className="max-h-56 overflow-x-auto overflow-y-auto">
                      <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-white text-slate-600 font-bold">
                            <th className="px-2.5 py-2 text-center whitespace-nowrap">Rank</th>
                            <th className="px-2.5 py-2 text-center whitespace-nowrap">S. No.</th>
                            <th className="min-w-[220px] px-3 py-2 text-center whitespace-nowrap">Name</th>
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
                          {parsedStandings.map((row, idx) => (
                            <tr key={idx} className="hover:bg-slate-50">
                              <td className="font-mono-tabular px-2.5 py-1.5 text-center font-bold text-[#0F2342]">
                                {row.rank}
                              </td>
                              <td className="font-mono-tabular px-2.5 py-1.5 text-center text-slate-600">
                                {row.sNo ?? '-'}
                              </td>
                              <td className="min-w-[220px] px-3 py-1.5 font-semibold text-slate-900 whitespace-nowrap">
                                {row.name}
                              </td>
                              <td className="font-mono-tabular px-2.5 py-1.5 text-center text-slate-700">
                                {row.rating ?? '-'}
                              </td>
                              <td className="font-mono-tabular px-2.5 py-1.5 text-center text-slate-600">
                                {row.fed ?? 'INA'}
                              </td>
                              <td className="px-2.5 py-1.5 text-slate-600 whitespace-nowrap">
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
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="max-h-80 overflow-x-auto overflow-y-auto rounded-md border border-slate-200">
                  <table className="w-full min-w-[1040px] border-collapse text-left text-xs">
                    <thead className="sticky top-0 z-10">
                      <tr className="border-b border-slate-200 bg-slate-50 font-bold text-slate-600">
                        <th className="w-16 px-2 py-2.5 text-center whitespace-nowrap">Rank</th>
                        <th className="w-16 px-2 py-2.5 text-center whitespace-nowrap">S. No.</th>
                        <th className="min-w-[230px] px-2 py-2.5 text-center whitespace-nowrap">Name</th>
                        <th className="w-20 px-2 py-2.5 text-center whitespace-nowrap">Rating</th>
                        <th className="w-16 px-2 py-2.5 text-center whitespace-nowrap">FED</th>
                        <th className="min-w-[140px] px-2 py-2.5 text-left whitespace-nowrap">Club/Subdistrict</th>
                        <th className="w-16 px-2 py-2.5 text-center whitespace-nowrap">Pts.</th>
                        <th className="w-14 px-2 py-2.5 text-center whitespace-nowrap">Res</th>
                        <th className="w-20 px-2 py-2.5 text-center whitespace-nowrap">BH</th>
                        <th className="w-20 px-2 py-2.5 text-center whitespace-nowrap">SB</th>
                        <th className="w-16 px-2 py-2.5 text-center whitespace-nowrap">PS</th>
                        <th className="w-24 px-2 py-2.5 text-center whitespace-nowrap">Rating +/-</th>
                        <th className="w-12 px-2 py-2.5 text-center whitespace-nowrap">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rows.map((row, idx) => (
                        <tr key={idx}>
                          <td className="p-1.5">
                            <input
                              type="number"
                              aria-label={`Rank baris ${idx + 1}`}
                              value={row.rank}
                              onChange={(e) => updateRow(idx, 'rank', e.target.value)}
                              className="font-mono-tabular h-8 w-full rounded border border-slate-300 px-2 text-center text-xs"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="number"
                              aria-label={`S. No. baris ${idx + 1}`}
                              value={row.sNo}
                              onChange={(e) => updateRow(idx, 'sNo', e.target.value)}
                              className="font-mono-tabular h-8 w-full rounded border border-slate-300 px-2 text-center text-xs"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              aria-label={`Name baris ${idx + 1}`}
                              value={row.name}
                              onChange={(e) => updateRow(idx, 'name', e.target.value)}
                              placeholder="Nama peserta..."
                              className="h-8 w-full min-w-[220px] rounded border border-slate-300 px-2 text-xs"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              aria-label={`Rating baris ${idx + 1}`}
                              value={row.rating}
                              onChange={(e) => updateRow(idx, 'rating', e.target.value)}
                              placeholder="0"
                              className="font-mono-tabular h-8 w-full rounded border border-slate-300 px-2 text-center text-xs"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              aria-label={`FED baris ${idx + 1}`}
                              value={row.fed}
                              onChange={(e) => updateRow(idx, 'fed', e.target.value)}
                              placeholder="INA"
                              className="font-mono-tabular h-8 w-full rounded border border-slate-300 px-2 text-center text-xs uppercase"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              aria-label={`Club baris ${idx + 1}`}
                              value={row.club}
                              onChange={(e) => updateRow(idx, 'club', e.target.value)}
                              placeholder="Klub / Kota"
                              className="h-8 w-full min-w-[130px] rounded border border-slate-300 px-2 text-xs"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              aria-label={`Pts. baris ${idx + 1}`}
                              value={row.points}
                              onChange={(e) => updateRow(idx, 'points', e.target.value)}
                              placeholder="5.0"
                              className="font-mono-tabular h-8 w-full rounded border border-slate-300 px-2 text-center text-xs"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="number"
                              aria-label={`Res baris ${idx + 1}`}
                              value={row.res}
                              onChange={(e) => updateRow(idx, 'res', e.target.value)}
                              className="font-mono-tabular h-8 w-full rounded border border-slate-300 px-2 text-center text-xs"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              aria-label={`BH baris ${idx + 1}`}
                              value={row.buchholz}
                              onChange={(e) => updateRow(idx, 'buchholz', e.target.value)}
                              placeholder="24.5"
                              className="font-mono-tabular h-8 w-full rounded border border-slate-300 px-2 text-center text-xs"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              aria-label={`SB baris ${idx + 1}`}
                              value={row.sb}
                              onChange={(e) => updateRow(idx, 'sb', e.target.value)}
                              placeholder="19,00"
                              className="font-mono-tabular h-8 w-full rounded border border-slate-300 px-2 text-center text-xs"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              aria-label={`PS baris ${idx + 1}`}
                              value={row.ps}
                              onChange={(e) => updateRow(idx, 'ps', e.target.value)}
                              placeholder="20"
                              className="font-mono-tabular h-8 w-full rounded border border-slate-300 px-2 text-center text-xs"
                            />
                          </td>
                          <td className="p-1.5">
                            <input
                              type="text"
                              aria-label={`Rating +/- baris ${idx + 1}`}
                              value={row.ratingChange}
                              onChange={(e) =>
                                updateRow(idx, 'ratingChange', e.target.value)
                              }
                              placeholder="0"
                              className="font-mono-tabular h-8 w-full rounded border border-slate-300 px-2 text-center text-xs"
                            />
                          </td>
                          <td className="p-1.5 text-center">
                            <button
                              type="button"
                              onClick={() => removeRow(idx)}
                              aria-label={`Hapus baris ${idx + 1}`}
                              disabled={rows.length <= 1}
                              className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-[#B91C1C] disabled:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <button
                  type="button"
                  onClick={addRow}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tambah Baris Pemain</span>
                </button>
              </div>
            )}
          </div>

          {/* Per-Round Pairing Excel Upload */}
          <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-[#0F2342]">
                  Upload Pairing &amp; Hasil per Babak (Excel .xls / .xlsx)
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  Pilih babak tujuan lalu unggah berkas Excel hasil ekspor Swiss-Manager atau template pairing untuk memperbarui meja pertandingan babak tersebut.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadPairingExcelTemplate}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Unduh Template Excel Pairing</span>
              </button>
            </div>

            {draftRoundNumbers.length > 0 && (
              <div>
                <p className="mb-2 text-[11px] font-bold tracking-wide text-slate-600 uppercase">
                  Babak Tersimpan Saat Ini ({draftPairings.length} Meja Total)
                </p>
                <div className="flex flex-wrap gap-2">
                  {draftRoundNumbers.map((rnd) => {
                    const count = draftPairings.filter((p) => p.round === rnd).length;
                    return (
                      <div
                        key={rnd}
                        className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-[#0F2342]"
                      >
                        <span className="font-mono-tabular">
                          Babak {rnd} ({count} meja)
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveRoundPairings(rnd)}
                          aria-label={`Hapus pairing Babak ${rnd}`}
                          className="inline-flex h-5 w-5 items-center justify-center rounded text-slate-400 hover:bg-red-50 hover:text-[#B91C1C]"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="pairing-target-round"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Target Babak Upload
                </label>
                <select
                  id="pairing-target-round"
                  value={pairingTargetRound === 'auto' ? 'auto' : String(pairingTargetRound)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPairingTargetRound(val === 'auto' ? 'auto' : Number(val));
                  }}
                  className="h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F2342] focus:border-[#0F2342] focus:outline-none"
                >
                  {Array.from({ length: roundSelectLimit }, (_, i) => i + 1).map((rnd) => (
                    <option key={rnd} value={rnd}>
                      Babak {rnd}
                    </option>
                  ))}
                  <option value="auto">
                    Deteksi Otomatis dari Kolom / Sheet Babak
                  </option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <span className="mb-1 block text-xs font-semibold text-slate-700">
                  Berkas Excel Pairing (.xls / .xlsx / .csv)
                </span>
                <label
                  htmlFor="pairing-file-input"
                  className="flex h-10 cursor-pointer items-center justify-between gap-2 rounded-md border border-dashed border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F2342] hover:border-[#0F2342]"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Upload className="h-4 w-4 shrink-0 text-[#0F2342]" aria-hidden="true" />
                    <span className="truncate">
                      {pairingUploadedFile
                        ? `Dimuat: ${pairingUploadedFile}`
                        : pairingTargetRound === 'auto'
                          ? 'Pilih Excel pairing (multi-babak)...'
                          : `Pilih Excel pairing untuk Babak ${pairingTargetRound}...`}
                    </span>
                  </span>
                  <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700 shrink-0">
                    Browse
                  </span>
                </label>
                <input
                  id="pairing-file-input"
                  type="file"
                  accept=".xls,.xlsx,.csv"
                  onChange={handlePairingFileUpload}
                  className="sr-only"
                />
              </div>
            </div>

            {pairingParseErrors.length > 0 && (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 p-3 text-xs text-[#B91C1C]"
              >
                <p className="font-bold">Catatan / Kesalahan Parsing Pairing:</p>
                <ul className="mt-1 list-disc pl-4">
                  {pairingParseErrors.map((err, idx) => (
                    <li key={idx}>{err}</li>
                  ))}
                </ul>
              </div>
            )}

            {recentUploadedPairings.length > 0 && (
              <div className="overflow-hidden rounded-md border border-slate-200 bg-white">
                <div className="border-b border-slate-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-900">
                  Berhasil Memuat {recentUploadedPairings.length} Meja Pairing (Babak{' '}
                  {Array.from(new Set(recentUploadedPairings.map((p) => p.round))).join(', ')})
                </div>
                <div className="max-h-44 overflow-y-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-500">
                        <th className="px-2.5 py-1.5">Babak</th>
                        <th className="px-2.5 py-1.5">Meja</th>
                        <th className="px-2.5 py-1.5">Putih</th>
                        <th className="px-2.5 py-1.5 text-center">Hasil</th>
                        <th className="px-2.5 py-1.5">Hitam</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recentUploadedPairings.map((m, idx) => (
                        <tr key={`${m.round}-${m.board}-${idx}`}>
                          <td className="font-mono-tabular px-2.5 py-1.5 font-bold text-[#0F2342]">
                            B{m.round}
                          </td>
                          <td className="font-mono-tabular px-2.5 py-1.5 text-slate-600">
                            {m.board}
                          </td>
                          <td className="px-2.5 py-1.5 font-semibold text-slate-900">
                            {m.whiteName}
                          </td>
                          <td className="font-mono-tabular px-2.5 py-1.5 text-center font-bold text-[#0F2342]">
                            {m.result === '*' ? 'Berlangsung' : m.result}
                          </td>
                          <td className="px-2.5 py-1.5 font-semibold text-slate-900">
                            {m.blackName}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="trn-desc"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Catatan / Deskripsi Singkat Turnamen (Opsional)
            </label>
            <textarea
              id="trn-desc"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ringkasan penyelenggaraan, sponsor lokal, atau kategori yang dipertandingkan..."
              className="w-full rounded-md border border-slate-300 p-3 text-sm focus:border-[#0F2342] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center rounded-md border border-slate-300 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Batal
            </button>
            <button
              type="submit"
              className="inline-flex h-10 items-center rounded-md bg-[#0F2342] px-5 text-xs font-bold text-white hover:bg-[#173360]"
            >
              {editingTournament ? 'Simpan Perubahan' : 'Publikasikan Hasil Turnamen'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
