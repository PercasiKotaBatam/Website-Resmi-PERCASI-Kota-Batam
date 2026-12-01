import {
  ArrowRight,
  Calendar,
  Camera,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  MapPin,
  Pencil,
  RotateCcw,
  Search,
  Star,
  Trash2,
  Trophy,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import heroOfficialPhoto from '../assets/images/hero_percasi_batam_official.jpg';
import type {
  Athlete,
  HomePhoto,
  NavSection,
  NewsArticle,
  RatingCategory,
  Tournament,
} from '../types/chess';
import {
  getAthleteCity,
  getTopAthletes,
  resolveAthleteCommitteeRole,
} from '../utils/portalLogic';
import { compressHomePhotoToBase64 } from '../utils/storage';
import { AthleteAvatar } from './AthleteAvatar';
import { TitleBadge, TournamentStatusText } from './TitleBadge';

interface HomeViewProps {
  athletes: Athlete[];
  tournaments: Tournament[];
  news: NewsArticle[];
  homePhotos?: HomePhoto[];
  isAdminMode?: boolean;
  onUpdateHomePhotos?: (photos: HomePhoto[]) => void;
  onNavigate: (section: NavSection) => void;
  onSelectAthlete: (athlete: Athlete) => void;
  onSelectTournament: (tournament: Tournament) => void;
  onSelectNews: (article: NewsArticle) => void;
}

const RATING_TABS: { id: RatingCategory; label: string }[] = [
  { id: 'standard', label: 'Standard' },
  { id: 'rapid', label: 'Rapid' },
  { id: 'blitz', label: 'Blitz' },
];

const DEFAULT_HERO_CAPTION = 'Arena Pertandingan Resmi Pengkot PERCASI Kota Batam';
const DEFAULT_HERO_SENTINEL = '__default_hero__';

function resolveHomePhotoSrc(imageUrl: string): string {
  return imageUrl === DEFAULT_HERO_SENTINEL ? heroOfficialPhoto : imageUrl;
}

export function HomeView({
  athletes,
  tournaments,
  news,
  homePhotos,
  isAdminMode = false,
  onUpdateHomePhotos,
  onNavigate,
  onSelectAthlete,
  onSelectTournament,
  onSelectNews,
}: HomeViewProps) {
  const [quickQuery, setQuickQuery] = useState('');
  const [topTab, setTopTab] = useState<RatingCategory>('standard');
  const [heroImgError, setHeroImgError] = useState(false);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [isAutoPlayPaused, setIsAutoPlayPaused] = useState(false);

  const [editingCaption, setEditingCaption] = useState(false);
  const [inlineCaptionDraft, setInlineCaptionDraft] = useState('');

  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [photoModalMode, setPhotoModalMode] = useState<'replace' | 'add'>('add');
  const [editingPhotoId, setEditingPhotoId] = useState<string | null>(null);
  const [draftImageUrl, setDraftImageUrl] = useState('');
  const [draftCaption, setDraftCaption] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoError, setPhotoError] = useState('');

  const orderedHomePhotos = useMemo(
    () => (homePhotos ?? []).slice().sort((a, b) => a.order - b.order),
    [homePhotos]
  );

  const heroSlides = useMemo<HomePhoto[]>(
    () =>
      orderedHomePhotos.length > 0
        ? orderedHomePhotos
        : [
            {
              id: 'default-hero',
              imageUrl: heroOfficialPhoto,
              caption: DEFAULT_HERO_CAPTION,
              order: 0,
              createdAt: '',
            },
          ],
    [orderedHomePhotos]
  );

  const safeSlideIdx = activeSlideIdx < heroSlides.length ? activeSlideIdx : 0;
  const activeSlide = heroSlides[safeSlideIdx] ?? heroSlides[0];

  useEffect(() => {
    setHeroImgError(false);
  }, [activeSlide?.imageUrl]);

  useEffect(() => {
    if (!isAdminMode) {
      setEditingCaption(false);
    }
  }, [isAdminMode]);

  useEffect(() => {
    if (
      heroSlides.length <= 1 ||
      photoModalOpen ||
      editingCaption ||
      isAutoPlayPaused
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      setActiveSlideIdx((prev) => (prev + 1) % heroSlides.length);
    }, 3500);
    return () => window.clearTimeout(timer);
  }, [heroSlides.length, photoModalOpen, editingCaption, isAutoPlayPaused, safeSlideIdx]);

  useEffect(() => {
    if (!photoModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPhotoModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [photoModalOpen]);

  const openReplacePhotoModal = (targetPhoto?: HomePhoto) => {
    const target = targetPhoto ?? activeSlide;
    setPhotoModalMode('replace');
    setEditingPhotoId(
      orderedHomePhotos.length > 0 && target?.id !== 'default-hero'
        ? target.id
        : null
    );
    setDraftImageUrl(
      orderedHomePhotos.length > 0 && target?.id !== 'default-hero'
        ? target.imageUrl
        : ''
    );
    setDraftCaption(target?.caption || DEFAULT_HERO_CAPTION);
    setPhotoError('');
    setPhotoModalOpen(true);
  };

  const openAddPhotoModal = () => {
    setPhotoModalMode('add');
    setEditingPhotoId(null);
    setDraftImageUrl('');
    setDraftCaption('');
    setPhotoError('');
    setPhotoModalOpen(true);
  };

  const handlePhotoFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    setPhotoError('');
    try {
      const compressed = await compressHomePhotoToBase64(file);
      setDraftImageUrl(compressed);
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'Gagal memproses berkas foto.'
      );
    } finally {
      setUploadingPhoto(false);
    }
  };

  const openStartEditCaption = () => {
    setInlineCaptionDraft(activeSlide?.caption || DEFAULT_HERO_CAPTION);
    setEditingCaption(true);
  };

  const handleSaveInlineCaption = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateHomePhotos) return;
    const cleanCaption =
      inlineCaptionDraft.trim().slice(0, 240) || DEFAULT_HERO_CAPTION;
    const nowIso = new Date().toISOString();

    if (orderedHomePhotos.length === 0) {
      onUpdateHomePhotos([
        {
          id: 'hero-main',
          imageUrl: DEFAULT_HERO_SENTINEL,
          caption: cleanCaption,
          order: 0,
          createdAt: nowIso,
        },
      ]);
      setActiveSlideIdx(0);
    } else {
      const targetId = activeSlide?.id;
      const next = orderedHomePhotos.map((p) =>
        p.id === targetId ? { ...p, caption: cleanCaption } : p
      );
      onUpdateHomePhotos(next);
    }
    setEditingCaption(false);
  };

  const handleSaveHomePhotoModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateHomePhotos) return;
    if (!draftImageUrl.trim()) {
      setPhotoError('Silakan pilih berkas foto terlebih dahulu.');
      return;
    }
    const cleanCaption =
      draftCaption.trim().slice(0, 240) || DEFAULT_HERO_CAPTION;
    const nowIso = new Date().toISOString();

    if (photoModalMode === 'add') {
      const baseSlides: HomePhoto[] =
        orderedHomePhotos.length > 0
          ? orderedHomePhotos
          : [
              {
                id: 'hero-main',
                imageUrl: DEFAULT_HERO_SENTINEL,
                caption: DEFAULT_HERO_CAPTION,
                order: 0,
                createdAt: nowIso,
              },
            ];
      const newPhoto: HomePhoto = {
        id: `photo-${Date.now()}`,
        imageUrl: draftImageUrl,
        caption: cleanCaption,
        order: baseSlides.length,
        createdAt: nowIso,
      };
      const next = [...baseSlides, newPhoto].map((p, idx) => ({
        ...p,
        order: idx,
      }));
      onUpdateHomePhotos(next);
      setActiveSlideIdx(next.length - 1);
      setPhotoModalOpen(false);
      return;
    }

    if (editingPhotoId) {
      const next = orderedHomePhotos.map((p) =>
        p.id === editingPhotoId
          ? { ...p, imageUrl: draftImageUrl, caption: cleanCaption }
          : p
      );
      onUpdateHomePhotos(next);
    } else {
      const replacement: HomePhoto = {
        id: 'hero-main',
        imageUrl: draftImageUrl,
        caption: cleanCaption,
        order: 0,
        createdAt: nowIso,
      };
      const remaining = orderedHomePhotos.filter((p) => p.id !== 'hero-main');
      const next = [replacement, ...remaining].map((p, idx) => ({
        ...p,
        order: idx,
      }));
      onUpdateHomePhotos(next);
      setActiveSlideIdx(0);
    }
    setPhotoModalOpen(false);
  };

  const handleDeleteHomePhoto = (photoId: string) => {
    if (!onUpdateHomePhotos) return;
    const next = orderedHomePhotos
      .filter((p) => p.id !== photoId)
      .map((p, idx) => ({ ...p, order: idx }));
    onUpdateHomePhotos(next);
    setActiveSlideIdx(0);
  };

  const handleSetPrimaryPhoto = (photoId: string) => {
    if (!onUpdateHomePhotos) return;
    const target = orderedHomePhotos.find((p) => p.id === photoId);
    if (!target) return;
    const reordered = [
      target,
      ...orderedHomePhotos.filter((p) => p.id !== photoId),
    ].map((p, idx) => ({ ...p, order: idx }));
    onUpdateHomePhotos(reordered);
    setActiveSlideIdx(0);
  };

  const handleResetDefaultHero = () => {
    if (!onUpdateHomePhotos) return;
    onUpdateHomePhotos([]);
    setActiveSlideIdx(0);
  };

  const topAthletes = useMemo(
    () => getTopAthletes(athletes, topTab, 5),
    [athletes, topTab]
  );

  const spotlightTournament = useMemo(
    () =>
      tournaments.find(
        (t) =>
          t.id === 'trn-darwin-cup-2026' ||
          /darwin cup 2026/i.test(t.name)
      ) ?? tournaments[0],
    [tournaments]
  );

  const quickSearchResults = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return null;
    const matchedAthletes = athletes
      .filter((a) => {
        const role = resolveAthleteCommitteeRole(a.fullName, a.committeeRole) ?? '';
        return [
          a.fullName,
          a.club,
          getAthleteCity(a),
          a.district !== '-' ? a.district : '',
          role,
        ]
          .join(' ')
          .toLowerCase()
          .includes(q);
      })
      .slice(0, 4);
    const matchedTournaments = tournaments
      .filter((t) =>
        [t.name, t.venue, t.chiefArbiter].join(' ').toLowerCase().includes(q)
      )
      .slice(0, 3);
    return { matchedAthletes, matchedTournaments };
  }, [athletes, tournaments, quickQuery]);

  return (
    <div className="space-y-12 pb-16">
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-[#0F2342] text-white">
        <div className="mx-auto grid max-w-7xl items-stretch gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:py-14">
          <div className="flex flex-col justify-between lg:col-span-7">
            <div>
              <p className="text-xs font-semibold tracking-wider text-amber-300 uppercase">
                Portal Resmi Pengurus Kota Batam · PB PERCASI
              </p>
              <h1 className="mt-3 text-balance text-3xl font-extrabold tracking-tight text-white sm:text-4xl lg:text-5xl">
                PERCASI Kota Batam
              </h1>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-slate-200">
                Pusat informasi keanggotaan atlet, daftar peringkat daerah
                Standard, Rapid, dan Blitz, serta publikasi hasil kejuaraan
                resmi di Kota Batam, Provinsi Kepulauan Riau.
              </p>

              {/* Spotlight Kejurkot */}
              {spotlightTournament && (
                <div className="mt-6 rounded-lg border border-white/15 bg-white/5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200">
                    <span className="font-semibold">Sorotan Kejuaraan</span>
                    <span>
                      {spotlightTournament.startDate === spotlightTournament.endDate
                        ? spotlightTournament.startDate
                        : `${spotlightTournament.startDate} – ${spotlightTournament.endDate}`}{' '}
                      - {spotlightTournament.venue}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <div>
                      <h2 className="text-base font-bold text-white sm:text-lg">
                        {spotlightTournament.name}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-300">
                        {spotlightTournament.timeControlCategory}{' '}
                        {spotlightTournament.timeControlDetail}
                        {spotlightTournament.timeControlDetail
                          .toLowerCase()
                          .includes('swiss')
                          ? ''
                          : `, Sistem Swiss ${spotlightTournament.rounds} babak`}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onSelectTournament(spotlightTournament)}
                      className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md bg-white px-4 text-xs font-bold text-[#0F2342] transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
                    >
                      <span>
                        {spotlightTournament.standings.length > 0
                          ? 'Lihat Klasemen'
                          : 'Lihat Peringkat Awal'}
                      </span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Quick Search */}
            <div className="relative mt-6">
              <label
                htmlFor="home-quick-search"
                className="mb-2 block text-xs font-semibold text-slate-300"
              >
                Pencarian Cepat Atlet atau Turnamen
              </label>
              <div className="relative flex items-center">
                <Search
                  className="pointer-events-none absolute left-3.5 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="home-quick-search"
                  type="search"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder="Cari nama atlet, klub, kecamatan, atau turnamen..."
                  className="h-12 w-full rounded-md border border-slate-300 bg-white pr-28 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
                />
                {quickQuery ? (
                  <button
                    type="button"
                    onClick={() => setQuickQuery('')}
                    className="absolute right-2 rounded px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    Bersihkan
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onNavigate('keanggotaan')}
                    className="absolute right-2 rounded bg-[#0F2342] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#173360]"
                  >
                    Direktori
                  </button>
                )}
              </div>

              {quickSearchResults && (
                <div
                  role="region"
                  aria-label="Hasil pencarian cepat"
                  className="absolute right-0 left-0 z-30 mt-2 max-h-80 overflow-y-auto rounded-md border border-slate-200 bg-white p-3 text-slate-900 shadow-lg"
                >
                  {quickSearchResults.matchedAthletes.length === 0 &&
                  quickSearchResults.matchedTournaments.length === 0 ? (
                    <p className="py-3 text-center text-sm text-slate-500">
                      Tidak ditemukan atlet atau turnamen untuk kata kunci "{quickQuery}".
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {quickSearchResults.matchedAthletes.length > 0 && (
                        <div>
                          <p className="px-2 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                            Atlet PERCASI Batam
                          </p>
                          <div className="mt-1 divide-y divide-slate-100">
                            {quickSearchResults.matchedAthletes.map((ath) => (
                              <button
                                key={ath.id}
                                type="button"
                                onClick={() => {
                                  onSelectAthlete(ath);
                                  setQuickQuery('');
                                }}
                                className="flex w-full items-center justify-between rounded px-2 py-2 text-left hover:bg-slate-50"
                              >
                                <div className="flex items-center gap-2.5">
                                  <TitleBadge title={ath.title} />
                                  <span className="text-sm font-semibold text-slate-900">
                                    {ath.fullName}
                                  </span>
                                  <span className="text-xs text-slate-500">
                                    {ath.district !== '-' ? ath.district : getAthleteCity(ath)}
                                  </span>
                                </div>
                                <span className="font-mono-tabular text-xs font-bold text-[#0F2342]">
                                  {ath.ratings.standard > 0 ? `STD ${ath.ratings.standard}` : ath.federationStatus}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {quickSearchResults.matchedTournaments.length > 0 && (
                        <div>
                          <p className="px-2 text-[11px] font-bold tracking-wider text-slate-500 uppercase">
                            Turnamen
                          </p>
                          <div className="mt-1 divide-y divide-slate-100">
                            {quickSearchResults.matchedTournaments.map((trn) => (
                              <button
                                key={trn.id}
                                type="button"
                                onClick={() => {
                                  onSelectTournament(trn);
                                  setQuickQuery('');
                                }}
                                className="flex w-full items-center justify-between rounded px-2 py-2 text-left hover:bg-slate-50"
                              >
                                <span className="text-sm font-semibold text-slate-900">
                                  {trn.name}
                                </span>
                                <span className="text-xs text-slate-500">
                                  {trn.startDate}
                                </span>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div
            data-testid="home-hero-slideshow"
            className="relative min-h-[260px] overflow-hidden rounded-lg border border-white/15 bg-[#09172E] lg:col-span-5"
          >
            <div className="relative h-64 w-full lg:h-full">
              {heroSlides.map((slide, idx) => {
                const isActive = idx === safeSlideIdx;
                const src = resolveHomePhotoSrc(slide.imageUrl);
                return (
                  <div
                    key={slide.id}
                    aria-hidden={!isActive}
                    className={`absolute inset-0 transition-opacity duration-700 ease-in-out ${
                      isActive ? 'z-0 opacity-100' : 'pointer-events-none z-0 opacity-0'
                    }`}
                  >
                    {!heroImgError && src ? (
                      <img
                        src={src}
                        alt={slide.caption || DEFAULT_HERO_CAPTION}
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgError(true)}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full flex-col items-center justify-center bg-[#09172E] p-6 text-center">
                        <Trophy className="h-10 w-10 text-amber-400" aria-hidden="true" />
                        <p className="mt-2 text-sm font-semibold text-white">
                          PERCASI Kota Batam 2026
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {isAdminMode && (
              <div className="absolute top-3 right-3 z-20 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  data-testid="home-replace-hero-btn"
                  onClick={() => openReplacePhotoModal(activeSlide)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-white/25 bg-[#0F2342]/95 px-2.5 text-xs font-bold text-white shadow hover:bg-[#173360]"
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ganti Foto</span>
                </button>
                <button
                  type="button"
                  data-testid="home-add-photo-btn"
                  onClick={openAddPhotoModal}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-amber-300/40 bg-amber-400 px-2.5 text-xs font-bold text-[#0F2342] shadow hover:bg-amber-300"
                >
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tambah Foto</span>
                </button>
              </div>
            )}

            {heroSlides.length > 1 && (
              <>
                <button
                  type="button"
                  aria-label="Foto sebelumnya"
                  data-testid="home-slide-prev-btn"
                  onClick={() => {
                    setEditingCaption(false);
                    setActiveSlideIdx(
                      (safeSlideIdx - 1 + heroSlides.length) % heroSlides.length
                    );
                  }}
                  className="absolute top-1/2 left-2.5 z-10 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  aria-label="Foto berikutnya"
                  data-testid="home-slide-next-btn"
                  onClick={() => {
                    setEditingCaption(false);
                    setActiveSlideIdx((safeSlideIdx + 1) % heroSlides.length);
                  }}
                  className="absolute top-1/2 right-2.5 z-10 inline-flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/80"
                >
                  <ChevronRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </>
            )}

            <div className="absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/90 via-black/55 to-transparent p-4">
              {editingCaption && isAdminMode ? (
                <form
                  onSubmit={handleSaveInlineCaption}
                  className="flex flex-wrap items-center gap-2"
                >
                  <input
                    type="text"
                    data-testid="home-caption-inline-input"
                    aria-label="Teks keterangan foto halaman utama"
                    maxLength={240}
                    value={inlineCaptionDraft}
                    onChange={(e) => setInlineCaptionDraft(e.target.value)}
                    placeholder={DEFAULT_HERO_CAPTION}
                    className="h-8 min-w-0 flex-1 rounded border border-white/30 bg-white px-2.5 text-xs font-medium text-slate-900 focus:border-amber-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    data-testid="home-caption-save-btn"
                    className="inline-flex h-8 items-center rounded bg-amber-400 px-3 text-xs font-bold text-[#0F2342] hover:bg-amber-300"
                  >
                    Simpan
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingCaption(false)}
                    className="inline-flex h-8 items-center rounded border border-white/25 bg-black/60 px-2.5 text-xs font-semibold text-white hover:bg-black/80"
                  >
                    Batal
                  </button>
                </form>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="flex items-end justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <p
                        data-testid="home-hero-caption-text"
                        className="text-xs font-medium text-slate-100"
                      >
                        {activeSlide?.caption || DEFAULT_HERO_CAPTION}
                      </p>
                      {isAdminMode && onUpdateHomePhotos && (
                        <button
                          type="button"
                          data-testid="home-edit-caption-btn"
                          onClick={openStartEditCaption}
                          aria-label="Edit keterangan foto utama"
                          className="inline-flex h-6 shrink-0 items-center gap-1 rounded border border-white/30 bg-black/60 px-2 text-[11px] font-semibold text-amber-300 hover:bg-black/85"
                        >
                          <Pencil className="h-3 w-3" aria-hidden="true" />
                          <span>Edit Teks</span>
                        </button>
                      )}
                    </div>
                    {heroSlides.length > 1 && (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="home-slideshow-toggle-btn"
                          onClick={() => setIsAutoPlayPaused((prev) => !prev)}
                          aria-label={
                            isAutoPlayPaused
                              ? 'Putar slideshow otomatis'
                              : 'Jeda slideshow otomatis'
                          }
                          className="inline-flex h-6 items-center rounded bg-black/65 px-2 text-[10px] font-semibold text-amber-300 hover:bg-black/85"
                        >
                          {isAutoPlayPaused ? 'Jeda' : 'Otomatis'}
                        </button>
                        <span
                          data-testid="home-slide-counter"
                          className="font-mono-tabular shrink-0 rounded bg-black/65 px-2 py-0.5 text-[11px] font-bold text-white"
                        >
                          {safeSlideIdx + 1} / {heroSlides.length}
                        </span>
                      </div>
                    )}
                  </div>

                  {heroSlides.length > 1 && (
                    <div
                      role="tablist"
                      aria-label="Indikator slideshow foto"
                      className="flex items-center gap-1.5"
                    >
                      {heroSlides.map((slide, idx) => (
                        <button
                          key={slide.id}
                          type="button"
                          role="tab"
                          aria-selected={idx === safeSlideIdx}
                          aria-label={`Tampilkan foto ${idx + 1}`}
                          onClick={() => {
                            setEditingCaption(false);
                            setActiveSlideIdx(idx);
                          }}
                          className={`h-1.5 rounded-xs transition-all ${
                            idx === safeSlideIdx
                              ? 'w-6 bg-amber-400'
                              : 'w-3 bg-white/45 hover:bg-white/75'
                          }`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Operational Federation Strip (Below Hero Split) */}
        <div className="border-t border-white/10 bg-[#09172E]">
          <div className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-white/10 px-4 sm:grid-cols-4 sm:px-6 lg:px-8">
            <div className="px-4 py-3.5">
              <p className="text-[11px] font-medium text-slate-400">
                Atlet Terdaftar
              </p>
              <p className="font-mono-tabular mt-0.5 text-lg font-bold text-white">
                {athletes.filter((a) => a.federationStatus !== 'Pengurus').length} Atlet
              </p>
            </div>
            <div className="px-4 py-3.5">
              <p className="text-[11px] font-medium text-slate-400">
                Turnamen Resmi
              </p>
              <p className="font-mono-tabular mt-0.5 text-lg font-bold text-white">
                {tournaments.length} Agenda
              </p>
            </div>
            <div className="px-4 py-3.5">
              <p className="text-[11px] font-medium text-slate-400">
                Rating Tertinggi (STD)
              </p>
              <p className="font-mono-tabular mt-0.5 text-lg font-bold text-amber-300">
                {Math.max(...athletes.map((a) => a.ratings.standard), 0)}
              </p>
            </div>
            <div className="px-4 py-3.5">
              <p className="text-[11px] font-medium text-slate-400">
                Cakupan Wilayah
              </p>
              <p className="mt-0.5 text-lg font-bold text-white">
                8 Kecamatan
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Galeri Foto Beranda / Kelola Foto Admin */}
      {(isAdminMode || orderedHomePhotos.length > 1) && (
        <section
          aria-labelledby="home-gallery-heading"
          data-testid="home-photo-gallery-section"
          className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
            <div>
              <h2
                id="home-gallery-heading"
                className="text-xl font-bold tracking-tight text-[#0F2342]"
              >
                {isAdminMode
                  ? 'Kelola Foto Halaman Utama'
                  : 'Galeri Dokumentasi PERCASI Kota Batam'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {isAdminMode
                  ? 'Ganti foto utama beranda atau tambahkan foto kegiatan baru. Perubahan tersimpan otomatis dan sinkron ke semua perangkat.'
                  : 'Dokumentasi kegiatan dan kejuaraan resmi catur di Kota Batam.'}
              </p>
            </div>

            {isAdminMode && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => openReplacePhotoModal(heroSlides[0])}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Ganti Foto Utama</span>
                </button>
                <button
                  type="button"
                  onClick={openAddPhotoModal}
                  className="inline-flex h-9 items-center gap-1.5 rounded-md bg-[#0F2342] px-3.5 text-xs font-bold text-white hover:bg-[#173360]"
                >
                  <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>+ Tambah Foto</span>
                </button>
                {orderedHomePhotos.length > 0 && (
                  <button
                    type="button"
                    onClick={handleResetDefaultHero}
                    className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Kembalikan Default</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {orderedHomePhotos.length === 0 ? (
            <div className="mt-4 flex flex-col items-start justify-between gap-3 rounded-lg border border-dashed border-slate-300 bg-white p-5 sm:flex-row sm:items-center">
              <div className="text-xs leading-relaxed text-slate-600">
                <p className="font-bold text-slate-800">
                  Saat ini menampilkan foto standar resmi beranda.
                </p>
                <p className="mt-0.5">
                  Klik <strong>Ganti Foto Utama</strong> untuk mengganti foto hero
                  atau <strong>+ Tambah Foto</strong> untuk menambahkan foto
                  galeri ke halaman utama.
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {orderedHomePhotos.map((photo, idx) => (
                <article
                  key={photo.id}
                  data-testid="home-gallery-card"
                  className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white"
                >
                  <button
                    type="button"
                    onClick={() => setActiveSlideIdx(idx)}
                    className="group relative aspect-[16/10] w-full overflow-hidden bg-slate-100 text-left"
                  >
                    <img
                      src={resolveHomePhotoSrc(photo.imageUrl)}
                      alt={photo.caption || DEFAULT_HERO_CAPTION}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                    {idx === 0 && (
                      <span className="absolute top-2.5 left-2.5 rounded bg-[#0F2342]/90 px-2 py-0.5 text-[11px] font-bold text-amber-300">
                        Foto Utama
                      </span>
                    )}
                  </button>
                  <div className="flex flex-1 flex-col justify-between p-3.5">
                    <p className="text-xs font-medium leading-relaxed text-slate-700">
                      {photo.caption || DEFAULT_HERO_CAPTION}
                    </p>
                    {isAdminMode && (
                      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-2.5">
                        {idx > 0 && (
                          <button
                            type="button"
                            onClick={() => handleSetPrimaryPhoto(photo.id)}
                            className="inline-flex h-8 items-center gap-1 rounded border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Star className="h-3 w-3 text-amber-600" aria-hidden="true" />
                            <span>Jadikan Utama</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openReplacePhotoModal(photo)}
                          className="inline-flex h-8 items-center gap-1 rounded border border-slate-300 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Camera className="h-3 w-3" aria-hidden="true" />
                          <span>Ganti</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteHomePhoto(photo.id)}
                          className="inline-flex h-8 items-center gap-1 rounded border border-red-200 bg-red-50 px-2.5 text-[11px] font-semibold text-[#B91C1C] hover:bg-red-100"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                          <span>Hapus</span>
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Main Content: Top 5 Pecatur (+ Berita Terbaru when available) */}
      {news.length > 0 ? (
        <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          {/* Berita & Pengumuman Terbaru */}
          <section className="lg:col-span-7" aria-labelledby="home-news-heading">
            <div className="flex items-baseline justify-between border-b border-slate-200 pb-3">
              <h2
                id="home-news-heading"
                className="text-xl font-bold tracking-tight text-[#0F2342]"
              >
                Berita &amp; Pengumuman Terbaru
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('berita')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] hover:underline whitespace-nowrap shrink-0"
              >
                <span>Semua Berita</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-5 grid gap-6 sm:grid-cols-2">
              {news.slice(0, 4).map((item) => (
                <article
                  key={item.id}
                  className="flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white transition-colors hover:border-slate-300"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex flex-1 flex-col p-4">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-[#B91C1C]">
                        {item.category}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{item.publishedAt}</span>
                    </div>
                    <h3 className="mt-2 text-base font-bold leading-snug text-slate-900">
                      <button
                        type="button"
                        onClick={() => onSelectNews(item)}
                        className="text-left hover:text-[#0F2342] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F2342]"
                      >
                        {item.title}
                      </button>
                    </h3>
                    <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-slate-600">
                      {item.excerpt}
                    </p>
                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => onSelectNews(item)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F2342] hover:underline"
                      >
                        <span>Baca selengkapnya</span>
                        <ArrowRight className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          {/* Top 5 Pecatur Kota Batam Widget */}
          <aside className="lg:col-span-5" aria-labelledby="home-top5-heading">
            <div className="rounded-lg border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2
                      id="home-top5-heading"
                      className="text-lg font-bold tracking-tight text-[#0F2342]"
                    >
                      Top 5 Pecatur Kota Batam
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Peringkat resmi berdasarkan rating aktif Pengkot Batam
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('peringkat')}
                    className="text-xs font-semibold text-[#B91C1C] hover:underline whitespace-nowrap shrink-0"
                  >
                    Daftar Lengkap
                  </button>
                </div>

                <div
                  role="tablist"
                  aria-label="Kategori rating top 5"
                  className="mt-4 grid grid-cols-3 gap-1 rounded-md bg-slate-100 p-1"
                >
                  {RATING_TABS.map((tab) => {
                    const active = topTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setTopTab(tab.id)}
                        className={`h-9 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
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

              <div className="divide-y divide-slate-100">
                {topAthletes.map((athlete, idx) => {
                  const role = resolveAthleteCommitteeRole(
                    athlete.fullName,
                    athlete.committeeRole
                  );
                  return (
                  <button
                    key={athlete.id}
                    type="button"
                    onClick={() => onSelectAthlete(athlete)}
                    className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-slate-50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="font-mono-tabular w-5 shrink-0 text-sm font-bold text-slate-400">
                        #{idx + 1}
                      </span>
                      <AthleteAvatar
                        name={athlete.fullName}
                        photoUrl={athlete.photoUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <TitleBadge title={athlete.title} />
                          <span className="truncate text-sm font-bold text-slate-900">
                            {athlete.fullName}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {role ? `${role} · ` : ''}
                          {athlete.club} ·{' '}
                          {athlete.district !== '-'
                            ? athlete.district
                            : getAthleteCity(athlete)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono-tabular text-base font-extrabold text-[#0F2342]">
                        {athlete.ratings[topTab] > 0 ? athlete.ratings[topTab] : '-'}
                      </p>
                      <p className="text-[11px] font-medium text-slate-500">
                        {athlete.federationStatus}
                      </p>
                    </div>
                  </button>
                  );
                })}
              </div>
            </div>

            {/* Quick Membership Link Panel */}
            <div className="mt-6 rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-[#0F2342]">
                    Direktori Keanggotaan &amp; Klub Batam
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">
                    Telusuri profil lengkap atlet senior, junior, dan veteran
                    dari 8 kecamatan di Kota Batam beserta riwayat pertandingan.
                  </p>
                </div>
                <Users className="h-6 w-6 shrink-0 text-[#0F2342]" aria-hidden="true" />
              </div>
              <button
                type="button"
                onClick={() => onNavigate('keanggotaan')}
                className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-md border border-[#0F2342] px-4 text-xs font-bold text-[#0F2342] transition-colors hover:bg-[#0F2342] hover:text-white"
              >
                <span>Buka Direktori Anggota</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </aside>
        </div>
      ) : (
        <div className="mx-auto grid max-w-7xl gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <section className="lg:col-span-7" aria-labelledby="home-top5-heading">
            <div className="rounded-lg border border-slate-200 bg-white">
              <div className="border-b border-slate-200 px-5 py-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h2
                      id="home-top5-heading"
                      className="text-lg font-bold tracking-tight text-[#0F2342]"
                    >
                      Top 5 Pecatur Kota Batam
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Peringkat resmi berdasarkan rating aktif Pengkot Batam
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('peringkat')}
                    className="text-xs font-semibold text-[#B91C1C] hover:underline whitespace-nowrap shrink-0"
                  >
                    Daftar Lengkap
                  </button>
                </div>

                <div
                  role="tablist"
                  aria-label="Kategori rating top 5"
                  className="mt-4 grid grid-cols-3 gap-1 rounded-md bg-slate-100 p-1"
                >
                  {RATING_TABS.map((tab) => {
                    const active = topTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setTopTab(tab.id)}
                        className={`h-9 rounded text-xs font-semibold transition-colors whitespace-nowrap ${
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

              <div className="divide-y divide-slate-100">
                {topAthletes.map((athlete, idx) => {
                  const role = resolveAthleteCommitteeRole(
                    athlete.fullName,
                    athlete.committeeRole
                  );
                  return (
                  <button
                    key={athlete.id}
                    type="button"
                    onClick={() => onSelectAthlete(athlete)}
                    className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left transition-colors hover:bg-slate-50"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="font-mono-tabular w-5 shrink-0 text-sm font-bold text-slate-400">
                        #{idx + 1}
                      </span>
                      <AthleteAvatar
                        name={athlete.fullName}
                        photoUrl={athlete.photoUrl}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <TitleBadge title={athlete.title} />
                          <span className="truncate text-sm font-bold text-slate-900">
                            {athlete.fullName}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">
                          {role ? `${role} · ` : ''}
                          {athlete.club} ·{' '}
                          {athlete.district !== '-'
                            ? athlete.district
                            : getAthleteCity(athlete)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono-tabular text-base font-extrabold text-[#0F2342]">
                        {athlete.ratings[topTab] > 0 ? athlete.ratings[topTab] : '-'}
                      </p>
                      <p className="text-[11px] font-medium text-slate-500">
                        {athlete.federationStatus}
                      </p>
                    </div>
                  </button>
                  );
                })}
              </div>
            </div>
          </section>

          <aside className="lg:col-span-5" aria-labelledby="home-tournaments-heading">
            <div className="flex items-baseline justify-between border-b border-slate-200 pb-3">
              <h2
                id="home-tournaments-heading"
                className="text-xl font-bold tracking-tight text-[#0F2342]"
              >
                Jadwal &amp; Hasil Turnamen Kota Batam
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('turnamen')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] hover:underline whitespace-nowrap shrink-0"
              >
                <span>Semua Turnamen</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {tournaments.slice(0, 3).map((trn) => (
                <article
                  key={trn.id}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <TournamentStatusText status={trn.status} />
                      <span className="font-mono-tabular text-xs font-semibold text-slate-500">
                        {trn.timeControlCategory} · {trn.rounds} Babak
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-bold leading-snug text-slate-900">
                      {trn.name}
                    </h3>
                    <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                      <p className="flex items-center gap-2">
                        <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                        <span>
                          {trn.startDate === trn.endDate
                            ? trn.startDate
                            : `${trn.startDate} – ${trn.endDate}`}
                        </span>
                      </p>
                      <p className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                        <span>{trn.venue}</span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-xs text-slate-500">
                      Wasit: {trn.chiefArbiter}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectTournament(trn)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#0F2342] hover:underline whitespace-nowrap shrink-0"
                    >
                      <span>Detail Hasil</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </article>
              ))}
            </div>

            <div className="mt-5 rounded-lg border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-base font-bold text-[#0F2342]">
                    Direktori Keanggotaan &amp; Klub Batam
                  </h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">
                    Telusuri profil lengkap atlet senior, junior, dan veteran
                    dari 8 kecamatan di Kota Batam beserta riwayat pertandingan.
                  </p>
                </div>
                <Users className="h-6 w-6 shrink-0 text-[#0F2342]" aria-hidden="true" />
              </div>
              <button
                type="button"
                onClick={() => onNavigate('keanggotaan')}
                className="mt-4 inline-flex h-10 items-center gap-1.5 rounded-md border border-[#0F2342] px-4 text-xs font-bold text-[#0F2342] transition-colors hover:bg-[#0F2342] hover:text-white"
              >
                <span>Buka Direktori Anggota</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Jadwal & Hasil Turnamen Summary (only rendered below when news is present) */}
      {news.length > 0 && (
        <section
          className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"
          aria-labelledby="home-tournaments-heading"
        >
          <div className="flex items-baseline justify-between border-b border-slate-200 pb-3">
            <h2
              id="home-tournaments-heading"
              className="text-xl font-bold tracking-tight text-[#0F2342]"
            >
              Jadwal &amp; Hasil Turnamen Kota Batam
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('turnamen')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#B91C1C] hover:underline whitespace-nowrap shrink-0"
            >
              <span>Semua Turnamen</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-5 grid gap-5 md:grid-cols-3">
            {tournaments.slice(0, 3).map((trn) => (
              <article
                key={trn.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <TournamentStatusText status={trn.status} />
                    <span className="font-mono-tabular text-xs font-semibold text-slate-500">
                      {trn.timeControlCategory} · {trn.rounds} Babak
                    </span>
                  </div>
                  <h3 className="mt-3 text-base font-bold leading-snug text-slate-900">
                    {trn.name}
                  </h3>
                  <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                    <p className="flex items-center gap-2">
                      <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      <span>
                        {trn.startDate === trn.endDate
                          ? trn.startDate
                          : `${trn.startDate} – ${trn.endDate}`}
                      </span>
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                      <span>{trn.venue}</span>
                    </p>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3">
                  <span className="text-xs text-slate-500">
                    Wasit: {trn.chiefArbiter}
                  </span>
                  <button
                    type="button"
                    onClick={() => onSelectTournament(trn)}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[#0F2342] hover:underline whitespace-nowrap shrink-0"
                  >
                    <span>Detail Hasil</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Modal Ganti / Tambah Foto Halaman Utama */}
      {photoModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs"
          onClick={() => setPhotoModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="home-photo-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-lg border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3
                id="home-photo-modal-title"
                className="text-base font-extrabold text-[#0F2342]"
              >
                {photoModalMode === 'add'
                  ? 'Tambah Foto Halaman Utama'
                  : 'Ganti Foto Halaman Utama'}
              </h3>
              <button
                type="button"
                aria-label="Tutup dialog foto"
                onClick={() => setPhotoModalOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveHomePhotoModal} className="space-y-4 p-5">
              {photoError && (
                <div
                  role="alert"
                  className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-[#B91C1C]"
                >
                  {photoError}
                </div>
              )}

              <div className="overflow-hidden rounded-md border border-slate-200 bg-slate-100">
                {draftImageUrl ? (
                  <img
                    src={resolveHomePhotoSrc(draftImageUrl)}
                    alt="Pratinjau foto halaman utama"
                    className="aspect-[16/10] w-full object-cover"
                  />
                ) : (
                  <div className="flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 text-xs text-slate-500">
                    <ImagePlus className="h-7 w-7 text-slate-400" aria-hidden="true" />
                    <span>Belum ada foto dipilih</span>
                  </div>
                )}
              </div>

              <div>
                <label
                  htmlFor="home-photo-file-input"
                  className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {uploadingPhoto
                      ? 'Mengompresi foto...'
                      : draftImageUrl
                        ? 'Pilih Foto Lain'
                        : 'Pilih Foto dari Perangkat'}
                  </span>
                </label>
                <input
                  id="home-photo-file-input"
                  data-testid="home-photo-file-input"
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoFileSelected}
                  className="sr-only"
                />
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Format JPG/PNG/WebP. Gambar otomatis dikompresi agar ringan dan
                  dapat disinkronkan ke Cloud.
                </p>
              </div>

              <div>
                <label
                  htmlFor="home-photo-caption-input"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Keterangan Foto
                </label>
                <input
                  id="home-photo-caption-input"
                  type="text"
                  maxLength={240}
                  value={draftCaption}
                  onChange={(e) => setDraftCaption(e.target.value)}
                  placeholder="Contoh: Kejuaraan Catur Terbuka PERCASI Kota Batam 2026"
                  className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm focus:border-[#0F2342] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  onClick={() => setPhotoModalOpen(false)}
                  className="inline-flex h-10 items-center rounded-md border border-slate-300 px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={uploadingPhoto || !draftImageUrl}
                  data-testid="home-photo-save-btn"
                  className="inline-flex h-10 items-center rounded-md bg-[#0F2342] px-5 text-xs font-bold text-white hover:bg-[#173360] disabled:opacity-50"
                >
                  Simpan Foto
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
