import {
  ArrowUpDown,
  Calendar,
  Check,
  Download,
  MapPin,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type {
  Athlete,
  InitialRankEntry,
  RoundPairing,
  StandingEntry,
  Tournament,
} from '../types/chess';
import {
  buildInitialRankings,
  filterPairingsByRound,
  formatRatingDelta,
  generateSampleInitialRankingsExcelBytes,
  generateSamplePairingsExcelBytes,
  getPairingResultMeta,
  getPlayerDisplayParts,
  isByeParticipantName,
  mergeRoundPairings,
  parseInitialRankingsCsv,
  parseInitialRankingsExcelBuffer,
  parsePairingsCsv,
  parsePairingsExcelBuffer,
  type ParticipantRename,
  resolvePlayerMasterTitle,
  sortInitialRankings,
  stripTitleSuffix,
} from '../utils/portalLogic';
import {
  buildTournamentExportFilename,
  generateTournamentDocHtml,
  generateTournamentExcelBytes,
  generateTournamentPdfBytes,
  type TournamentExportFormat,
  type TournamentExportScope,
} from '../utils/tournamentExport';
import { downloadBinaryFile, downloadTextFile } from '../utils/storage';
import { TitleBadge, TournamentStatusText } from './TitleBadge';

interface TournamentDetailModalProps {
  tournament: Tournament | null;
  athletes?: Athlete[];
  isAdminMode?: boolean;
  onClose: () => void;
  onSelectAthlete: (athleteName: string, tournamentId: string) => void;
  onEditTournament?: (tournament: Tournament) => void;
  onUpdateTournament?: (
    tournament: Tournament,
    renames?: ParticipantRename[]
  ) => void;
}

interface EditableInitialRankRow {
  rowKey: string;
  originalName: string;
  sNo: string;
  name: string;
  gender: string;
  rating: string;
  nationalRating: string;
  internationalRating: string;
  fed: string;
  clubCity: string;
  title?: string;
  category?: string;
}

interface EditableStandingRow {
  rowKey: string;
  index: number;
  originalName: string;
  rank: string;
  sNo: string;
  name: string;
  club: string;
  points: string;
  ratingChange: string;
  source: StandingEntry;
}

interface EditableRoundPairingRow {
  rowKey: string;
  board: number;
  originalWhiteName: string;
  whiteName: string;
  originalBlackName: string;
  blackName: string;
  result: string;
  source: RoundPairing;
}

function toEditableInitialRankRow(
  entry: InitialRankEntry,
  idx: number,
  athletes: Athlete[] = []
): EditableInitialRankRow {
  const resolvedTitle = resolvePlayerMasterTitle(entry.name, athletes, entry.title);
  const cleanName = stripTitleSuffix(entry.name ?? '');
  return {
    rowKey: `ir-${idx}-${entry.sNo}-${entry.name}`,
    originalName: cleanName,
    sNo: String(entry.sNo ?? idx + 1),
    name: cleanName,
    gender: entry.gender ?? 'Putra',
    rating:
      entry.rating !== undefined && entry.rating !== '-'
        ? String(entry.rating)
        : '',
    nationalRating:
      entry.nationalRating !== undefined && entry.nationalRating !== '-'
        ? String(entry.nationalRating)
        : '',
    internationalRating:
      entry.internationalRating !== undefined && entry.internationalRating !== '-'
        ? String(entry.internationalRating)
        : '',
    fed: entry.fed ?? 'INA',
    clubCity: entry.clubCity ?? entry.club ?? '',
    title: resolvedTitle ?? entry.title,
    category: entry.category,
  };
}

function parseRatingField(raw: string): number | '-' {
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '-') return '-';
  const num = Number.parseInt(trimmed, 10);
  return Number.isFinite(num) && num > 0 ? num : '-';
}

function fromEditableInitialRankRow(
  row: EditableInitialRankRow,
  idx: number,
  useDualRating: boolean
): InitialRankEntry {
  const parsedSNo = Number.parseInt(row.sNo.trim(), 10);
  const sNo = Number.isFinite(parsedSNo) && parsedSNo > 0 ? parsedSNo : idx + 1;
  const resolvedTitle = resolvePlayerMasterTitle(row.name, [], row.title);
  const cleanName = stripTitleSuffix(row.name.trim());
  const cleanClub = row.clubCity.trim() || '-';
  const cleanFed = row.fed.trim().toUpperCase() || 'INA';
  const cleanGender = row.gender.trim() || 'Putra';
  const effectiveTitle = resolvedTitle ?? row.title;

  if (useDualRating) {
    return {
      sNo,
      name: cleanName,
      gender: cleanGender,
      nationalRating: parseRatingField(row.nationalRating || row.rating),
      internationalRating: parseRatingField(row.internationalRating),
      fed: cleanFed,
      clubCity: cleanClub,
      ...(effectiveTitle ? { title: effectiveTitle } : {}),
      ...(row.category ? { category: row.category } : {}),
    };
  }

  return {
    sNo,
    name: cleanName,
    gender: cleanGender,
    rating: parseRatingField(row.rating || row.nationalRating),
    fed: cleanFed,
    clubCity: cleanClub,
    ...(effectiveTitle ? { title: effectiveTitle } : {}),
    ...(row.category ? { category: row.category } : {}),
  };
}

export function TournamentDetailModal({
  tournament,
  athletes = [],
  isAdminMode = false,
  onClose,
  onSelectAthlete,
  onEditTournament,
  onUpdateTournament,
}: TournamentDetailModalProps) {
  const [activeTab, setActiveTab] = useState<'initialRank' | 'pairings' | 'standings'>('initialRank');
  const [selectedRound, setSelectedRound] = useState<number | 'all'>(1);
  const [editingInitialRank, setEditingInitialRank] = useState(false);
  const [draftInitialRows, setDraftInitialRows] = useState<EditableInitialRankRow[]>([]);
  const [draftDualRatingCols, setDraftDualRatingCols] = useState(false);
  const [initialEditQuery, setInitialEditQuery] = useState('');
  const [initialEditError, setInitialEditError] = useState('');
  const [initialUploadFeedback, setInitialUploadFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [uploadTargetRound, setUploadTargetRound] = useState<number | 'auto'>(1);
  const [pairingUploadFeedback, setPairingUploadFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [editingStandings, setEditingStandings] = useState(false);
  const [draftStandingsRows, setDraftStandingsRows] = useState<EditableStandingRow[]>([]);
  const [standingsEditQuery, setStandingsEditQuery] = useState('');
  const [standingsEditError, setStandingsEditError] = useState('');
  const [standingsFeedback, setStandingsFeedback] = useState<string | null>(null);
  const [editingRoundNumber, setEditingRoundNumber] = useState<number | null>(null);
  const [draftRoundRows, setDraftRoundRows] = useState<EditableRoundPairingRow[]>([]);
  const [roundEditError, setRoundEditError] = useState('');
  const [exportScope, setExportScope] = useState<TournamentExportScope>('initialRank');

  useEffect(() => {
    const hasInitial =
      (tournament?.initialRankings?.length ?? 0) > 0 ||
      (tournament?.standings.length ?? 0) > 0;
    if (tournament && hasInitial) {
      setActiveTab('initialRank');
      setExportScope('initialRank');
    } else if (tournament && tournament.pairings.length > 0) {
      setActiveTab('pairings');
      setExportScope('round:all');
    } else {
      setActiveTab('standings');
      setExportScope('standings');
    }
    if (tournament && tournament.pairings.length > 0) {
      const firstRound = Math.min(...tournament.pairings.map((p) => p.round));
      const maxRound = Math.max(...tournament.pairings.map((p) => p.round));
      setSelectedRound(firstRound);
      setUploadTargetRound(maxRound + 1);
    } else {
      setSelectedRound('all');
      setUploadTargetRound(1);
    }
    setEditingInitialRank(false);
    setInitialEditQuery('');
    setInitialEditError('');
    setInitialUploadFeedback(null);
    setPairingUploadFeedback(null);
    setEditingStandings(false);
    setStandingsEditQuery('');
    setStandingsEditError('');
    setStandingsFeedback(null);
    setEditingRoundNumber(null);
    setDraftRoundRows([]);
    setRoundEditError('');
  }, [tournament?.id]);

  useEffect(() => {
    if (!isAdminMode) {
      setEditingInitialRank(false);
      setInitialEditError('');
      setInitialUploadFeedback(null);
      setPairingUploadFeedback(null);
      setEditingStandings(false);
      setStandingsEditError('');
      setStandingsFeedback(null);
      setEditingRoundNumber(null);
      setDraftRoundRows([]);
      setRoundEditError('');
    }
  }, [isAdminMode]);

  useEffect(() => {
    if (!tournament) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tournament, onClose]);

  if (!tournament) return null;

  const roundNumbers = Array.from(
    new Set(tournament.pairings.map((p) => p.round))
  ).sort((a, b) => a - b);

  const effectiveRound: number | 'all' =
    selectedRound === 'all' || roundNumbers.includes(selectedRound)
      ? selectedRound
      : (roundNumbers[0] ?? 'all');

  const visibleRoundNumbers = filterPairingsByRound(
    tournament.pairings,
    effectiveRound
  );
  const initialRankings = buildInitialRankings(
    tournament.standings,
    tournament.initialRankings
  );
  const hasDualRatingInitialCols = initialRankings.some(
    (row) =>
      row.nationalRating !== undefined ||
      row.internationalRating !== undefined
  );
  const hasSingleRatingExtendedCols =
    !hasDualRatingInitialCols &&
    initialRankings.some(
      (row) => row.gender !== undefined || row.clubCity !== undefined
    );

  const handleDownloadExport = (
    scope: TournamentExportScope,
    format: TournamentExportFormat
  ) => {
    const filename = buildTournamentExportFilename(tournament.name, scope, format);
    if (format === 'xlsx') {
      const bytes = generateTournamentExcelBytes(tournament, scope, athletes);
      downloadBinaryFile(
        filename,
        bytes,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
      return;
    }
    if (format === 'doc') {
      const html = generateTournamentDocHtml(tournament, scope, athletes);
      downloadTextFile(filename, html, 'application/msword;charset=utf-8');
      return;
    }
    const pdfBytes = generateTournamentPdfBytes(tournament, scope, athletes);
    downloadBinaryFile(filename, pdfBytes, 'application/pdf');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tournament-detail-title"
        onClick={(e) => e.stopPropagation()}
        className="relative max-h-[90vh] w-full max-w-6xl overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-xl"
      >
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white px-6 py-4">
          <div className="flex items-center gap-3">
            <TournamentStatusText status={tournament.status} />
            <span className="font-mono-tabular text-xs font-semibold text-slate-500">
              {tournament.timeControlCategory} · {tournament.rounds} Babak
            </span>
          </div>
          <div className="flex items-center gap-2">
            {isAdminMode && onEditTournament && (
              <button
                type="button"
                onClick={() => onEditTournament(tournament)}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#0F2342] bg-white px-3 text-xs font-bold text-[#0F2342] hover:bg-slate-100"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit Turnamen</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label={`Tutup hasil turnamen ${tournament.name}`}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="space-y-6 p-6">
          <div>
            <h2
              id="tournament-detail-title"
              className="text-2xl font-extrabold text-[#0F2342]"
            >
              {tournament.name}
            </h2>
            {tournament.description && (
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {tournament.description}
              </p>
            )}

            <div className="mt-4 grid gap-3 rounded-md border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 sm:grid-cols-3">
              <p className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span>
                  {tournament.startDate === tournament.endDate
                    ? tournament.startDate
                    : `${tournament.startDate} – ${tournament.endDate}`}
                </span>
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span>{tournament.venue}</span>
              </p>
              <p className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span>Wasit Utama: {tournament.chiefArbiter}</span>
              </p>
            </div>

            {/* Download Resmi Turnamen & Setiap Babak (PDF / .doc / .xlsx) */}
            <div
              data-testid="tournament-export-bar"
              className="mt-4 flex flex-col justify-between gap-3 rounded-md border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center"
            >
              <div className="flex flex-wrap items-center gap-2.5">
                <label
                  htmlFor="tournament-export-scope"
                  className="text-xs font-bold text-[#0F2342] whitespace-nowrap"
                >
                  Unduh Data:
                </label>
                <select
                  id="tournament-export-scope"
                  data-testid="tournament-export-scope-select"
                  value={exportScope}
                  onChange={(e) =>
                    setExportScope(e.target.value as TournamentExportScope)
                  }
                  className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-[#0F2342] focus:border-[#0F2342] focus:outline-none"
                >
                  <option value="initialRank">
                    Peringkat Awal ({initialRankings.length})
                  </option>
                  {roundNumbers.length > 0 && (
                    <option value="round:all">
                      Pairing &amp; Hasil Babak ({roundNumbers.length} Babak)
                    </option>
                  )}
                  {roundNumbers.map((rnd) => (
                    <option key={rnd} value={`round:${rnd}`}>
                      Pairing &amp; Hasil Babak {rnd}
                    </option>
                  ))}
                  <option value="standings">
                    Klasemen Akhir ({tournament.standings.length})
                  </option>
                  <option value="full">
                    Laporan Lengkap Turnamen (Peringkat Awal + Babak + Klasemen)
                  </option>
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="tournament-export-pdf-btn"
                  onClick={() => handleDownloadExport(exportScope, 'pdf')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#B91C1C] px-3 text-xs font-bold text-white hover:bg-red-800 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  data-testid="tournament-export-doc-btn"
                  onClick={() => handleDownloadExport(exportScope, 'doc')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#0F2342] px-3 text-xs font-bold text-white hover:bg-[#173360] whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>.doc</span>
                </button>
                <button
                  type="button"
                  data-testid="tournament-export-xlsx-btn"
                  onClick={() => handleDownloadExport(exportScope, 'xlsx')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-emerald-700 bg-emerald-700 px-3 text-xs font-bold text-white hover:bg-emerald-800 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>.xlsx</span>
                </button>
              </div>
            </div>
          </div>

          {/* Subtabs: Peringkat Awal, Pairing & Hasil Babak, Klasemen Akhir */}
          <div
            role="tablist"
            aria-label="Tampilan detail turnamen"
            className="inline-flex flex-wrap gap-1 rounded-md bg-slate-100 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'initialRank'}
              onClick={() => setActiveTab('initialRank')}
              className={`h-9 rounded px-4 text-xs font-bold ${
                activeTab === 'initialRank'
                  ? 'bg-[#0F2342] text-white'
                  : 'text-slate-700 hover:text-[#0F2342]'
              }`}
            >
              Peringkat Awal ({initialRankings.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'pairings'}
              onClick={() => setActiveTab('pairings')}
              className={`h-9 rounded px-4 text-xs font-bold ${
                activeTab === 'pairings'
                  ? 'bg-[#0F2342] text-white'
                  : 'text-slate-700 hover:text-[#0F2342]'
              }`}
            >
              Pairing &amp; Hasil Babak ({tournament.pairings.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'standings'}
              onClick={() => setActiveTab('standings')}
              className={`h-9 rounded px-4 text-xs font-bold ${
                activeTab === 'standings'
                  ? 'bg-[#0F2342] text-white'
                  : 'text-slate-700 hover:text-[#0F2342]'
              }`}
            >
              Klasemen Akhir ({tournament.standings.length})
            </button>
          </div>

          {activeTab === 'standings' ? (
            (() => {
              const canEditStandings =
                isAdminMode && Boolean(onUpdateTournament) && tournament.standings.length > 0;

              const startEditingStandings = () => {
                setDraftStandingsRows(
                  tournament.standings.map((entry, idx) => {
                    const cleanName = stripTitleSuffix(entry.name);
                    return {
                      rowKey: `st-${idx}-${entry.rank}-${cleanName}`,
                      index: idx,
                      originalName: cleanName,
                      rank: String(entry.rank),
                      sNo: entry.sNo !== undefined ? String(entry.sNo) : String(idx + 1),
                      name: cleanName,
                      club: entry.club ?? '-',
                      points: entry.pointsDisplay ?? String(entry.points),
                      ratingChange: String(entry.ratingChange),
                      source: entry,
                    };
                  })
                );
                setStandingsEditQuery('');
                setStandingsEditError('');
                setStandingsFeedback(null);
                setEditingStandings(true);
              };

              const handleUpdateStandingDraftRow = (
                rowKey: string,
                field: 'rank' | 'sNo' | 'name' | 'club' | 'points' | 'ratingChange',
                value: string
              ) => {
                setDraftStandingsRows((prev) =>
                  prev.map((row) =>
                    row.rowKey === rowKey ? { ...row, [field]: value } : row
                  )
                );
              };

              const handleSaveStandingsEdit = () => {
                if (!onUpdateTournament) return;
                const invalidIdx = draftStandingsRows.findIndex(
                  (r) => !stripTitleSuffix(r.name).trim()
                );
                if (invalidIdx >= 0) {
                  setStandingsEditError(
                    'Nama peserta pada setiap baris klasemen wajib diisi.'
                  );
                  return;
                }

                const renames: ParticipantRename[] = [];
                const nextStandings: StandingEntry[] = draftStandingsRows.map(
                  (row, idx) => {
                    const cleanName = stripTitleSuffix(row.name.trim());
                    if (row.originalName && cleanName !== row.originalName) {
                      renames.push({ fromName: row.originalName, toName: cleanName });
                    }
                    const rawPts = row.points.trim();
                    const numericPts = Number.parseFloat(
                      rawPts.replace(/½/g, '.5').replace(',', '.')
                    );
                    const parsedRank = Number.parseInt(row.rank.trim(), 10);
                    const parsedSNo = Number.parseInt(row.sNo.trim(), 10);
                    const parsedRatingDelta = Number.parseInt(
                      row.ratingChange.replace('+', '').trim(),
                      10
                    );

                    return {
                      ...row.source,
                      rank:
                        Number.isFinite(parsedRank) && parsedRank > 0
                          ? parsedRank
                          : idx + 1,
                      ...(row.source.sNo !== undefined
                        ? {
                            sNo:
                              Number.isFinite(parsedSNo) && parsedSNo > 0
                                ? parsedSNo
                                : idx + 1,
                          }
                        : {}),
                      name: cleanName,
                      club: row.club.trim() || '-',
                      points: Number.isFinite(numericPts)
                        ? numericPts
                        : row.source.points,
                      ...(rawPts ? { pointsDisplay: rawPts } : {}),
                      ratingChange: Number.isFinite(parsedRatingDelta)
                        ? parsedRatingDelta
                        : row.source.ratingChange,
                    };
                  }
                );

                onUpdateTournament(
                  {
                    ...tournament,
                    standings: nextStandings,
                  },
                  renames
                );
                setEditingStandings(false);
                setStandingsEditQuery('');
                setStandingsEditError('');
                setStandingsFeedback(
                  renames.length > 0
                    ? `Klasemen disimpan dan ${renames.length} perubahan nama peserta otomatis disinkronkan ke seluruh babak & profil atlet.`
                    : 'Perubahan klasemen akhir telah disimpan.'
                );
              };

              if (tournament.standings.length === 0) {
                return (
                  <div className="rounded-md border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
                    Data klasemen belum dipublikasikan untuk turnamen ini.
                  </div>
                );
              }

              if (editingStandings && canEditStandings) {
                const normQuery = standingsEditQuery.trim().toLowerCase();
                const visibleDraftStandings = normQuery
                  ? draftStandingsRows.filter((r) =>
                      [r.name, r.club, r.rank, r.sNo]
                        .join(' ')
                        .toLowerCase()
                        .includes(normQuery)
                    )
                  : draftStandingsRows;

                return (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50/80 px-4 py-3">
                      <div>
                        <p className="text-xs font-bold text-amber-950">
                          Edit Klasemen Akhir ({draftStandingsRows.length} Peserta)
                        </p>
                        <p className="text-[11px] text-amber-900">
                          Mengubah nama peserta di sini otomatis memperbarui nama pada semua babak, peringkat awal, dan profil atlet terkait.
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStandings(false);
                            setStandingsEditError('');
                          }}
                          className="inline-flex h-9 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          data-testid="save-standings-btn"
                          onClick={handleSaveStandingsEdit}
                          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#0F2342] px-4 text-xs font-bold text-white hover:bg-[#173360]"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Simpan Klasemen</span>
                        </button>
                      </div>
                    </div>

                    {standingsEditError && (
                      <div
                        role="alert"
                        className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-[#B91C1C]"
                      >
                        {standingsEditError}
                      </div>
                    )}

                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={standingsEditQuery}
                        onChange={(e) => setStandingsEditQuery(e.target.value)}
                        placeholder="Cari nama peserta atau klub di tabel klasemen..."
                        aria-label="Cari peserta di edit klasemen akhir"
                        className="h-9 w-full rounded-md border border-slate-300 bg-white pr-3 pl-9 text-xs focus:border-[#0F2342] focus:outline-none"
                      />
                    </div>

                    <div className="overflow-hidden rounded-md border border-slate-200">
                      <div className="max-h-[420px] overflow-auto">
                        <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                          <thead className="sticky top-0 z-10 bg-slate-100">
                            <tr className="border-b border-slate-200 text-[11px] font-bold text-slate-700 uppercase">
                              <th scope="col" className="w-16 px-2 py-2.5 text-center">Rank</th>
                              <th scope="col" className="w-16 px-2 py-2.5 text-center">S.No</th>
                              <th scope="col" className="px-2.5 py-2.5">Nama Peserta</th>
                              <th scope="col" className="w-40 px-2.5 py-2.5">Club/Subdistrict</th>
                              <th scope="col" className="w-20 px-2 py-2.5 text-center">Poin</th>
                              <th scope="col" className="w-24 px-2 py-2.5 text-center">+/- Rtg</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 bg-white">
                            {visibleDraftStandings.map((row) => (
                              <tr key={row.rowKey}>
                                <td className="px-2 py-1.5">
                                  <input
                                    type="text"
                                    value={row.rank}
                                    onChange={(e) =>
                                      handleUpdateStandingDraftRow(row.rowKey, 'rank', e.target.value)
                                    }
                                    aria-label={`Peringkat ${row.name}`}
                                    className="h-8 w-full rounded border border-slate-300 px-1.5 text-center font-mono-tabular text-xs font-bold focus:border-[#0F2342] focus:outline-none"
                                  />
                                </td>
                                <td className="px-2 py-1.5">
                                  <input
                                    type="text"
                                    value={row.sNo}
                                    onChange={(e) =>
                                      handleUpdateStandingDraftRow(row.rowKey, 'sNo', e.target.value)
                                    }
                                    aria-label={`S. No. ${row.name}`}
                                    className="h-8 w-full rounded border border-slate-300 px-1.5 text-center font-mono-tabular text-xs focus:border-[#0F2342] focus:outline-none"
                                  />
                                </td>
                                <td className="px-2 py-1.5">
                                  <input
                                    type="text"
                                    data-testid={`standing-name-input-${row.index}`}
                                    value={row.name}
                                    onChange={(e) =>
                                      handleUpdateStandingDraftRow(row.rowKey, 'name', e.target.value)
                                    }
                                    aria-label={`Nama peserta peringkat ${row.rank}`}
                                    className="h-8 w-full rounded border border-slate-300 px-2.5 text-xs font-semibold focus:border-[#0F2342] focus:outline-none"
                                  />
                                </td>
                                <td className="px-2 py-1.5">
                                  <input
                                    type="text"
                                    value={row.club}
                                    onChange={(e) =>
                                      handleUpdateStandingDraftRow(row.rowKey, 'club', e.target.value)
                                    }
                                    aria-label={`Klub ${row.name}`}
                                    className="h-8 w-full rounded border border-slate-300 px-2 text-xs focus:border-[#0F2342] focus:outline-none"
                                  />
                                </td>
                                <td className="px-2 py-1.5">
                                  <input
                                    type="text"
                                    value={row.points}
                                    onChange={(e) =>
                                      handleUpdateStandingDraftRow(row.rowKey, 'points', e.target.value)
                                    }
                                    aria-label={`Poin ${row.name}`}
                                    className="h-8 w-full rounded border border-slate-300 px-1.5 text-center font-mono-tabular text-xs font-bold focus:border-[#0F2342] focus:outline-none"
                                  />
                                </td>
                                <td className="px-2 py-1.5">
                                  <input
                                    type="text"
                                    value={row.ratingChange}
                                    onChange={(e) =>
                                      handleUpdateStandingDraftRow(
                                        row.rowKey,
                                        'ratingChange',
                                        e.target.value
                                      )
                                    }
                                    aria-label={`Perubahan rating ${row.name}`}
                                    className="h-8 w-full rounded border border-slate-300 px-1.5 text-center font-mono-tabular text-xs focus:border-[#0F2342] focus:outline-none"
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div className="space-y-3">
                  {canEditStandings && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5">
                      <p className="text-[11px] text-slate-600">
                        Edit nama atau poin peserta di sini otomatis disinkronkan ke semua babak dan profil atlet.
                      </p>
                      <button
                        type="button"
                        data-testid="edit-standings-btn"
                        onClick={startEditingStandings}
                        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-[#0F2342] bg-white px-3 text-xs font-bold text-[#0F2342] hover:bg-slate-100 whitespace-nowrap"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Edit Klasemen</span>
                      </button>
                    </div>
                  )}

                  {standingsFeedback && (
                    <div
                      role="status"
                      className="rounded-md border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900"
                    >
                      {standingsFeedback}
                    </div>
                  )}

                  {tournament.standings.some((row) => row.sNo !== undefined) ? (
              (() => {
                const hasCategoryCol = tournament.standings.some((row) => Boolean(row.category));
                const hasNonEmptyClub =
                  !hasCategoryCol &&
                  tournament.standings.some((row) => Boolean(row.club) && row.club !== '-');
                const hasClubCol = true;
                const hasResCol = tournament.standings.some((row) => row.res !== undefined);
                const hasRatingDeltaCol =
                  hasResCol ||
                  hasNonEmptyClub ||
                  tournament.standings.some((row) => row.ratingChange !== 0);

                return (
                  <div className="overflow-hidden rounded-md border border-slate-200">
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[960px] border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                            <th scope="col" className="w-12 px-2.5 py-2.5 text-center whitespace-nowrap">
                              Rank
                            </th>
                            <th scope="col" className="w-14 px-2.5 py-2.5 text-center whitespace-nowrap">
                              S. No.
                            </th>
                            <th scope="col" className="min-w-[265px] px-3 py-2.5 text-center whitespace-nowrap">
                              Name
                            </th>
                            <th scope="col" className="w-16 px-2.5 py-2.5 text-center whitespace-nowrap">
                              Rating
                            </th>
                            <th scope="col" className="w-14 px-2.5 py-2.5 text-center whitespace-nowrap">
                              FED
                            </th>
                            {hasClubCol && (
                              <th scope="col" className="px-3 py-2.5 text-left whitespace-nowrap">
                                Club/Subdistrict
                              </th>
                            )}
                            {hasCategoryCol && (
                              <th scope="col" className="w-20 px-2.5 py-2.5 text-center whitespace-nowrap">
                                Category
                              </th>
                            )}
                            <th scope="col" className="w-14 px-2.5 py-2.5 text-center whitespace-nowrap">
                              Pts.
                            </th>
                            <th scope="col" className="w-12 px-2.5 py-2.5 text-center whitespace-nowrap">
                              {hasResCol ? 'Res' : 'DE'}
                            </th>
                            <th scope="col" className="w-14 px-2.5 py-2.5 text-center whitespace-nowrap">
                              BH
                            </th>
                            <th scope="col" className="w-16 px-2.5 py-2.5 text-center whitespace-nowrap">
                              SB
                            </th>
                            <th scope="col" className="w-14 px-2.5 py-2.5 text-center whitespace-nowrap">
                              PS
                            </th>
                            {hasRatingDeltaCol && (
                              <th scope="col" className="w-20 px-2.5 py-2.5 text-center whitespace-nowrap">
                                Rating +/-
                              </th>
                            )}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {tournament.standings.map((row) => {
                            const { displayName, masterTitle } = getPlayerDisplayParts(
                              row.name,
                              athletes,
                              row.title
                            );
                            return (
                              <tr
                                key={`${row.rank}-${row.sNo ?? '-'}-${row.name}`}
                                className="hover:bg-slate-50"
                              >
                                <td className="font-mono-tabular px-2.5 py-2 text-center font-bold text-[#0F2342]">
                                  {row.rank}
                                </td>
                                <td className="font-mono-tabular px-2.5 py-2 text-center text-slate-600">
                                  {row.sNo ?? '-'}
                                </td>
                                <td className="min-w-[265px] px-3 py-2 font-semibold text-slate-900 whitespace-nowrap">
                                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                                    {masterTitle && <TitleBadge title={masterTitle} />}
                                    <button
                                      type="button"
                                      onClick={() => onSelectAthlete(row.name, tournament.id)}
                                      className="text-left font-semibold text-slate-900 whitespace-nowrap hover:text-[#0F2342] hover:underline"
                                    >
                                      {displayName}
                                    </button>
                                  </div>
                                </td>
                                <td className="font-mono-tabular px-2.5 py-2 text-center text-slate-700">
                                  {row.rating ?? '-'}
                                </td>
                                <td className="font-mono-tabular px-2.5 py-2 text-center text-slate-600">
                                  {row.fed ?? '-'}
                                </td>
                                {hasClubCol && (
                                  <td className="px-3 py-2 text-left text-slate-700 whitespace-nowrap">
                                    {row.club || '-'}
                                  </td>
                                )}
                                {hasCategoryCol && (
                                  <td className="px-2.5 py-2 text-center text-slate-700 whitespace-nowrap">
                                    {row.category ?? '-'}
                                  </td>
                                )}
                                <td className="font-mono-tabular px-2.5 py-2 text-center font-extrabold text-[#0F2342]">
                                  {row.pointsDisplay ?? row.points.toFixed(1)}
                                </td>
                                <td className="font-mono-tabular px-2.5 py-2 text-center text-slate-600">
                                  {hasResCol ? (row.res ?? 0) : (row.de ?? 0)}
                                </td>
                                <td className="font-mono-tabular px-2.5 py-2 text-center text-slate-700">
                                  {row.bhDisplay ?? row.buchholz.toFixed(1)}
                                </td>
                                <td className="font-mono-tabular px-2.5 py-2 text-center text-slate-700">
                                  {row.sb ?? '-'}
                                </td>
                                <td className="font-mono-tabular px-2.5 py-2 text-center text-slate-700">
                                  {row.ps ?? '-'}
                                </td>
                                {hasRatingDeltaCol && (
                                  <td
                                    className={`font-mono-tabular px-2.5 py-2 text-center font-bold ${
                                      row.ratingChange > 0
                                        ? 'text-emerald-700'
                                        : row.ratingChange < 0
                                          ? 'text-[#B91C1C]'
                                          : 'text-slate-600'
                                    }`}
                                  >
                                    {formatRatingDelta(row.ratingChange)}
                                  </td>
                                )}
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })()
            ) : (
              <div className="overflow-hidden rounded-md border border-slate-200">
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
                        <th scope="col" className="px-3 py-3 w-16">
                          Peringkat
                        </th>
                        <th scope="col" className="px-3 py-3">
                          Gelar
                        </th>
                        <th scope="col" className="px-3 py-3">
                          Nama Pemain
                        </th>
                        <th scope="col" className="px-3 py-3">
                          Club/Subdistrict
                        </th>
                        <th scope="col" className="px-3 py-3 text-right">
                          Poin
                        </th>
                        <th scope="col" className="px-3 py-3 text-right">
                          Buchholz
                        </th>
                        <th scope="col" className="px-3 py-3 text-right">
                          +/- Rating
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {tournament.standings.map((row) => {
                        const { displayName, masterTitle } = getPlayerDisplayParts(
                          row.name,
                          athletes,
                          row.title
                        );
                        return (
                        <tr
                          key={`${row.rank}-${row.name}`}
                          className="hover:bg-slate-50"
                        >
                          <td className="font-mono-tabular px-3 py-2.5 font-bold text-[#0F2342]">
                            #{row.rank}
                          </td>
                          <td className="px-3 py-2.5">
                            <TitleBadge title={masterTitle ?? row.title} />
                          </td>
                          <td className="px-3 py-2.5 font-semibold text-slate-900">
                            <button
                              type="button"
                              onClick={() => onSelectAthlete(row.name, tournament.id)}
                              className="text-left font-semibold text-slate-900 hover:text-[#0F2342] hover:underline"
                            >
                              {displayName}
                            </button>
                          </td>
                          <td className="px-3 py-2.5 text-xs text-slate-600">
                            {row.club}
                          </td>
                          <td className="font-mono-tabular px-3 py-2.5 text-right font-extrabold text-[#0F2342]">
                            {row.points.toFixed(1)}
                          </td>
                          <td className="font-mono-tabular px-3 py-2.5 text-right text-slate-600">
                            {row.buchholz.toFixed(1)}
                          </td>
                          <td
                            className={`font-mono-tabular px-3 py-2.5 text-right font-bold ${
                              row.ratingChange > 0
                                ? 'text-emerald-700'
                                : row.ratingChange < 0
                                  ? 'text-[#B91C1C]'
                                  : 'text-slate-500'
                            }`}
                          >
                            {formatRatingDelta(row.ratingChange)}
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
          );
          })()
          ) : activeTab === 'initialRank' ? (
            (() => {
              const canEditInitialRank = isAdminMode && Boolean(onUpdateTournament);
              const normalizedEditQuery = initialEditQuery.trim().toLowerCase();
              const visibleDraftRows = normalizedEditQuery
                ? draftInitialRows.filter((row) =>
                    [row.name, row.clubCity, row.sNo, row.fed]
                      .join(' ')
                      .toLowerCase()
                      .includes(normalizedEditQuery)
                  )
                : draftInitialRows;

              const startEditingInitialRank = () => {
                setDraftInitialRows(
                  initialRankings.map((entry, idx) =>
                    toEditableInitialRankRow(entry, idx, athletes)
                  )
                );
                setDraftDualRatingCols(hasDualRatingInitialCols);
                setInitialEditQuery('');
                setInitialEditError('');
                setInitialUploadFeedback(null);
                setEditingInitialRank(true);
              };

              const handleDownloadInitialTemplate = () => {
                const useDual = editingInitialRank
                  ? draftDualRatingCols
                  : hasDualRatingInitialCols;
                downloadBinaryFile(
                  `template-peringkat-awal-${tournament.id || 'turnamen'}.xlsx`,
                  generateSampleInitialRankingsExcelBytes(useDual),
                  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                );
              };

              const handleUploadInitialRankingsFile = async (
                e: React.ChangeEvent<HTMLInputElement>,
                applyMode: 'save' | 'draft'
              ) => {
                const file = e.target.files?.[0];
                if (!file || !onUpdateTournament) return;
                const lower = file.name.toLowerCase();

                try {
                  const result =
                    lower.endsWith('.xls') || lower.endsWith('.xlsx')
                      ? parseInitialRankingsExcelBuffer(await file.arrayBuffer())
                      : parseInitialRankingsCsv(await file.text());

                  if (result.entries.length === 0) {
                    const errMsg =
                      result.errors[0] ||
                      'Tidak ada data pemain peringkat awal valid ditemukan dalam berkas tersebut.';
                    if (applyMode === 'draft') {
                      setInitialEditError(errMsg);
                    } else {
                      setInitialUploadFeedback({ type: 'error', message: errMsg });
                    }
                    return;
                  }

                  const enrichedEntries = result.entries.map((entry) => {
                    const resolvedTitle = resolvePlayerMasterTitle(
                      entry.name,
                      athletes,
                      entry.title
                    );
                    return {
                      ...entry,
                      name: stripTitleSuffix(entry.name),
                      ...(resolvedTitle ? { title: resolvedTitle } : {}),
                    };
                  });

                  if (applyMode === 'draft') {
                    setDraftDualRatingCols(result.usesDualRating);
                    setDraftInitialRows(
                      enrichedEntries.map((entry, idx) =>
                        toEditableInitialRankRow(entry, idx, athletes)
                      )
                    );
                    setInitialEditQuery('');
                    setInitialEditError('');
                    setInitialUploadFeedback({
                      type: 'success',
                      message: `Berhasil memuat ${enrichedEntries.length} pemain dari ${file.name}. Klik "Simpan Peringkat Awal" untuk menyimpan.`,
                    });
                    return;
                  }

                  const updatedTournament: Tournament = {
                    ...tournament,
                    initialRankings: enrichedEntries,
                    participantsCount: Math.max(
                      enrichedEntries.length,
                      tournament.standings.length
                    ),
                  };
                  onUpdateTournament(updatedTournament);
                  setInitialEditError('');
                  setInitialUploadFeedback({
                    type: 'success',
                    message: `Berhasil memperbarui ${enrichedEntries.length} pemain peringkat awal dari ${file.name}.`,
                  });
                } catch {
                  const msg = 'Gagal membaca berkas Excel/CSV peringkat awal.';
                  if (applyMode === 'draft') {
                    setInitialEditError(msg);
                  } else {
                    setInitialUploadFeedback({ type: 'error', message: msg });
                  }
                } finally {
                  e.target.value = '';
                }
              };

              const handleAddInitialRow = () => {
                const nextSNo = draftInitialRows.length + 1;
                const newKey = `ir-new-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
                setInitialEditQuery('');
                setInitialEditError('');
                setDraftInitialRows((prev) => [
                  {
                    rowKey: newKey,
                    originalName: '',
                    sNo: String(nextSNo),
                    name: '',
                    gender: 'Putra',
                    rating: '',
                    nationalRating: '',
                    internationalRating: '',
                    fed: 'INA',
                    clubCity: '',
                  },
                  ...prev,
                ]);
              };

              const handleSortDraftRows = () => {
                const converted = draftInitialRows.map((row, idx) =>
                  fromEditableInitialRankRow(row, idx, draftDualRatingCols)
                );
                const sorted = sortInitialRankings(converted);
                setDraftInitialRows(
                  sorted.map((entry, idx) =>
                    toEditableInitialRankRow(entry, idx, athletes)
                  )
                );
                setInitialEditError('');
              };

              const handleUpdateDraftRow = (
                rowKey: string,
                field: keyof EditableInitialRankRow,
                value: string
              ) => {
                setDraftInitialRows((prev) =>
                  prev.map((row) =>
                    row.rowKey === rowKey ? { ...row, [field]: value } : row
                  )
                );
              };

              const handleRemoveDraftRow = (rowKey: string) => {
                setDraftInitialRows((prev) =>
                  prev.filter((row) => row.rowKey !== rowKey)
                );
              };

              const handleSaveInitialRank = () => {
                if (!onUpdateTournament) return;
                const emptyRowIdx = draftInitialRows.findIndex(
                  (row) => !row.name.trim()
                );
                if (emptyRowIdx >= 0) {
                  setInitialEditError(
                    'Nama pemain pada setiap baris peringkat awal wajib diisi.'
                  );
                  return;
                }
                const renames: ParticipantRename[] = [];
                draftInitialRows.forEach((row) => {
                  const cleanNew = stripTitleSuffix(row.name.trim());
                  if (row.originalName && cleanNew && cleanNew !== row.originalName) {
                    renames.push({ fromName: row.originalName, toName: cleanNew });
                  }
                });
                const savedEntries = draftInitialRows.map((row, idx) =>
                  fromEditableInitialRankRow(row, idx, draftDualRatingCols)
                );
                const updatedTournament: Tournament = {
                  ...tournament,
                  initialRankings: savedEntries,
                  participantsCount: Math.max(
                    savedEntries.length,
                    tournament.standings.length
                  ),
                };
                onUpdateTournament(updatedTournament, renames);
                setEditingInitialRank(false);
                setInitialEditQuery('');
                setInitialEditError('');
                setInitialUploadFeedback({
                  type: 'success',
                  message:
                    renames.length > 0
                      ? `Perubahan ${savedEntries.length} pemain peringkat awal disimpan dan ${renames.length} perubahan nama disinkronkan ke klasemen, seluruh babak, serta profil atlet.`
                      : `Perubahan ${savedEntries.length} pemain peringkat awal telah disimpan.`,
                });
              };

              if (editingInitialRank && canEditInitialRank) {
                return (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-200 bg-amber-50/80 px-4 py-3">
                      <div>
                        <p className="text-xs font-bold text-amber-950">
                          Edit Daftar Peringkat Awal ({draftInitialRows.length} pemain)
                        </p>
                        <p className="text-[11px] text-amber-900">
                          Edit manual, tambah pemain, atau impor langsung dari file Excel (.xlsx/.xls) / CSV.
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md border border-[#0F2342] bg-white px-3 text-xs font-bold text-[#0F2342] hover:bg-slate-100 whitespace-nowrap">
                          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Impor Excel / CSV</span>
                          <input
                            type="file"
                            accept=".xlsx,.xls,.csv,.txt"
                            onChange={(e) => void handleUploadInitialRankingsFile(e, 'draft')}
                            className="sr-only"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={handleDownloadInitialTemplate}
                          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Template Excel</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleAddInitialRow}
                          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Tambah Pemain</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleSortDraftRows}
                          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#0F2342] bg-white px-3 text-xs font-semibold text-[#0F2342] hover:bg-slate-100"
                        >
                          <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Urutkan Rating &amp; Abjad</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingInitialRank(false);
                            setInitialEditError('');
                          }}
                          className="inline-flex h-9 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          Batal
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveInitialRank}
                          className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#0F2342] px-4 text-xs font-bold text-white hover:bg-[#173360]"
                        >
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Simpan Peringkat Awal</span>
                        </button>
                      </div>
                    </div>

                    {initialUploadFeedback && (
                      <div
                        role={initialUploadFeedback.type === 'error' ? 'alert' : 'status'}
                        className={`rounded-md border px-3.5 py-2.5 text-xs font-semibold ${
                          initialUploadFeedback.type === 'error'
                            ? 'border-red-200 bg-red-50 text-[#B91C1C]'
                            : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        }`}
                      >
                        {initialUploadFeedback.message}
                      </div>
                    )}

                    {initialEditError && (
                      <div
                        role="alert"
                        className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-[#B91C1C]"
                      >
                        {initialEditError}
                      </div>
                    )}

                    <div className="relative">
                      <Search
                        className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        aria-label="Cari pemain pada editor peringkat awal"
                        value={initialEditQuery}
                        onChange={(e) => setInitialEditQuery(e.target.value)}
                        placeholder="Cari nama pemain, klub/kecamatan, atau S. No..."
                        className="h-9 w-full rounded-md border border-slate-300 bg-white pr-3 pl-9 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F2342] focus:outline-none"
                      />
                    </div>

                    <div className="overflow-hidden rounded-md border border-slate-200">
                      <div className="max-h-[420px] overflow-auto">
                        <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                          <thead className="sticky top-0 z-10 bg-slate-50">
                            <tr className="border-b border-slate-200 text-xs font-bold text-slate-600">
                              <th scope="col" className="w-16 px-2 py-2.5 text-center">
                                S. No.
                              </th>
                              <th scope="col" className="px-2 py-2.5">
                                Name *
                              </th>
                              <th scope="col" className="w-24 px-2 py-2.5">
                                Gender
                              </th>
                              {draftDualRatingCols ? (
                                <>
                                  <th scope="col" className="w-24 px-2 py-2.5">
                                    N. Rtg
                                  </th>
                                  <th scope="col" className="w-24 px-2 py-2.5">
                                    I. Rtg
                                  </th>
                                </>
                              ) : (
                                <th scope="col" className="w-24 px-2 py-2.5">
                                  Rating
                                </th>
                              )}
                              <th scope="col" className="w-20 px-2 py-2.5">
                                FED
                              </th>
                              <th scope="col" className="px-2 py-2.5 text-left">
                                Club/Subdistrict
                              </th>
                              <th scope="col" className="w-12 px-2 py-2.5 text-center">
                                Hapus
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 bg-white">
                            {visibleDraftRows.map((row) => (
                              <tr key={row.rowKey} className="hover:bg-slate-50/70">
                                <td className="px-2 py-1.5">
                                  <input
                                    type="number"
                                    min={1}
                                    aria-label={`Nomor awal ${row.name || 'pemain'}`}
                                    value={row.sNo}
                                    onChange={(e) =>
                                      handleUpdateDraftRow(row.rowKey, 'sNo', e.target.value)
                                    }
                                    className="font-mono-tabular h-8 w-14 rounded border border-slate-300 px-1.5 text-center text-xs focus:border-[#0F2342] focus:outline-none"
                                  />
                                </td>
                                <td className="px-2 py-1.5">
                                  <input
                                    type="text"
                                    aria-label={`Nama pemain ${row.sNo}`}
                                    value={row.name}
                                    onChange={(e) =>
                                      handleUpdateDraftRow(row.rowKey, 'name', e.target.value)
                                    }
                                    placeholder="Nama lengkap pemain"
                                    className="h-8 w-full min-w-[180px] rounded border border-slate-300 px-2 text-xs font-semibold text-slate-900 focus:border-[#0F2342] focus:outline-none"
                                  />
                                </td>
                                <td className="px-2 py-1.5">
                                  <select
                                    aria-label={`Gender ${row.name || row.sNo}`}
                                    value={row.gender}
                                    onChange={(e) =>
                                      handleUpdateDraftRow(row.rowKey, 'gender', e.target.value)
                                    }
                                    className="h-8 w-full rounded border border-slate-300 bg-white px-1.5 text-xs focus:border-[#0F2342] focus:outline-none"
                                  >
                                    <option value="Putra">Putra</option>
                                    <option value="Putri">Putri</option>
                                    <option value="-">-</option>
                                  </select>
                                </td>
                                {draftDualRatingCols ? (
                                  <>
                                    <td className="px-2 py-1.5">
                                      <input
                                        type="text"
                                        aria-label={`Rating Nasional ${row.name || row.sNo}`}
                                        value={row.nationalRating}
                                        onChange={(e) =>
                                          handleUpdateDraftRow(
                                            row.rowKey,
                                            'nationalRating',
                                            e.target.value
                                          )
                                        }
                                        placeholder="-"
                                        className="font-mono-tabular h-8 w-20 rounded border border-slate-300 px-2 text-center text-xs focus:border-[#0F2342] focus:outline-none"
                                      />
                                    </td>
                                    <td className="px-2 py-1.5">
                                      <input
                                        type="text"
                                        aria-label={`Rating Internasional ${row.name || row.sNo}`}
                                        value={row.internationalRating}
                                        onChange={(e) =>
                                          handleUpdateDraftRow(
                                            row.rowKey,
                                            'internationalRating',
                                            e.target.value
                                          )
                                        }
                                        placeholder="-"
                                        className="font-mono-tabular h-8 w-20 rounded border border-slate-300 px-2 text-center text-xs focus:border-[#0F2342] focus:outline-none"
                                      />
                                    </td>
                                  </>
                                ) : (
                                  <td className="px-2 py-1.5">
                                    <input
                                      type="text"
                                      aria-label={`Rating ${row.name || row.sNo}`}
                                      value={row.rating}
                                      onChange={(e) =>
                                        handleUpdateDraftRow(row.rowKey, 'rating', e.target.value)
                                      }
                                      placeholder="-"
                                      className="font-mono-tabular h-8 w-20 rounded border border-slate-300 px-2 text-center text-xs focus:border-[#0F2342] focus:outline-none"
                                    />
                                  </td>
                                )}
                                <td className="px-2 py-1.5">
                                  <input
                                    type="text"
                                    aria-label={`FED ${row.name || row.sNo}`}
                                    value={row.fed}
                                    onChange={(e) =>
                                      handleUpdateDraftRow(row.rowKey, 'fed', e.target.value)
                                    }
                                    className="font-mono-tabular h-8 w-16 rounded border border-slate-300 px-1.5 text-center text-xs uppercase focus:border-[#0F2342] focus:outline-none"
                                  />
                                </td>
                                <td className="px-2 py-1.5 text-left">
                                  <input
                                    type="text"
                                    aria-label={`Club/Subdistrict ${row.name || row.sNo}`}
                                    value={row.clubCity}
                                    onChange={(e) =>
                                      handleUpdateDraftRow(row.rowKey, 'clubCity', e.target.value)
                                    }
                                    placeholder="Club / Subdistrict"
                                    className="h-8 w-full min-w-[130px] rounded border border-slate-300 px-2 text-left text-xs focus:border-[#0F2342] focus:outline-none"
                                  />
                                </td>
                                <td className="px-2 py-1.5 text-center">
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveDraftRow(row.rowKey)}
                                    aria-label={`Hapus ${row.name || 'pemain'}`}
                                    className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-500 hover:bg-red-50 hover:text-[#B91C1C]"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                );
              }

              return (
                <div className="space-y-3">
                  {canEditInitialRank && (
                    <div className="space-y-3 rounded-md border border-amber-200 bg-amber-50/70 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-extrabold text-[#0F2342]">
                            Kelola Peringkat Awal (Upload Excel / Edit Manual)
                          </p>
                          <p className="text-[11px] text-slate-600">
                            Unggah berkas Excel (.xlsx/.xls) atau CSV untuk mengganti daftar peringkat awal turnamen ini secara langsung tanpa mengetik satu per satu.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleDownloadInitialTemplate}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Unduh Template Excel</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md bg-[#0F2342] px-3.5 text-xs font-bold text-white hover:bg-[#173360] whitespace-nowrap">
                          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Upload Excel Peringkat Awal</span>
                          <input
                            type="file"
                            accept=".xlsx,.xls,.csv,.txt"
                            onChange={(e) => void handleUploadInitialRankingsFile(e, 'save')}
                            className="sr-only"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={startEditingInitialRank}
                          className="inline-flex h-9 items-center gap-1.5 rounded-md border border-[#0F2342] bg-white px-3 text-xs font-bold text-[#0F2342] hover:bg-slate-100 whitespace-nowrap"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Edit Peringkat Awal</span>
                        </button>
                      </div>

                      {initialUploadFeedback && (
                        <div
                          role={initialUploadFeedback.type === 'error' ? 'alert' : 'status'}
                          className={`rounded-md border px-3 py-2 text-xs font-semibold ${
                            initialUploadFeedback.type === 'error'
                              ? 'border-red-200 bg-red-50 text-[#B91C1C]'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          }`}
                        >
                          {initialUploadFeedback.message}
                        </div>
                      )}
                    </div>
                  )}

                  {initialRankings.length === 0 ? (
                    <div className="rounded-md border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
                      Data peringkat awal belum dipublikasikan untuk turnamen ini.
                    </div>
                  ) : hasDualRatingInitialCols ? (
                    <div className="overflow-hidden rounded-md border border-slate-200">
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[720px] border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                              <th scope="col" className="w-16 px-3 py-2.5 text-center whitespace-nowrap">
                                S. No.
                              </th>
                              <th scope="col" className="px-3 py-2.5">
                                Name
                              </th>
                              <th scope="col" className="w-20 px-3 py-2.5 text-center whitespace-nowrap">
                                Gender
                              </th>
                              <th scope="col" className="w-20 px-3 py-2.5 text-center whitespace-nowrap">
                                N. Rtg
                              </th>
                              <th scope="col" className="w-20 px-3 py-2.5 text-center whitespace-nowrap">
                                I. Rtg
                              </th>
                              <th scope="col" className="w-16 px-3 py-2.5 text-center whitespace-nowrap">
                                FED
                              </th>
                              <th scope="col" className="px-3 py-2.5 text-left whitespace-nowrap">
                                Club/Subdistrict
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {initialRankings.map((row, idx) => {
                              const { displayName, masterTitle } =
                                getPlayerDisplayParts(
                                  row.name,
                                  athletes,
                                  row.title
                                );
                              return (
                              <tr
                                key={`init-ext-${row.sNo}-${row.name}-${idx}`}
                                className="hover:bg-slate-50"
                              >
                                <td className="font-mono-tabular px-3 py-2 text-center font-bold text-[#0F2342]">
                                  {row.sNo}
                                </td>
                                <td className="px-3 py-2 font-semibold text-slate-900">
                                  <div className="flex items-center gap-1.5">
                                    {masterTitle && <TitleBadge title={masterTitle} />}
                                    <button
                                      type="button"
                                      onClick={() => onSelectAthlete(row.name, tournament.id)}
                                      className="text-left font-semibold text-slate-900 hover:text-[#0F2342] hover:underline"
                                    >
                                      {displayName}
                                    </button>
                                  </div>
                                </td>
                                <td className="px-3 py-2 text-center text-slate-700 whitespace-nowrap">
                                  {row.gender ?? '-'}
                                </td>
                                <td className="font-mono-tabular px-3 py-2 text-center text-slate-700">
                                  {row.nationalRating ?? row.rating ?? '-'}
                                </td>
                                <td className="font-mono-tabular px-3 py-2 text-center text-slate-700">
                                  {row.internationalRating ?? '-'}
                                </td>
                                <td className="font-mono-tabular px-3 py-2 text-center text-slate-600">
                                  {row.fed ?? '-'}
                                </td>
                                <td className="px-3 py-2 text-left text-slate-700 whitespace-nowrap">
                                  {row.clubCity ?? row.club ?? '-'}
                                </td>
                              </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : hasSingleRatingExtendedCols ? (
                    <div className="overflow-hidden rounded-md border border-slate-200">
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[660px] border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                              <th scope="col" className="w-16 px-3 py-2.5 text-center whitespace-nowrap">
                                S. No.
                              </th>
                              <th scope="col" className="px-3 py-2.5">
                                Name
                              </th>
                              <th scope="col" className="w-20 px-3 py-2.5 text-center whitespace-nowrap">
                                Gender
                              </th>
                              <th scope="col" className="w-20 px-3 py-2.5 text-center whitespace-nowrap">
                                Rating
                              </th>
                              <th scope="col" className="w-16 px-3 py-2.5 text-center whitespace-nowrap">
                                FED
                              </th>
                              <th scope="col" className="px-3 py-2.5 text-left whitespace-nowrap">
                                Club/Subdistrict
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {initialRankings.map((row, idx) => {
                              const { displayName, masterTitle } =
                                getPlayerDisplayParts(
                                  row.name,
                                  athletes,
                                  row.title
                                );
                              return (
                              <tr
                                key={`init-rtg-${row.sNo}-${row.name}-${idx}`}
                                className="hover:bg-slate-50"
                              >
                                <td className="font-mono-tabular px-3 py-2 text-center font-bold text-[#0F2342]">
                                  {row.sNo}
                                </td>
                                <td className="px-3 py-2 font-semibold text-slate-900">
                                  <div className="flex items-center gap-1.5">
                                    {masterTitle && <TitleBadge title={masterTitle} />}
                                    <button
                                      type="button"
                                      onClick={() => onSelectAthlete(row.name, tournament.id)}
                                      className="text-left font-semibold text-slate-900 hover:text-[#0F2342] hover:underline"
                                    >
                                      {displayName}
                                    </button>
                                  </div>
                                </td>
                                <td className="px-3 py-2 text-center text-slate-700 whitespace-nowrap">
                                  {row.gender ?? '-'}
                                </td>
                                <td className="font-mono-tabular px-3 py-2 text-center text-slate-700">
                                  {row.rating ?? row.nationalRating ?? '-'}
                                </td>
                                <td className="font-mono-tabular px-3 py-2 text-center text-slate-600">
                                  {row.fed ?? '-'}
                                </td>
                                <td className="px-3 py-2 text-left text-slate-700 whitespace-nowrap">
                                  {row.clubCity ?? row.club ?? '-'}
                                </td>
                              </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : initialRankings.some((row) => row.rating !== undefined || row.fed !== undefined || row.category !== undefined) ? (
                    <div className="overflow-hidden rounded-md border border-slate-200">
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[600px] border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                              <th scope="col" className="w-16 px-3 py-2.5 text-center whitespace-nowrap">
                                S. No.
                              </th>
                              <th scope="col" className="px-3 py-2.5">
                                Name
                              </th>
                              <th scope="col" className="w-20 px-3 py-2.5 text-center whitespace-nowrap">
                                Rating
                              </th>
                              <th scope="col" className="w-16 px-3 py-2.5 text-center whitespace-nowrap">
                                FED
                              </th>
                              <th scope="col" className="w-24 px-3 py-2.5 text-center whitespace-nowrap">
                                Category
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {initialRankings.map((row, idx) => {
                              const { displayName, masterTitle } =
                                getPlayerDisplayParts(
                                  row.name,
                                  athletes,
                                  row.title
                                );
                              return (
                              <tr
                                key={`init-${row.sNo}-${row.name}-${idx}`}
                                className="hover:bg-slate-50"
                              >
                                <td className="font-mono-tabular px-3 py-2 text-center font-bold text-[#0F2342]">
                                  {row.sNo ?? idx + 1}
                                </td>
                                <td className="px-3 py-2 font-semibold text-slate-900">
                                  <div className="flex items-center gap-1.5">
                                    {masterTitle && <TitleBadge title={masterTitle} />}
                                    <button
                                      type="button"
                                      onClick={() => onSelectAthlete(row.name, tournament.id)}
                                      className="text-left font-semibold text-slate-900 hover:text-[#0F2342] hover:underline"
                                    >
                                      {displayName}
                                    </button>
                                  </div>
                                </td>
                                <td className="font-mono-tabular px-3 py-2 text-center text-slate-700">
                                  {row.rating ?? '-'}
                                </td>
                                <td className="font-mono-tabular px-3 py-2 text-center text-slate-600">
                                  {row.fed ?? '-'}
                                </td>
                                <td className="px-3 py-2 text-center text-slate-700 whitespace-nowrap">
                                  {row.category ?? '-'}
                                </td>
                              </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : (
                    <div className="overflow-hidden rounded-md border border-slate-200">
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left text-xs sm:text-sm">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
                              <th scope="col" className="w-20 px-3 py-3">
                                No. Awal
                              </th>
                              <th scope="col" className="px-3 py-3">
                                Gelar
                              </th>
                              <th scope="col" className="px-3 py-3">
                                Nama Pemain
                              </th>
                              <th scope="col" className="px-3 py-3">
                                Club/Subdistrict
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {initialRankings.map((row, idx) => {
                              const { displayName, masterTitle } =
                                getPlayerDisplayParts(
                                  row.name,
                                  athletes,
                                  row.title
                                );
                              return (
                              <tr
                                key={`init-${idx}-${row.name}`}
                                className="hover:bg-slate-50"
                              >
                                <td className="font-mono-tabular px-3 py-2.5 font-bold text-[#0F2342]">
                                  #{row.sNo ?? idx + 1}
                                </td>
                                <td className="px-3 py-2.5">
                                  <TitleBadge
                                    title={masterTitle ?? row.title ?? 'Non-Gelar'}
                                  />
                                </td>
                                <td className="px-3 py-2.5 font-semibold text-slate-900">
                                  <button
                                    type="button"
                                    onClick={() => onSelectAthlete(row.name, tournament.id)}
                                    className="text-left font-semibold text-slate-900 hover:text-[#0F2342] hover:underline"
                                  >
                                    {displayName}
                                  </button>
                                </td>
                                <td className="px-3 py-2.5 text-xs text-slate-600">
                                  {row.club ?? '-'}
                                </td>
                              </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()
          ) : (
            (() => {
              const roundSelectMax = Math.max(
                tournament.rounds || 7,
                roundNumbers[roundNumbers.length - 1] ?? 0,
                12
              );
              const handleInlinePairingUpload = async (
                e: React.ChangeEvent<HTMLInputElement>
              ) => {
                const file = e.target.files?.[0];
                if (!file || !onUpdateTournament) return;
                const lower = file.name.toLowerCase();
                const targetRnd =
                  uploadTargetRound === 'auto' ? undefined : uploadTargetRound;

                try {
                  const result =
                    lower.endsWith('.xls') || lower.endsWith('.xlsx')
                      ? parsePairingsExcelBuffer(await file.arrayBuffer(), targetRnd)
                      : parsePairingsCsv(await file.text(), targetRnd);

                  if (result.pairings.length === 0) {
                    setPairingUploadFeedback({
                      type: 'error',
                      message:
                        result.errors[0] ||
                        'Tidak ada data pairing valid ditemukan dalam berkas tersebut.',
                    });
                    return;
                  }

                  const mergedPairings = mergeRoundPairings(
                    tournament.pairings,
                    result.pairings,
                    targetRnd !== undefined ? [targetRnd] : result.detectedRounds
                  );
                  const maxRoundInMerged = Math.max(
                    tournament.rounds || 1,
                    ...mergedPairings.map((p) => p.round)
                  );
                  const updatedTournament: Tournament = {
                    ...tournament,
                    rounds: maxRoundInMerged,
                    pairings: mergedPairings,
                  };
                  onUpdateTournament(updatedTournament);

                  const firstUploadedRound = result.detectedRounds[0] ?? targetRnd ?? 1;
                  setSelectedRound(firstUploadedRound);
                  setUploadTargetRound(firstUploadedRound + 1);
                  setPairingUploadFeedback({
                    type: 'success',
                    message: `Berhasil menyimpan ${result.pairings.length} meja untuk Babak ${result.detectedRounds.join(', ')} (${file.name}).`,
                  });
                } catch {
                  setPairingUploadFeedback({
                    type: 'error',
                    message: 'Gagal membaca berkas Excel/CSV pairing babak.',
                  });
                } finally {
                  e.target.value = '';
                }
              };

              const handleInlineDownloadTemplate = () => {
                const rnd =
                  typeof uploadTargetRound === 'number' ? uploadTargetRound : 1;
                downloadBinaryFile(
                  `template-pairing-babak-${rnd}-percasi-batam.xlsx`,
                  generateSamplePairingsExcelBytes(rnd),
                  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
                );
              };

              const handleDeleteRound = (rndToDelete: number) => {
                if (!onUpdateTournament) return;
                const remaining = tournament.pairings.filter(
                  (p) => p.round !== rndToDelete
                );
                onUpdateTournament({
                  ...tournament,
                  pairings: remaining,
                });
                const remainingRounds = Array.from(
                  new Set(remaining.map((p) => p.round))
                ).sort((a, b) => a - b);
                setSelectedRound(remainingRounds[0] ?? 'all');
                if (editingRoundNumber === rndToDelete) {
                  setEditingRoundNumber(null);
                  setDraftRoundRows([]);
                  setRoundEditError('');
                }
                setPairingUploadFeedback({
                  type: 'success',
                  message: `Pairing Babak ${rndToDelete} telah dihapus dan perubahan disimpan.`,
                });
              };

              const startEditingRound = (rndToEdit: number) => {
                const roundMatches = tournament.pairings
                  .filter((p) => p.round === rndToEdit)
                  .sort((a, b) => a.board - b.board);
                setDraftRoundRows(
                  roundMatches.map((m, idx) => {
                    const cleanWhite = stripTitleSuffix(m.whiteName ?? '').trim() || m.whiteName;
                    const cleanBlack = stripTitleSuffix(m.blackName ?? '').trim() || m.blackName;
                    return {
                      rowKey: `rnd-${rndToEdit}-board-${m.board}-${idx}`,
                      board: m.board,
                      originalWhiteName: cleanWhite,
                      whiteName: cleanWhite,
                      originalBlackName: cleanBlack,
                      blackName: cleanBlack,
                      result: m.result || '*',
                      source: m,
                    };
                  })
                );
                setEditingRoundNumber(rndToEdit);
                setRoundEditError('');
                setPairingUploadFeedback(null);
              };

              const handleUpdateRoundDraftRow = (
                rowKey: string,
                field: 'whiteName' | 'blackName' | 'result',
                value: string
              ) => {
                setDraftRoundRows((prev) =>
                  prev.map((row) =>
                    row.rowKey === rowKey ? { ...row, [field]: value } : row
                  )
                );
              };

              const handleSaveRoundEdit = (rndToSave: number) => {
                if (!onUpdateTournament) return;
                const invalidRow = draftRoundRows.find(
                  (r) => !r.whiteName.trim() || !r.blackName.trim()
                );
                if (invalidRow) {
                  setRoundEditError(
                    `Nama pemain Putih dan Hitam pada Meja ${invalidRow.board} wajib diisi (gunakan "BYE" jika kosong).`
                  );
                  return;
                }

                const renames: ParticipantRename[] = [];
                const updatedRoundPairings: RoundPairing[] = draftRoundRows.map(
                  (row) => {
                    const cleanWhite =
                      stripTitleSuffix(row.whiteName.trim()) || row.whiteName.trim();
                    const cleanBlack =
                      stripTitleSuffix(row.blackName.trim()) || row.blackName.trim();

                    if (
                      row.originalWhiteName &&
                      row.originalWhiteName.toUpperCase() !== 'BYE' &&
                      cleanWhite.toUpperCase() !== 'BYE' &&
                      row.originalWhiteName !== cleanWhite
                    ) {
                      renames.push({
                        fromName: row.originalWhiteName,
                        toName: cleanWhite,
                      });
                    }
                    if (
                      row.originalBlackName &&
                      row.originalBlackName.toUpperCase() !== 'BYE' &&
                      cleanBlack.toUpperCase() !== 'BYE' &&
                      row.originalBlackName !== cleanBlack
                    ) {
                      renames.push({
                        fromName: row.originalBlackName,
                        toName: cleanBlack,
                      });
                    }

                    return {
                      ...row.source,
                      whiteName: cleanWhite,
                      blackName: cleanBlack,
                      result: row.result.trim() || '*',
                    };
                  }
                );

                const nextPairings = mergeRoundPairings(
                  tournament.pairings,
                  updatedRoundPairings,
                  [rndToSave]
                );
                onUpdateTournament(
                  {
                    ...tournament,
                    pairings: nextPairings,
                  },
                  renames
                );
                setEditingRoundNumber(null);
                setDraftRoundRows([]);
                setRoundEditError('');
                setPairingUploadFeedback({
                  type: 'success',
                  message:
                    renames.length > 0
                      ? `Babak ${rndToSave} disimpan dan ${renames.length} perubahan nama peserta otomatis disinkronkan ke babak lain, klasemen akhir, & profil atlet.`
                      : `Perubahan Babak ${rndToSave} telah disimpan.`,
                });
              };

              return (
                <div className="space-y-4">
                  {isAdminMode && onUpdateTournament && (
                    <div className="rounded-md border border-amber-200 bg-amber-50/70 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-extrabold text-[#0F2342]">
                            Upload Pairing &amp; Hasil Babak (Excel / CSV)
                          </p>
                          <p className="text-[11px] text-slate-600">
                            Unggah berkas Excel (.xlsx/.xls) atau CSV dari Swiss-Manager untuk langsung menyimpan pairing dan hasil babak ini.
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={handleInlineDownloadTemplate}
                          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Unduh Template Excel</span>
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-2.5">
                        <label
                          htmlFor="inline-pairing-target-round"
                          className="text-xs font-semibold text-slate-700 whitespace-nowrap"
                        >
                          Target Babak:
                        </label>
                        <select
                          id="inline-pairing-target-round"
                          value={
                            uploadTargetRound === 'auto'
                              ? 'auto'
                              : String(uploadTargetRound)
                          }
                          onChange={(e) =>
                            setUploadTargetRound(
                              e.target.value === 'auto'
                                ? 'auto'
                                : Number(e.target.value)
                            )
                          }
                          className="h-9 rounded-md border border-slate-300 bg-white px-2.5 text-xs font-semibold text-[#0F2342] focus:border-[#0F2342] focus:outline-none"
                        >
                          {Array.from({ length: roundSelectMax }, (_, i) => i + 1).map(
                            (rnd) => (
                              <option key={rnd} value={rnd}>
                                Babak {rnd}
                              </option>
                            )
                          )}
                          <option value="auto">
                            Deteksi Otomatis dari File Excel
                          </option>
                        </select>

                        <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-md bg-[#0F2342] px-3.5 text-xs font-bold text-white hover:bg-[#173360] whitespace-nowrap">
                          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Pilih &amp; Simpan File Pairing/Hasil</span>
                          <input
                            type="file"
                            accept=".xlsx,.xls,.csv,.txt"
                            onChange={handleInlinePairingUpload}
                            className="sr-only"
                          />
                        </label>
                      </div>

                      {pairingUploadFeedback && (
                        <div
                          role={pairingUploadFeedback.type === 'error' ? 'alert' : 'status'}
                          className={`rounded-md border px-3 py-2 text-xs font-semibold ${
                            pairingUploadFeedback.type === 'error'
                              ? 'border-red-200 bg-red-50 text-[#B91C1C]'
                              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
                          }`}
                        >
                          {pairingUploadFeedback.message}
                        </div>
                      )}
                    </div>
                  )}

                  {roundNumbers.length === 0 ? (
                    <div className="rounded-md border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
                      Data pairing babak per babak belum tersedia untuk turnamen ini.
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
                        <div className="flex items-center gap-3">
                          <label
                            htmlFor="pairing-round-select"
                            className="text-xs font-bold text-[#0F2342] whitespace-nowrap"
                          >
                            Pilih Babak
                          </label>
                          <select
                            id="pairing-round-select"
                            aria-label="Pilih babak pertandingan"
                            value={effectiveRound === 'all' ? 'all' : String(effectiveRound)}
                            onChange={(e) => {
                              const val = e.target.value;
                              setSelectedRound(val === 'all' ? 'all' : Number(val));
                            }}
                            className="h-9 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-[#0F2342] focus:border-[#0F2342] focus:outline-none"
                          >
                            {roundNumbers.map((rnd) => (
                              <option key={rnd} value={rnd}>
                                Babak {rnd}
                              </option>
                            ))}
                            <option value="all">
                              Semua Babak ({roundNumbers.length} Babak)
                            </option>
                          </select>
                        </div>
                        <p className="font-mono-tabular text-xs font-medium text-slate-600">
                          {effectiveRound === 'all'
                            ? `Menampilkan seluruh ${roundNumbers.length} babak (${tournament.pairings.length} meja)`
                            : `Babak ${effectiveRound} dari ${roundNumbers.length} · ${
                                tournament.pairings.filter((p) => p.round === effectiveRound)
                                  .length
                              } meja`}
                        </p>
                      </div>

                      {visibleRoundNumbers.map((rnd) => {
                        const matches = tournament.pairings.filter(
                          (p) => p.round === rnd
                        );
                        const isEditingThisRound =
                          isAdminMode &&
                          Boolean(onUpdateTournament) &&
                          editingRoundNumber === rnd;
                        const hasDetailedCols = matches.some(
                          (m) =>
                            m.whiteSeed !== undefined ||
                            m.blackSeed !== undefined ||
                            m.whitePoints !== undefined ||
                            m.blackPoints !== undefined
                        );
                        const RESULT_PRESETS = [
                          '1 - 0',
                          '0 - 1',
                          '½ - ½',
                          '1F - 0F',
                          '0F - 1F',
                          '0F - 0F',
                          '*',
                        ];
                        const roundWoCount = matches.filter(
                          (m) => getPairingResultMeta(m).kind === 'wo'
                        ).length;
                        const roundByeCount = matches.filter(
                          (m) => getPairingResultMeta(m).kind === 'bye'
                        ).length;
                        return (
                          <div
                            key={rnd}
                            className="overflow-hidden rounded-md border border-slate-200"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-[#0F2342]">
                              <div className="flex flex-wrap items-center gap-2">
                                <span>Babak {rnd}</span>
                                {roundWoCount > 0 && (
                                  <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                    WO: {roundWoCount}
                                  </span>
                                )}
                                {roundByeCount > 0 && (
                                  <span className="rounded border border-sky-200 bg-sky-50 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">
                                    BYE: {roundByeCount}
                                  </span>
                                )}
                              </div>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  data-testid={`round-${rnd}-export-pdf-btn`}
                                  onClick={() => handleDownloadExport(`round:${rnd}`, 'pdf')}
                                  className="inline-flex h-7 items-center gap-1 rounded border border-red-200 bg-white px-2 text-[11px] font-semibold text-[#B91C1C] hover:bg-red-50"
                                >
                                  <Download className="h-3 w-3" aria-hidden="true" />
                                  <span>PDF</span>
                                </button>
                                <button
                                  type="button"
                                  data-testid={`round-${rnd}-export-doc-btn`}
                                  onClick={() => handleDownloadExport(`round:${rnd}`, 'doc')}
                                  className="inline-flex h-7 items-center gap-1 rounded border border-slate-300 bg-white px-2 text-[11px] font-semibold text-[#0F2342] hover:bg-slate-100"
                                >
                                  <Download className="h-3 w-3" aria-hidden="true" />
                                  <span>.doc</span>
                                </button>
                                <button
                                  type="button"
                                  data-testid={`round-${rnd}-export-xlsx-btn`}
                                  onClick={() => handleDownloadExport(`round:${rnd}`, 'xlsx')}
                                  className="inline-flex h-7 items-center gap-1 rounded border border-emerald-200 bg-white px-2 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-50"
                                >
                                  <Download className="h-3 w-3" aria-hidden="true" />
                                  <span>.xlsx</span>
                                </button>
                                {isAdminMode && onUpdateTournament && (
                                  <>
                                    {isEditingThisRound ? (
                                      <>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingRoundNumber(null);
                                            setDraftRoundRows([]);
                                            setRoundEditError('');
                                          }}
                                          className="inline-flex h-7 items-center rounded border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                                        >
                                          Batal
                                        </button>
                                        <button
                                          type="button"
                                          data-testid={`save-round-${rnd}-btn`}
                                          onClick={() => handleSaveRoundEdit(rnd)}
                                          className="inline-flex h-7 items-center gap-1 rounded bg-[#0F2342] px-2.5 text-[11px] font-bold text-white hover:bg-[#173360]"
                                        >
                                          <Check className="h-3 w-3" aria-hidden="true" />
                                          <span>Simpan Babak {rnd}</span>
                                        </button>
                                      </>
                                    ) : (
                                      <button
                                        type="button"
                                        data-testid={`edit-round-${rnd}-btn`}
                                        onClick={() => startEditingRound(rnd)}
                                        className="inline-flex h-7 items-center gap-1 rounded border border-[#0F2342] bg-white px-2 text-[11px] font-semibold text-[#0F2342] hover:bg-slate-100"
                                      >
                                        <Pencil className="h-3 w-3" aria-hidden="true" />
                                        <span>Edit Babak {rnd}</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteRound(rnd)}
                                      className="inline-flex h-7 items-center gap-1 rounded border border-red-200 bg-white px-2 text-[11px] font-semibold text-[#B91C1C] hover:bg-red-50"
                                    >
                                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                                      <span>Hapus Babak {rnd}</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            </div>
                            {isEditingThisRound && (
                              <div className="border-b border-amber-200 bg-amber-50/70 px-4 py-2 text-[11px] text-amber-950">
                                Mengubah nama peserta di Babak {rnd} akan otomatis memperbarui nama peserta di babak lain, klasemen akhir, peringkat awal, dan profil atlet.
                                {roundEditError && (
                                  <p className="mt-1 font-bold text-[#B91C1C]">
                                    {roundEditError}
                                  </p>
                                )}
                              </div>
                            )}
                    {hasDetailedCols ? (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[760px] table-fixed border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600">
                              <th scope="col" className="w-11 px-2 py-2 text-center whitespace-nowrap">
                                Bo.
                              </th>
                              <th scope="col" className="w-14 px-2 py-2 text-center whitespace-nowrap">
                                S. No.
                              </th>
                              <th scope="col" className="px-3 py-2">
                                Putih
                              </th>
                              <th scope="col" className="w-11 px-2 py-2 text-center whitespace-nowrap">
                                Pts
                              </th>
                              <th scope="col" className="w-36 px-2 py-2 text-center whitespace-nowrap">
                                Res.
                              </th>
                              <th scope="col" className="w-11 px-2 py-2 text-center whitespace-nowrap">
                                Pts
                              </th>
                              <th scope="col" className="px-3 py-2">
                                Hitam
                              </th>
                              <th scope="col" className="w-14 px-2 py-2 text-center whitespace-nowrap">
                                S. No.
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100">
                            {isEditingThisRound
                              ? draftRoundRows.map((row) => (
                                  <tr key={row.rowKey} className="bg-white">
                                    <td className="font-mono-tabular px-2 py-1.5 text-center font-semibold text-slate-500">
                                      {row.board}
                                    </td>
                                    <td className="font-mono-tabular px-2 py-1.5 text-center text-slate-600">
                                      {row.source.whiteSeed ?? '-'}
                                    </td>
                                    <td className="px-2 py-1.5">
                                      <input
                                        type="text"
                                        data-testid={`round-${rnd}-board-${row.board}-white-input`}
                                        value={row.whiteName}
                                        onChange={(e) =>
                                          handleUpdateRoundDraftRow(
                                            row.rowKey,
                                            'whiteName',
                                            e.target.value
                                          )
                                        }
                                        aria-label={`Putih Babak ${rnd} Meja ${row.board}`}
                                        className="h-8 w-full rounded border border-slate-300 px-2 text-xs font-semibold text-slate-900 focus:border-[#0F2342] focus:outline-none"
                                      />
                                    </td>
                                    <td className="font-mono-tabular px-2 py-1.5 text-center text-slate-700">
                                      {row.source.whitePoints ?? '-'}
                                    </td>
                                    <td className="px-1.5 py-1.5 text-center">
                                      <select
                                        value={row.result}
                                        onChange={(e) =>
                                          handleUpdateRoundDraftRow(
                                            row.rowKey,
                                            'result',
                                            e.target.value
                                          )
                                        }
                                        aria-label={`Hasil Babak ${rnd} Meja ${row.board}`}
                                        className="font-mono-tabular h-8 w-full rounded border border-slate-300 bg-white px-1 text-center text-xs font-bold text-[#0F2342] focus:border-[#0F2342] focus:outline-none"
                                      >
                                        {!RESULT_PRESETS.includes(row.result) && (
                                          <option value={row.result}>{row.result}</option>
                                        )}
                                        {RESULT_PRESETS.map((opt) => (
                                          <option key={opt} value={opt}>
                                            {opt === '*' ? 'Berlangsung (*)' : opt}
                                          </option>
                                        ))}
                                      </select>
                                    </td>
                                    <td className="font-mono-tabular px-2 py-1.5 text-center text-slate-700">
                                      {row.source.blackPoints ?? '-'}
                                    </td>
                                    <td className="px-2 py-1.5">
                                      <input
                                        type="text"
                                        data-testid={`round-${rnd}-board-${row.board}-black-input`}
                                        value={row.blackName}
                                        onChange={(e) =>
                                          handleUpdateRoundDraftRow(
                                            row.rowKey,
                                            'blackName',
                                            e.target.value
                                          )
                                        }
                                        aria-label={`Hitam Babak ${rnd} Meja ${row.board}`}
                                        className="h-8 w-full rounded border border-slate-300 px-2 text-xs font-semibold text-slate-900 focus:border-[#0F2342] focus:outline-none"
                                      />
                                    </td>
                                    <td className="font-mono-tabular px-2 py-1.5 text-center text-slate-600">
                                      {row.source.blackSeed ?? '-'}
                                    </td>
                                  </tr>
                                ))
                              : matches.map((m) => {
                              const whiteParts = getPlayerDisplayParts(
                                m.whiteName,
                                athletes,
                                m.whiteTitle
                              );
                              const blackParts = getPlayerDisplayParts(
                                m.blackName,
                                athletes,
                                m.blackTitle
                              );
                              const whiteIsBye = isByeParticipantName(m.whiteName);
                              const blackIsBye = isByeParticipantName(m.blackName);
                              const resultMeta = getPairingResultMeta(m);
                              return (
                              <tr key={`${rnd}-${m.board}`} className="hover:bg-slate-50">
                                <td className="font-mono-tabular px-2.5 py-2 text-center font-semibold text-slate-500">
                                  {m.board}
                                </td>
                                <td className="font-mono-tabular px-2.5 py-2 text-center text-slate-600">
                                  {m.whiteSeed ?? '-'}
                                </td>
                                <td className="px-3 py-2 font-semibold text-slate-900">
                                  {whiteIsBye ? (
                                    <span className="inline-flex items-center rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-800">
                                      BYE
                                    </span>
                                  ) : (
                                    <div className="flex items-center gap-1.5">
                                      {whiteParts.masterTitle && (
                                        <TitleBadge title={whiteParts.masterTitle} />
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => onSelectAthlete(m.whiteName, tournament.id)}
                                        className="text-left font-semibold text-slate-900 hover:text-[#0F2342] hover:underline"
                                      >
                                        {whiteParts.displayName}
                                      </button>
                                    </div>
                                  )}
                                </td>
                                <td className="font-mono-tabular px-2.5 py-2 text-center text-slate-700">
                                  {m.whitePoints ?? '-'}
                                </td>
                                <td className="font-mono-tabular px-2 py-2 text-center font-bold text-[#0F2342]">
                                  <span className="whitespace-nowrap">{m.result === '*' ? 'Berlangsung' : m.result}</span>
                                  {resultMeta.kind === 'wo' && (
                                    <span className="mt-0.5 block font-sans text-[10px] font-bold leading-tight text-amber-700">
                                      {resultMeta.winnerSide === 'Putih' ? (
                                        <>
                                          <span className="block">Putih Menang WO</span>
                                          <span className="block font-semibold text-amber-600/90">Hitam Kalah WO</span>
                                        </>
                                      ) : resultMeta.winnerSide === 'Hitam' ? (
                                        <>
                                          <span className="block font-semibold text-amber-600/90">Putih Kalah WO</span>
                                          <span className="block">Hitam Menang WO</span>
                                        </>
                                      ) : (
                                        'Kalah WO (Ganda)'
                                      )}
                                    </span>
                                  )}
                                  {resultMeta.kind === 'bye' && (
                                    <span className="mt-0.5 block font-sans text-[10px] font-bold leading-tight text-sky-700">
                                      {resultMeta.shortLabel}
                                    </span>
                                  )}
                                </td>
                                <td className="font-mono-tabular px-2.5 py-2 text-center text-slate-700">
                                  {m.blackPoints ?? '-'}
                                </td>
                                <td className="px-3 py-2 font-semibold text-slate-900">
                                  {blackIsBye ? (
                                    <span className="inline-flex items-center rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-800">
                                      BYE
                                    </span>
                                  ) : (
                                    <div className="flex items-center gap-1.5">
                                      {blackParts.masterTitle && (
                                        <TitleBadge title={blackParts.masterTitle} />
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => onSelectAthlete(m.blackName, tournament.id)}
                                        className="text-left font-semibold text-slate-900 hover:text-[#0F2342] hover:underline"
                                      >
                                        {blackParts.displayName}
                                      </button>
                                    </div>
                                  )}
                                </td>
                                <td className="font-mono-tabular px-2.5 py-2 text-center text-slate-600">
                                  {m.blackSeed ?? '-'}
                                </td>
                              </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 text-slate-500">
                            <th scope="col" className="px-3 py-2 w-14">
                              Meja
                            </th>
                            <th scope="col" className="px-3 py-2">
                              Buah Putih
                            </th>
                            <th scope="col" className="px-3 py-2 text-center w-36">
                              Hasil
                            </th>
                            <th scope="col" className="px-3 py-2 text-right">
                              Buah Hitam
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {isEditingThisRound
                            ? draftRoundRows.map((row) => (
                                <tr key={row.rowKey} className="bg-white">
                                  <td className="font-mono-tabular px-3 py-2 font-semibold text-slate-500">
                                    {row.board}
                                  </td>
                                  <td className="px-2 py-1.5">
                                    <input
                                      type="text"
                                      data-testid={`round-${rnd}-board-${row.board}-white-input`}
                                      value={row.whiteName}
                                      onChange={(e) =>
                                        handleUpdateRoundDraftRow(
                                          row.rowKey,
                                          'whiteName',
                                          e.target.value
                                        )
                                      }
                                      aria-label={`Putih Babak ${rnd} Meja ${row.board}`}
                                      className="h-8 w-full rounded border border-slate-300 px-2 text-xs font-semibold text-slate-900 focus:border-[#0F2342] focus:outline-none"
                                    />
                                  </td>
                                  <td className="px-2 py-1.5 text-center">
                                    <select
                                      value={row.result}
                                      onChange={(e) =>
                                        handleUpdateRoundDraftRow(
                                          row.rowKey,
                                          'result',
                                          e.target.value
                                        )
                                      }
                                      aria-label={`Hasil Babak ${rnd} Meja ${row.board}`}
                                      className="font-mono-tabular h-8 w-full rounded border border-slate-300 bg-white px-1 text-center text-xs font-bold text-[#0F2342] focus:border-[#0F2342] focus:outline-none"
                                    >
                                      {!RESULT_PRESETS.includes(row.result) && (
                                        <option value={row.result}>{row.result}</option>
                                      )}
                                      {RESULT_PRESETS.map((opt) => (
                                        <option key={opt} value={opt}>
                                          {opt === '*' ? 'Berlangsung (*)' : opt}
                                        </option>
                                      ))}
                                    </select>
                                  </td>
                                  <td className="px-2 py-1.5">
                                    <input
                                      type="text"
                                      data-testid={`round-${rnd}-board-${row.board}-black-input`}
                                      value={row.blackName}
                                      onChange={(e) =>
                                        handleUpdateRoundDraftRow(
                                          row.rowKey,
                                          'blackName',
                                          e.target.value
                                        )
                                      }
                                      aria-label={`Hitam Babak ${rnd} Meja ${row.board}`}
                                      className="h-8 w-full rounded border border-slate-300 px-2 text-right text-xs font-semibold text-slate-900 focus:border-[#0F2342] focus:outline-none"
                                    />
                                  </td>
                                </tr>
                              ))
                            : matches.map((m) => {
                            const whiteParts = getPlayerDisplayParts(
                              m.whiteName,
                              athletes,
                              m.whiteTitle
                            );
                            const blackParts = getPlayerDisplayParts(
                              m.blackName,
                              athletes,
                              m.blackTitle
                            );
                            const whiteIsBye = isByeParticipantName(m.whiteName);
                            const blackIsBye = isByeParticipantName(m.blackName);
                            const resultMeta = getPairingResultMeta(m);
                            return (
                            <tr key={`${rnd}-${m.board}`}>
                              <td className="font-mono-tabular px-3 py-2.5 font-semibold text-slate-500">
                                {m.board}
                              </td>
                              <td className="px-3 py-2.5 font-semibold text-slate-900">
                                {whiteIsBye ? (
                                  <span className="inline-flex items-center rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-800">
                                    BYE
                                  </span>
                                ) : (
                                  <div className="flex items-center gap-1.5">
                                    {whiteParts.masterTitle && (
                                      <TitleBadge title={whiteParts.masterTitle} />
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => onSelectAthlete(m.whiteName, tournament.id)}
                                      className="text-left font-semibold text-slate-900 hover:text-[#0F2342] hover:underline"
                                    >
                                      {whiteParts.displayName}
                                    </button>
                                  </div>
                                )}
                              </td>
                              <td className="font-mono-tabular px-3 py-2.5 text-center font-bold text-[#0F2342]">
                                <span className="whitespace-nowrap">{m.result === '*' ? 'Berlangsung' : m.result}</span>
                                {resultMeta.kind === 'wo' && (
                                  <span className="mt-0.5 block font-sans text-[10px] font-bold leading-tight text-amber-700">
                                    {resultMeta.winnerSide === 'Putih' ? (
                                      <>
                                        <span className="block">Putih Menang WO</span>
                                        <span className="block font-semibold text-amber-600/90">Hitam Kalah WO</span>
                                      </>
                                    ) : resultMeta.winnerSide === 'Hitam' ? (
                                      <>
                                        <span className="block font-semibold text-amber-600/90">Putih Kalah WO</span>
                                        <span className="block">Hitam Menang WO</span>
                                      </>
                                    ) : (
                                      'Kalah WO (Ganda)'
                                    )}
                                  </span>
                                )}
                                {resultMeta.kind === 'bye' && (
                                  <span className="mt-0.5 block font-sans text-[10px] font-bold leading-tight text-sky-700">
                                    {resultMeta.shortLabel}
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2.5 text-right font-semibold text-slate-900">
                                {blackIsBye ? (
                                  <span className="inline-flex items-center rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-bold text-sky-800">
                                    BYE
                                  </span>
                                ) : (
                                  <div className="inline-flex items-center justify-end gap-1.5">
                                    {blackParts.masterTitle && (
                                      <TitleBadge title={blackParts.masterTitle} />
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => onSelectAthlete(m.blackName, tournament.id)}
                                      className="text-right font-semibold text-slate-900 hover:text-[#0F2342] hover:underline"
                                    >
                                      {blackParts.displayName}
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                );
              })}
                    </>
                  )}
                </div>
              );
            })()
          )}
        </div>
      </div>
    </div>
  );
}
