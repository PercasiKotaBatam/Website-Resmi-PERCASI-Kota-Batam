import {
  ArrowLeft,
  Calendar,
  Check,
  Copy,
  Edit3,
  MapPin,
  QrCode,
  ShieldCheck,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Athlete } from '../types/chess';
import {
  buildAthleteDetailProfile,
  buildAthleteShareUrl,
  filterAthleteMatchRecords,
  formatAthleteBirthDisplay,
  formatAthleteLocation,
  formatRatingDelta,
  getAthleteMatchFilterOptions,
  getPlayerDisplayParts,
  type AthleteMatchCategoryFilter,
  type ColorWdlStats,
} from '../utils/portalLogic';
import type { Tournament } from '../types/chess';
import { AthleteAvatar } from './AthleteAvatar';
import { TitleBadge } from './TitleBadge';

interface AthleteDetailViewProps {
  athleteIdentifier: string;
  athletes: Athlete[];
  tournaments: Tournament[];
  isAdminMode: boolean;
  backLabel: string;
  onBack: () => void;
  onSelectAthlete: (identifier: string) => void;
  onEditMember: (athlete: Athlete) => void;
  onDeleteMember?: (athlete: Athlete) => void;
  onSelectTournament: (tournamentId: string) => void;
}

function ColorBreakdownPanel({
  label,
  isWhite,
  stats,
}: {
  label: string;
  isWhite: boolean;
  stats: ColorWdlStats;
}) {
  const winPct = stats.games > 0 ? (stats.wins / stats.games) * 100 : 0;
  const drawPct = stats.games > 0 ? (stats.draws / stats.games) * 100 : 0;
  const lossPct = stats.games > 0 ? (stats.losses / stats.games) * 100 : 0;

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className={`inline-block h-4 w-4 rounded-xs border ${
              isWhite
                ? 'border-slate-400 bg-white'
                : 'border-slate-900 bg-[#0F2342]'
            }`}
          />
          <h3 className="text-base font-bold text-[#0F2342]">{label}</h3>
        </div>
        <p className="font-mono-tabular text-xs font-semibold text-slate-600">
          {stats.games} Game · Skor {stats.points} ({stats.scoreRate}%)
        </p>
      </div>

      {/* Proportion Bar */}
      <div
        className="mt-4 flex h-2.5 w-full overflow-hidden rounded-xs bg-slate-100"
        aria-label={`Distribusi hasil ${label}: ${stats.wins} menang, ${stats.draws} remis, ${stats.losses} kalah`}
      >
        {stats.games > 0 && (
          <>
            {winPct > 0 && (
              <div
                style={{ width: `${winPct}%` }}
                className="bg-emerald-600"
              />
            )}
            {drawPct > 0 && (
              <div
                style={{ width: `${drawPct}%` }}
                className="bg-slate-400"
              />
            )}
            {lossPct > 0 && (
              <div
                style={{ width: `${lossPct}%` }}
                className="bg-[#B91C1C]"
              />
            )}
          </>
        )}
      </div>

      <div className="mt-4 grid grid-cols-4 divide-x divide-slate-200 border-t border-slate-100 pt-4 text-center">
        <div>
          <p className="text-[11px] font-medium text-slate-500">Game</p>
          <p className="font-mono-tabular mt-1 text-xl font-extrabold text-[#0F2342]">
            {stats.games}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500">Menang</p>
          <p className="font-mono-tabular mt-1 text-xl font-extrabold text-emerald-700">
            {stats.wins}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500">Remis</p>
          <p className="font-mono-tabular mt-1 text-xl font-extrabold text-slate-500">
            {stats.draws}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-medium text-slate-500">Kalah</p>
          <p className="font-mono-tabular mt-1 text-xl font-extrabold text-[#B91C1C]">
            {stats.losses}
          </p>
        </div>
      </div>
    </div>
  );
}

export function AthleteDetailView({
  athleteIdentifier,
  athletes,
  tournaments,
  isAdminMode,
  backLabel,
  onBack,
  onSelectAthlete,
  onEditMember,
  onDeleteMember,
  onSelectTournament,
}: AthleteDetailViewProps) {
  const [matchFilter, setMatchFilter] =
    useState<AthleteMatchCategoryFilter>('Semua');
  const [tournamentFilter, setTournamentFilter] = useState<string>('all');
  const [roundFilter, setRoundFilter] = useState<number | 'all'>('all');
  const [copiedLink, setCopiedLink] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const shareInputRef = useRef<HTMLInputElement | null>(null);

  const profile = useMemo(
    () => buildAthleteDetailProfile(athleteIdentifier, athletes, tournaments),
    [athleteIdentifier, athletes, tournaments]
  );

  useEffect(() => {
    setCopiedLink(false);
    setMatchFilter('Semua');
    setTournamentFilter('all');
    setRoundFilter('all');
    setConfirmDeleteOpen(false);
  }, [athleteIdentifier]);

  const shareUrl = useMemo(
    () =>
      buildAthleteShareUrl(
        profile.registeredAthlete?.id ?? profile.fullName,
        athletes
      ),
    [profile.registeredAthlete?.id, profile.fullName, athletes]
  );

  const handleCopyShareUrl = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else if (shareInputRef.current) {
        shareInputRef.current.focus();
        shareInputRef.current.select();
        document.execCommand('copy');
      }
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      if (shareInputRef.current) {
        shareInputRef.current.focus();
        shareInputRef.current.select();
      }
    }
  };

  const matchFilterOptions = useMemo(
    () => getAthleteMatchFilterOptions(profile.matches, tournamentFilter),
    [profile.matches, tournamentFilter]
  );

  const effectiveRoundFilter: number | 'all' =
    roundFilter === 'all' || matchFilterOptions.rounds.includes(roundFilter)
      ? roundFilter
      : 'all';

  const matchesInScopedRoundAndTournament = useMemo(
    () =>
      filterAthleteMatchRecords(profile.matches, {
        category: 'Semua',
        tournamentId: tournamentFilter,
        round: effectiveRoundFilter,
      }),
    [profile.matches, tournamentFilter, effectiveRoundFilter]
  );

  const filteredMatches = useMemo(
    () =>
      filterAthleteMatchRecords(profile.matches, {
        category: matchFilter,
        tournamentId: tournamentFilter,
        round: effectiveRoundFilter,
      }),
    [profile.matches, matchFilter, tournamentFilter, effectiveRoundFilter]
  );

  const playedMatchesCount = useMemo(
    () =>
      matchesInScopedRoundAndTournament.filter((m) => !m.isForfeit && !m.isBye)
        .length,
    [matchesInScopedRoundAndTournament]
  );
  const woMatchesCount = useMemo(
    () =>
      matchesInScopedRoundAndTournament.filter((m) => m.isForfeit && !m.isBye)
        .length,
    [matchesInScopedRoundAndTournament]
  );
  const byeMatchesCount = useMemo(
    () => matchesInScopedRoundAndTournament.filter((m) => m.isBye).length,
    [matchesInScopedRoundAndTournament]
  );
  const whiteMatchesCount = useMemo(
    () =>
      matchesInScopedRoundAndTournament.filter((m) => m.color === 'Putih')
        .length,
    [matchesInScopedRoundAndTournament]
  );
  const blackMatchesCount = useMemo(
    () =>
      matchesInScopedRoundAndTournament.filter((m) => m.color === 'Hitam')
        .length,
    [matchesInScopedRoundAndTournament]
  );

  const totalPct = (count: number) =>
    profile.totalStats.games > 0
      ? `${Math.round((count / profile.totalStats.games) * 1000) / 10}%`
      : '0%';

  const isPengurusOnly = profile.federationStatus === 'Pengurus';
  const hideTournamentStats =
    isPengurusOnly &&
    profile.matches.length === 0 &&
    profile.standingsRecords.length === 0;

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex h-10 items-center gap-2 rounded-md border border-slate-300 bg-white px-4 text-xs font-bold text-[#0F2342] transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>{backLabel}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {isAdminMode && profile.registeredAthlete && (
            <>
              <button
                type="button"
                onClick={() => onEditMember(profile.registeredAthlete!)}
                className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#0F2342] px-4 text-xs font-bold text-white transition-colors hover:bg-[#173360] whitespace-nowrap shrink-0"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {isPengurusOnly ? 'Edit Profil Pengurus' : 'Edit Profil Atlet'}
                </span>
              </button>
              {onDeleteMember && (
                <button
                  type="button"
                  data-testid="detail-delete-member-btn"
                  onClick={() => setConfirmDeleteOpen(true)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-4 text-xs font-bold text-[#B91C1C] transition-colors hover:bg-red-100 whitespace-nowrap shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Hapus Anggota</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {confirmDeleteOpen && profile.registeredAthlete && onDeleteMember && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setConfirmDeleteOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="detail-delete-member-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-lg border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3
                id="detail-delete-member-title"
                className="text-base font-extrabold text-[#0F2342]"
              >
                Hapus Anggota?
              </h3>
              <button
                type="button"
                aria-label="Tutup dialog konfirmasi hapus"
                onClick={() => setConfirmDeleteOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="space-y-3 p-5 text-sm text-slate-700">
              <p>
                Apakah Anda yakin ingin menghapus{' '}
                <strong className="text-slate-900">
                  {profile.registeredAthlete.fullName}
                </strong>{' '}
                dari daftar keanggotaan PERCASI Kota Batam?
              </p>
              <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(false)}
                  className="inline-flex h-10 items-center rounded-md border border-slate-300 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onDeleteMember(profile.registeredAthlete!);
                    setConfirmDeleteOpen(false);
                  }}
                  className="inline-flex h-10 items-center gap-1.5 rounded-md bg-[#B91C1C] px-4 text-xs font-bold text-white hover:bg-red-800"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ya, Hapus Anggota</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Athlete Identity Header */}
      <section
        aria-labelledby="athlete-detail-heading"
        className="rounded-lg border border-slate-200 bg-white p-6"
      >
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <AthleteAvatar
              name={profile.fullName}
              photoUrl={profile.photoUrl}
              size="lg"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <TitleBadge title={profile.title} variant="player" />
                {profile.coachTitle && (
                  <TitleBadge title={profile.coachTitle} variant="coach" />
                )}
                {profile.arbiterTitle && (
                  <TitleBadge title={profile.arbiterTitle} variant="arbiter" />
                )}
                {!hideTournamentStats && (
                  <span className="font-semibold text-slate-700">
                    {profile.category}
                  </span>
                )}
                {profile.federationStatus && (
                  <span
                    className={`rounded px-1.5 py-0.5 text-[11px] font-semibold ${
                      isPengurusOnly
                        ? 'border border-amber-200 bg-amber-50 text-amber-800'
                        : 'bg-emerald-50 text-emerald-700'
                    }`}
                  >
                    {profile.federationStatus}
                  </span>
                )}
                {profile.fed && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="font-mono-tabular font-semibold">
                      FED {profile.fed}
                    </span>
                  </>
                )}
              </div>

              <h1
                id="athlete-detail-heading"
                className="mt-2 text-2xl font-extrabold tracking-tight text-[#0F2342] sm:text-3xl"
              >
                {profile.fullName}
              </h1>

              {profile.committeeRole && (
                <div
                  data-testid="athlete-committee-role"
                  className="mt-2 inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-[#0F2342]"
                >
                  <ShieldCheck
                    className="h-3.5 w-3.5 shrink-0 text-amber-700"
                    aria-hidden="true"
                  />
                  <span>{profile.committeeRole}</span>
                </div>
              )}

              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span>
                    {formatAthleteLocation({
                      club: profile.club,
                      city: profile.city,
                      district: profile.district,
                    })}
                  </span>
                </span>
                <span>
                  Asal Kota:{' '}
                  <strong className="text-slate-900">
                    {profile.city || 'Kota Batam'}
                  </strong>
                </span>
                <span className="font-mono-tabular">
                  Tanggal Lahir:{' '}
                  <strong className="text-slate-900">
                    {formatAthleteBirthDisplay(profile.birthDate, profile.birthYear)}
                  </strong>
                </span>
                <span className="font-mono-tabular">
                  Umur:{' '}
                  <strong className="text-slate-900">
                    {profile.age !== null && profile.age !== undefined
                      ? `${profile.age} tahun`
                      : '-'}
                  </strong>
                </span>
                {!hideTournamentStats && profile.seedNumber !== undefined && (
                  <span className="font-mono-tabular">
                    Seed Turnamen:{' '}
                    <strong className="text-slate-900">#{profile.seedNumber}</strong>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Ratings Summary (hidden only for Pengurus without tournament activity) */}
          {!hideTournamentStats &&
            (profile.ratings ? (
              <div className="grid grid-cols-3 divide-x divide-slate-200 rounded-md border border-slate-200 bg-slate-50 py-3.5 text-center lg:w-80 shrink-0">
                <div className="px-3">
                  <p className="text-[11px] font-semibold text-slate-500">Standard</p>
                  <p className="font-mono-tabular mt-1 text-xl font-extrabold text-[#0F2342]">
                    {profile.ratings.standard > 0 ? profile.ratings.standard : '-'}
                  </p>
                </div>
                <div className="px-3">
                  <p className="text-[11px] font-semibold text-slate-500">Rapid</p>
                  <p className="font-mono-tabular mt-1 text-xl font-extrabold text-[#0F2342]">
                    {profile.ratings.rapid > 0 ? profile.ratings.rapid : '-'}
                  </p>
                </div>
                <div className="px-3">
                  <p className="text-[11px] font-semibold text-slate-500">Blitz</p>
                  <p className="font-mono-tabular mt-1 text-xl font-extrabold text-[#0F2342]">
                    {profile.ratings.blitz > 0 ? profile.ratings.blitz : '-'}
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 divide-x divide-slate-200 rounded-md border border-slate-200 bg-slate-50 py-3.5 text-center lg:w-64 shrink-0">
                <div className="px-4">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Rating Turnamen
                  </p>
                  <p className="font-mono-tabular mt-1 text-xl font-extrabold text-[#0F2342]">
                    {profile.tournamentRating ?? '-'}
                  </p>
                </div>
                <div className="px-4">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Skor Total
                  </p>
                  <p className="font-mono-tabular mt-1 text-xl font-extrabold text-[#0F2342]">
                    {profile.totalStats.points}
                  </p>
                </div>
              </div>
            ))}
        </div>

        <p className="mt-5 border-t border-slate-100 pt-4 text-sm leading-relaxed text-slate-600">
          {profile.bio}
        </p>

        {/* Shareable Profile URL for Member Card & QR Code */}
        <div
          data-testid="athlete-qr-share-box"
          className="mt-4 flex flex-col gap-3 rounded-md border border-slate-200 bg-slate-50 p-3.5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="min-w-0 flex-1">
            <label
              htmlFor="athlete-share-url"
              className="flex items-center gap-1.5 text-xs font-bold text-[#0F2342]"
            >
              <QrCode className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
              <span>Tautan Halaman Atlet (QR Code &amp; Kartu Anggota)</span>
            </label>
            <input
              id="athlete-share-url"
              ref={shareInputRef}
              type="text"
              readOnly
              value={shareUrl}
              onClick={(e) => e.currentTarget.select()}
              className="font-mono-tabular mt-1.5 h-9 w-full rounded border border-slate-300 bg-white px-2.5 text-xs text-slate-700 focus:border-[#0F2342] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleCopyShareUrl}
            className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-md border border-[#0F2342] bg-white px-3.5 text-xs font-bold text-[#0F2342] transition-colors hover:bg-[#0F2342] hover:text-white whitespace-nowrap sm:mt-5"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span>Tautan Disalin</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Salin Link QR</span>
              </>
            )}
          </button>
        </div>
      </section>

      {/* Main Statistics: Total & Color Breakdown */}
      {!hideTournamentStats && (
        <>
          <section aria-labelledby="athlete-stats-heading" className="space-y-5">
        <div className="border-b border-slate-200 pb-3">
          <h2
            id="athlete-stats-heading"
            className="text-xl font-bold tracking-tight text-[#0F2342]"
          >
            Statistik Pertandingan &amp; Performa Warna Buah
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Menghitung partai yang benar-benar dimainkan sebagai buah Putih maupun
            Hitam (kemenangan/kekalahan WO dan kemenangan BYE dipisahkan pada panel tersendiri).
          </p>
        </div>

        {/* 4-column Total KPI Strip */}
        <div
          data-testid="total-stats-strip"
          className="grid grid-cols-2 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0"
        >
          <div className="p-5">
            <p className="text-xs font-semibold text-slate-500">
              Total Game Dimainkan
            </p>
            <p
              data-testid="played-games-count"
              className="font-mono-tabular mt-1.5 text-3xl font-extrabold text-[#0F2342]"
            >
              {profile.totalStats.games}
            </p>
            <p className="font-mono-tabular mt-1 text-xs text-slate-500">
              Putih {profile.whiteStats.games} · Hitam {profile.blackStats.games}
              {profile.walkoverStats.total > 0 || profile.byeStats.total > 0
                ? ` · ${profile.scheduledGames} terjadwal`
                : ''}
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-semibold text-slate-500">Total Menang</p>
            <p className="font-mono-tabular mt-1.5 text-3xl font-extrabold text-emerald-700">
              {profile.totalStats.wins}
            </p>
            <p className="font-mono-tabular mt-1 text-xs text-slate-500">
              {totalPct(profile.totalStats.wins)} dari total game
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-semibold text-slate-500">Total Remis</p>
            <p className="font-mono-tabular mt-1.5 text-3xl font-extrabold text-slate-500">
              {profile.totalStats.draws}
            </p>
            <p className="font-mono-tabular mt-1 text-xs text-slate-500">
              {totalPct(profile.totalStats.draws)} dari total game
            </p>
          </div>

          <div className="p-5">
            <p className="text-xs font-semibold text-slate-500">Total Kalah</p>
            <p className="font-mono-tabular mt-1.5 text-3xl font-extrabold text-[#B91C1C]">
              {profile.totalStats.losses}
            </p>
            <p className="font-mono-tabular mt-1 text-xs text-slate-500">
              {totalPct(profile.totalStats.losses)} dari total game
            </p>
          </div>
        </div>

        {/* White vs Black Cards */}
        <div className="grid gap-6 lg:grid-cols-2">
          <ColorBreakdownPanel
            label="Sebagai Buah Putih"
            isWhite
            stats={profile.whiteStats}
          />
          <ColorBreakdownPanel
            label="Sebagai Buah Hitam"
            isWhite={false}
            stats={profile.blackStats}
          />
        </div>

        {/* Summary Matrix Table */}
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
                  <th scope="col" className="px-4 py-3">
                    Kategori Buah
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Jumlah Game
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Menang
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Remis
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Kalah
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Total Poin
                  </th>
                  <th scope="col" className="px-4 py-3 text-right">
                    Skor (%)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    <span className="inline-flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="inline-block h-3.5 w-3.5 rounded-xs border border-slate-400 bg-white"
                      />
                      <span>Buah Putih</span>
                    </span>
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right font-bold text-[#0F2342]">
                    {profile.whiteStats.games}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right font-semibold text-emerald-700">
                    {profile.whiteStats.wins}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right font-semibold text-slate-500">
                    {profile.whiteStats.draws}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right font-semibold text-[#B91C1C]">
                    {profile.whiteStats.losses}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right font-bold text-slate-900">
                    {profile.whiteStats.points}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right text-slate-700">
                    {profile.whiteStats.scoreRate}%
                  </td>
                </tr>

                <tr className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">
                    <span className="inline-flex items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="inline-block h-3.5 w-3.5 rounded-xs border border-slate-900 bg-[#0F2342]"
                      />
                      <span>Buah Hitam</span>
                    </span>
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right font-bold text-[#0F2342]">
                    {profile.blackStats.games}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right font-semibold text-emerald-700">
                    {profile.blackStats.wins}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right font-semibold text-slate-500">
                    {profile.blackStats.draws}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right font-semibold text-[#B91C1C]">
                    {profile.blackStats.losses}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right font-bold text-slate-900">
                    {profile.blackStats.points}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right text-slate-700">
                    {profile.blackStats.scoreRate}%
                  </td>
                </tr>

                <tr className="bg-slate-50/70 font-bold">
                  <td className="px-4 py-3 text-[#0F2342]">Total Keseluruhan</td>
                  <td className="font-mono-tabular px-4 py-3 text-right text-[#0F2342]">
                    {profile.totalStats.games}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right text-emerald-700">
                    {profile.totalStats.wins}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right text-slate-500">
                    {profile.totalStats.draws}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right text-[#B91C1C]">
                    {profile.totalStats.losses}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right text-[#0F2342]">
                    {profile.totalStats.points}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right text-[#0F2342]">
                    {profile.totalStats.scoreRate}%
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Separated Walkout / Forfeit (WO) and BYE Stats */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-slate-600">
            <span>Rincian Partai Tanpa Pertandingan (WO &amp; BYE Dipisah)</span>
            <span className="font-mono-tabular">
              Dimainkan {profile.totalStats.games} · WO {profile.walkoverStats.total} · BYE {profile.byeStats.total} · Total Pairing {profile.scheduledGames}
            </span>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div
              data-testid="walkover-stats-card"
              className="rounded-lg border border-amber-200 bg-amber-50/40 p-5"
            >
              <div>
                <h3 className="text-sm font-bold text-[#0F2342]">
                  Walkout / Forfeit (WO)
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  Menang atau kalah tanpa tanding melawan peserta lain (1F - 0F / 0F - 1F / 0F - 0F).
                </p>
              </div>

              <div className="mt-4 grid grid-cols-3 divide-x divide-amber-200/80 rounded-md border border-amber-200 bg-white">
                <div className="p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Total WO
                  </p>
                  <p
                    data-testid="wo-total-count"
                    className="font-mono-tabular mt-1 text-2xl font-extrabold text-[#0F2342]"
                  >
                    {profile.walkoverStats.total}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {profile.walkoverStats.total === 0
                      ? 'Tidak ada WO'
                      : 'Terpisah dari game'}
                  </p>
                </div>
                <div className="p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Menang WO
                  </p>
                  <p
                    data-testid="wo-wins-count"
                    className="font-mono-tabular mt-1 text-2xl font-extrabold text-emerald-700"
                  >
                    {profile.walkoverStats.wins}
                  </p>
                  <p className="font-mono-tabular mt-0.5 text-[11px] text-slate-500">
                    Putih {profile.walkoverStats.whiteWins} · Hitam {profile.walkoverStats.blackWins}
                  </p>
                </div>
                <div className="p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Kalah WO
                  </p>
                  <p
                    data-testid="wo-losses-count"
                    className="font-mono-tabular mt-1 text-2xl font-extrabold text-[#B91C1C]"
                  >
                    {profile.walkoverStats.losses}
                  </p>
                  <p className="font-mono-tabular mt-0.5 text-[11px] text-slate-500">
                    Putih {profile.walkoverStats.whiteLosses} · Hitam {profile.walkoverStats.blackLosses}
                  </p>
                </div>
              </div>
            </div>

            <div
              data-testid="bye-stats-card"
              className="rounded-lg border border-sky-200 bg-sky-50/40 p-5"
            >
              <div>
                <h3 className="text-sm font-bold text-[#0F2342]">
                  Kemenangan BYE (Tanpa Lawan)
                </h3>
                <p className="mt-0.5 text-xs text-slate-600">
                  Poin otomatis tanpa pasangan pada sistem Swiss; tidak dihitung sebagai game dimainkan maupun WO.
                </p>
              </div>

              <div
                className={`mt-4 grid divide-x divide-sky-200/80 rounded-md border border-sky-200 bg-white ${
                  profile.byeStats.other > 0 ? 'grid-cols-3' : 'grid-cols-2'
                }`}
              >
                <div className="p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Total BYE
                  </p>
                  <p
                    data-testid="bye-total-count"
                    className="font-mono-tabular mt-1 text-2xl font-extrabold text-[#0F2342]"
                  >
                    {profile.byeStats.total}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    {profile.byeStats.total === 0
                      ? 'Belum pernah BYE'
                      : 'Terpisah dari WO'}
                  </p>
                </div>
                <div className="p-3.5">
                  <p className="text-[11px] font-semibold text-slate-500">
                    Menang BYE
                  </p>
                  <p
                    data-testid="bye-wins-count"
                    className="font-mono-tabular mt-1 text-2xl font-extrabold text-sky-700"
                  >
                    {profile.byeStats.wins}
                  </p>
                  <p className="font-mono-tabular mt-0.5 text-[11px] text-slate-500">
                    Putih {profile.byeStats.whiteWins} · Hitam {profile.byeStats.blackWins}
                  </p>
                </div>
                {profile.byeStats.other > 0 && (
                  <div className="p-3.5">
                    <p className="text-[11px] font-semibold text-slate-500">
                      BYE Lainnya
                    </p>
                    <p className="font-mono-tabular mt-1 text-2xl font-extrabold text-slate-600">
                      {profile.byeStats.other}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Remis / tanpa poin
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Match-by-Match History */}
      <section aria-labelledby="athlete-matches-heading" className="space-y-4">
        <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-3 lg:flex-row lg:items-end">
          <div>
            <h2
              id="athlete-matches-heading"
              className="text-xl font-bold tracking-tight text-[#0F2342]"
            >
              Riwayat Pertandingan per Babak
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Klik nama lawan untuk membuka halaman statistik atlet tersebut atau filter menurut babak.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Filter riwayat pertandingan"
            className="inline-flex flex-wrap gap-1 rounded-md bg-slate-100 p-1"
          >
            {(
              [
                {
                  id: 'Semua',
                  label: `Semua (${matchesInScopedRoundAndTournament.length})`,
                },
                { id: 'Dimainkan', label: `Dimainkan (${playedMatchesCount})` },
                { id: 'WO', label: `WO (${woMatchesCount})` },
                { id: 'BYE', label: `BYE (${byeMatchesCount})` },
                { id: 'Putih', label: `Putih (${whiteMatchesCount})` },
                { id: 'Hitam', label: `Hitam (${blackMatchesCount})` },
              ] as const
            ).map((tab) => {
              const active = matchFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMatchFilter(tab.id)}
                  className={`h-9 rounded px-3 text-xs font-bold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#0F2342] text-white'
                      : 'text-slate-700 hover:text-[#0F2342]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {profile.matches.length > 0 && (
          <div
            data-testid="match-round-filter-bar"
            className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between"
          >
            <div className="flex flex-wrap items-center gap-2">
              {matchFilterOptions.tournaments.length > 1 && (
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="match-tournament-filter"
                    className="text-xs font-bold text-[#0F2342] whitespace-nowrap"
                  >
                    Turnamen:
                  </label>
                  <select
                    id="match-tournament-filter"
                    value={tournamentFilter}
                    onChange={(e) => {
                      const nextTournament = e.target.value;
                      setTournamentFilter(nextTournament);
                      setRoundFilter('all');
                    }}
                    className="h-8 rounded border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 focus:border-[#0F2342] focus:outline-none"
                  >
                    <option value="all">
                      Semua Turnamen ({profile.matches.length})
                    </option>
                    {matchFilterOptions.tournaments.map((trn) => (
                      <option key={trn.id} value={trn.id}>
                        {trn.name} ({trn.count})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center gap-2">
                <label
                  htmlFor="match-round-filter"
                  className="text-xs font-bold text-[#0F2342] whitespace-nowrap"
                >
                  Babak:
                </label>
                <select
                  id="match-round-filter"
                  data-testid="match-round-filter-select"
                  aria-label="Filter babak pertandingan"
                  value={effectiveRoundFilter === 'all' ? 'all' : String(effectiveRoundFilter)}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRoundFilter(val === 'all' ? 'all' : Number.parseInt(val, 10));
                  }}
                  className="font-mono-tabular h-8 rounded border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 focus:border-[#0F2342] focus:outline-none"
                >
                  <option value="all">
                    Semua Babak ({matchFilterOptions.rounds.length})
                  </option>
                  {matchFilterOptions.rounds.map((rnd) => (
                    <option key={rnd} value={String(rnd)}>
                      Babak {rnd}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(matchFilter !== 'Semua' ||
              tournamentFilter !== 'all' ||
              effectiveRoundFilter !== 'all') && (
              <div className="flex items-center gap-2.5">
                <span className="font-mono-tabular text-xs font-semibold text-slate-600">
                  Menampilkan {filteredMatches.length} dari {profile.matches.length} partai
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMatchFilter('Semua');
                    setTournamentFilter('all');
                    setRoundFilter('all');
                  }}
                  className="h-8 rounded border border-slate-300 bg-white px-2.5 text-xs font-bold text-[#0F2342] hover:bg-slate-100 whitespace-nowrap"
                >
                  Reset Filter
                </button>
              </div>
            )}
          </div>
        )}

        {filteredMatches.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Belum ada catatan partai babak per babak untuk filter yang dipilih.
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <div className="overflow-x-auto">
              <table
                data-testid="match-history-table"
                className="w-full min-w-[880px] table-fixed border-collapse text-left text-xs sm:text-sm"
              >
                <colgroup>
                  <col className="w-[19%]" />
                  <col className="w-[14%]" />
                  <col className="w-[10%]" />
                  <col className="w-[23%]" />
                  <col className="w-[15%]" />
                  <col className="w-[8%]" />
                  <col className="w-[11%]" />
                </colgroup>
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
                    <th scope="col" className="px-4 py-3 align-middle">
                      Turnamen
                    </th>
                    <th scope="col" className="px-4 py-3 align-middle whitespace-nowrap">
                      Babak &amp; Meja
                    </th>
                    <th scope="col" className="px-4 py-3 align-middle whitespace-nowrap">
                      Warna Buah
                    </th>
                    <th scope="col" className="px-4 py-3 align-middle">
                      Lawan
                    </th>
                    <th scope="col" className="px-4 py-3 align-middle whitespace-nowrap">
                      Hasil Akhir Lawan
                    </th>
                    <th scope="col" className="px-4 py-3 text-center align-middle whitespace-nowrap">
                      Hasil
                    </th>
                    <th scope="col" className="px-4 py-3 text-right align-middle whitespace-nowrap">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMatches.map((m, idx) => {
                    const outcomeColor =
                      m.outcome === 'Menang'
                        ? 'text-emerald-700'
                        : m.outcome === 'Remis'
                          ? 'text-slate-500'
                          : m.outcome === 'Kalah'
                            ? 'text-[#B91C1C]'
                            : 'text-slate-500';
                    return (
                      <tr
                        key={`${m.tournamentId}-${m.round}-${m.board}-${idx}`}
                        className="hover:bg-slate-50"
                      >
                        <td className="px-4 py-3 align-middle">
                          <button
                            type="button"
                            onClick={() => onSelectTournament(m.tournamentId)}
                            className="text-left font-semibold text-[#0F2342] hover:underline"
                          >
                            {m.tournamentName}
                          </button>
                          <p className="text-[11px] text-slate-500">
                            {m.timeControlCategory}
                          </p>
                        </td>
                        <td className="font-mono-tabular px-4 py-3 align-middle text-slate-700 whitespace-nowrap">
                          Babak {m.round} · Meja {m.board}
                        </td>
                        <td className="px-4 py-3 align-middle whitespace-nowrap">
                          <span className="inline-flex items-center gap-2 font-semibold text-slate-800">
                            <span
                              aria-hidden="true"
                              className={`inline-block h-3.5 w-3.5 shrink-0 rounded-xs border ${
                                m.color === 'Putih'
                                  ? 'border-slate-400 bg-white'
                                  : 'border-slate-900 bg-[#0F2342]'
                              }`}
                            />
                            <span>{m.color}</span>
                          </span>
                        </td>
                        <td className="px-4 py-3 align-middle">
                          {m.isBye ? (
                            <span className="inline-flex items-center rounded border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-bold text-sky-800">
                              BYE (Tanpa Lawan)
                            </span>
                          ) : (
                            (() => {
                              const oppParts = getPlayerDisplayParts(m.opponentName, athletes);
                              return (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {oppParts.masterTitle && (
                                    <TitleBadge title={oppParts.masterTitle} />
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => onSelectAthlete(m.opponentName)}
                                    className="text-left font-semibold text-slate-900 hover:text-[#0F2342] hover:underline"
                                  >
                                    {oppParts.displayName}
                                  </button>
                                  {m.opponentSeed !== undefined && (
                                    <span className="font-mono-tabular text-[11px] text-slate-400 whitespace-nowrap">
                                      (No. {m.opponentSeed})
                                    </span>
                                  )}
                                </div>
                              );
                            })()
                          )}
                        </td>
                        <td className="px-4 py-3 align-middle">
                          {m.opponentFinalResult ? (
                            <div className="font-mono-tabular">
                              <span className="font-bold text-[#0F2342]">
                                #{m.opponentFinalResult.rank}
                              </span>
                              <span className="text-[11px] text-slate-400">
                                {' '}
                                / {m.opponentFinalResult.totalParticipants}
                              </span>
                              <span className="block text-[11px] font-semibold text-slate-600">
                                {m.opponentFinalResult.pointsDisplay} Poin
                                {m.opponentFinalResult.bhDisplay
                                  ? ` · BH ${m.opponentFinalResult.bhDisplay}`
                                  : ''}
                              </span>
                            </div>
                          ) : (
                            <span className="font-mono-tabular text-xs text-slate-400">
                              -
                            </span>
                          )}
                        </td>
                        <td className="font-mono-tabular px-4 py-3 text-center align-middle font-bold text-[#0F2342] whitespace-nowrap">
                          {m.result === '*' ? 'Berlangsung' : m.result}
                        </td>
                        <td className="px-4 py-3 text-right align-middle">
                          {m.isBye ? (
                            <>
                              <span className="block font-bold text-sky-700">
                                {m.outcome === 'Menang' ? 'Menang BYE' : 'BYE'}
                              </span>
                              <span className="mt-0.5 block text-[11px] font-medium text-sky-700">
                                BYE · Tanpa Lawan
                              </span>
                            </>
                          ) : m.isForfeit ? (
                            <>
                              <span className={`block font-bold ${outcomeColor}`}>
                                {m.outcome === 'Menang'
                                  ? 'Menang WO'
                                  : m.outcome === 'Kalah'
                                    ? 'Kalah WO'
                                    : `${m.outcome} WO`}
                              </span>
                              <span className="mt-0.5 block text-[11px] font-medium text-amber-700">
                                WO · Tidak Dimainkan
                              </span>
                            </>
                          ) : (
                            <span className={`block font-bold ${outcomeColor}`}>
                              {m.outcome}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Tournament Standings & Archived History */}
      {(profile.standingsRecords.length > 0 ||
        (profile.registeredAthlete?.tournamentHistory.length ?? 0) > 0) && (
        <section
          aria-labelledby="athlete-standings-heading"
          className="space-y-4"
        >
          <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
            <Trophy className="h-5 w-5 text-amber-600" aria-hidden="true" />
            <h2
              id="athlete-standings-heading"
              className="text-xl font-bold tracking-tight text-[#0F2342]"
            >
              Catatan Klasemen &amp; Arsip Turnamen
            </h2>
          </div>

          {profile.standingsRecords.length > 0 && (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600 uppercase">
                      <th scope="col" className="px-4 py-3">
                        Turnamen
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Tanggal
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        Peringkat
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        Poin
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        BH
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        SB
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        PS
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {profile.standingsRecords.map((rec) => (
                      <tr key={rec.tournamentId} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-semibold text-[#0F2342]">
                          <button
                            type="button"
                            onClick={() => onSelectTournament(rec.tournamentId)}
                            className="text-left hover:underline"
                          >
                            {rec.tournamentName}
                          </button>
                          <span className="ml-1.5 font-normal text-slate-500">
                            ({rec.timeControlCategory})
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            <Calendar
                              className="h-3.5 w-3.5 text-slate-400"
                              aria-hidden="true"
                            />
                            <span>{rec.date}</span>
                          </span>
                        </td>
                        <td className="font-mono-tabular px-4 py-3 text-right font-bold text-[#0F2342]">
                          {rec.rank !== undefined
                            ? `#${rec.rank} / ${rec.totalParticipants}`
                            : (rec.statusLabel ?? 'Peserta')}
                        </td>
                        <td className="font-mono-tabular px-4 py-3 text-right font-extrabold text-[#0F2342]">
                          {rec.pointsDisplay}
                        </td>
                        <td className="font-mono-tabular px-4 py-3 text-right text-slate-700">
                          {rec.bhDisplay ?? '-'}
                        </td>
                        <td className="font-mono-tabular px-4 py-3 text-right text-slate-700">
                          {rec.sb ?? '-'}
                        </td>
                        <td className="font-mono-tabular px-4 py-3 text-right text-slate-700">
                          {rec.ps ?? '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {profile.registeredAthlete &&
            profile.registeredAthlete.tournamentHistory.length > 0 && (
              <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <div className="border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-bold text-slate-600 uppercase">
                  Arsip Catatan Rating Federasi
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] border-collapse text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500">
                        <th scope="col" className="px-4 py-2.5">
                          Turnamen
                        </th>
                        <th scope="col" className="px-4 py-2.5">
                          Tanggal
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-right">
                          Peringkat
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-right">
                          Poin
                        </th>
                        <th scope="col" className="px-4 py-2.5 text-right">
                          +/- Rating
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {profile.registeredAthlete.tournamentHistory.map((rec, i) => (
                        <tr key={i} className="hover:bg-slate-50">
                          <td className="px-4 py-2.5 font-semibold text-slate-900">
                            {rec.tournamentName}{' '}
                            <span className="font-normal text-slate-500">
                              ({rec.category})
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">
                            {rec.date}
                          </td>
                          <td className="font-mono-tabular px-4 py-2.5 text-right font-bold text-[#0F2342]">
                            #{rec.rank}
                          </td>
                          <td className="font-mono-tabular px-4 py-2.5 text-right font-semibold text-slate-800">
                            {rec.points}/{rec.totalRounds}
                          </td>
                          <td
                            className={`font-mono-tabular px-4 py-2.5 text-right font-bold ${
                              rec.ratingChange > 0
                                ? 'text-emerald-700'
                                : rec.ratingChange < 0
                                  ? 'text-[#B91C1C]'
                                  : 'text-slate-500'
                            }`}
                          >
                            {formatRatingDelta(rec.ratingChange)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
        </section>
      )}
        </>
      )}
    </div>
  );
}
