import type { User } from 'firebase/auth';
import { useEffect, useRef, useState } from 'react';
import { AboutView } from './components/AboutView';
import { AdminLoginModal } from './components/AdminLoginModal';
import { AdminToolbar, type ProjectSyncStatus } from './components/AdminToolbar';
import { AthleteDetailView } from './components/AthleteDetailView';
import { BackupModal } from './components/BackupModal';
import {
  CloudExcelUploadModal,
  type CloudExcelUploadPayload,
} from './components/CloudExcelUploadModal';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { LeaderboardView } from './components/LeaderboardView';
import { MemberFormModal } from './components/MemberFormModal';
import { MembersView } from './components/MembersView';
import { NewsDetailModal } from './components/NewsDetailModal';
import { NewsView } from './components/NewsView';
import { TournamentDetailModal } from './components/TournamentDetailModal';
import { TournamentsView } from './components/TournamentsView';
import { UploadTournamentModal } from './components/UploadTournamentModal';
import { SEED_PORTAL_DATA } from './data/seedData';
import type {
  Athlete,
  HomePhoto,
  NavSection,
  NewsArticle,
  PortalData,
  Tournament,
} from './types/chess';
import {
  bootstrapCloudIfEmpty,
  checkIsFirebaseAdmin,
  publishPortalDataToCloud,
  signOutFirebaseAdmin,
  subscribeCloudPortalData,
  subscribeFirebaseAuthState,
} from './utils/firebase';
import {
  applyParticipantRenamesToPortalData,
  buildAthleteHash,
  mergeRoundPairings,
  normalizeAthleteName,
  type ParticipantRename,
  parseRouteFromLocation,
  pickAuthoritativePortalData,
  resolveAthleteIdentifierFromSlug,
  stripTitleSuffix,
  syncAthletesFromTournaments,
} from './utils/portalLogic';
import { clearLegacyStaticAdmin, isStaticAdminToken } from './utils/staticAdminAuth';
import {
  fetchPublishedPortalData,
  loadPortalData,
  migratePortalData,
  readIdbPortalSnapshot,
  readLocalPortalSnapshot,
  resetPortalData,
  savePortalData,
  syncPortalDataToServer,
} from './utils/storage';

const LEGACY_ADMIN_SESSION_TOKEN_KEY = 'percasi_batam_admin_session_token_v1';

const SECTION_LABELS: Record<NavSection, string> = {
  beranda: 'Beranda',
  berita: 'Berita',
  keanggotaan: 'Keanggotaan',
  turnamen: 'Turnamen',
  peringkat: 'Peringkat',
  tentang: 'Tentang Kami',
};

export default function App() {
  const initialDataRef = useRef<PortalData | null>(null);
  if (initialDataRef.current === null) {
    initialDataRef.current = loadPortalData();
  }
  const initialRouteRef = useRef<ReturnType<typeof parseRouteFromLocation> | null>(
    null
  );
  if (initialRouteRef.current === null && typeof window !== 'undefined') {
    initialRouteRef.current = parseRouteFromLocation(window.location);
  }

  const [portalData, setPortalData] = useState<PortalData>(
    () => initialDataRef.current!
  );
  const [activeSection, setActiveSection] = useState<NavSection>(
    () => initialRouteRef.current?.section ?? 'beranda'
  );
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [firebaseAdminUser, setFirebaseAdminUser] = useState<User | null>(null);
  const [adminLoginOpen, setAdminLoginOpen] = useState(false);
  const [syncStatus, setSyncStatus] = useState<ProjectSyncStatus>('idle');
  const [syncErrorMessage, setSyncErrorMessage] = useState('');

  const cloudSnapshotRef = useRef<PortalData | null>(null);
  const portalDataRef = useRef<PortalData>(portalData);
  portalDataRef.current = portalData;

  const isCloudAdmin = Boolean(firebaseAdminUser);
  const isAdminMode = Boolean(adminToken || firebaseAdminUser);

  const [selectedAthleteTarget, setSelectedAthleteTarget] = useState<string | null>(
    () => {
      const slug = initialRouteRef.current?.athleteSlug;
      return slug
        ? resolveAthleteIdentifierFromSlug(slug, initialDataRef.current!.athletes)
        : null;
    }
  );
  const [athleteNavStack, setAthleteNavStack] = useState<string[]>([]);
  const [returnTournamentId, setReturnTournamentId] = useState<string | null>(null);

  const [selectedTournament, setSelectedTournament] = useState<Tournament | null>(null);
  const [selectedNews, setSelectedNews] = useState<NewsArticle | null>(null);

  const [memberFormOpen, setMemberFormOpen] = useState(false);
  const [editingAthlete, setEditingAthlete] = useState<Athlete | null>(null);
  const [uploadTournamentOpen, setUploadTournamentOpen] = useState(false);
  const [editingTournament, setEditingTournament] = useState<Tournament | null>(null);
  const [cloudUploadOpen, setCloudUploadOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);

  // Clean up any legacy browser-stored admin credentials or session tokens
  useEffect(() => {
    clearLegacyStaticAdmin();
    try {
      window.sessionStorage.removeItem(LEGACY_ADMIN_SESSION_TOKEN_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Load published static/server JSON fallback & IndexedDB cache (never overwrites newer cloud or local-edited snapshots)
  useEffect(() => {
    let cancelled = false;
    void Promise.all([fetchPublishedPortalData(), readIdbPortalSnapshot()]).then(
      ([publishedData, idbSnapshot]) => {
        if (cancelled || cloudSnapshotRef.current) return;
        const localSnapshot = readLocalPortalSnapshot();
        const localMs = localSnapshot.data
          ? Date.parse(localSnapshot.data.updatedAt) || 0
          : 0;
        const idbMs = idbSnapshot.data
          ? Date.parse(idbSnapshot.data.updatedAt) || 0
          : 0;

        const useIdb =
          Boolean(idbSnapshot.data) &&
          (idbSnapshot.localEdited || idbSnapshot.cloudSynced) &&
          idbMs > localMs;

        const chosenLocalData = useIdb ? idbSnapshot.data : localSnapshot.data;
        const chosenLocalEdited = useIdb
          ? idbSnapshot.localEdited
          : localSnapshot.localEdited;
        const chosenCloudSynced = useIdb
          ? idbSnapshot.cloudSynced
          : localSnapshot.cloudSynced;

        if (!publishedData && !chosenLocalData) return;

        const authoritative = pickAuthoritativePortalData({
          seedData: SEED_PORTAL_DATA,
          publishedData,
          localData: chosenLocalData,
          localEdited: chosenLocalEdited,
          cloudSynced: chosenCloudSynced,
          migrate: migratePortalData,
        });
        setPortalData(authoritative);
        const currentRoute = parseRouteFromLocation(window.location);
        if (currentRoute.athleteSlug) {
          setSelectedAthleteTarget(
            resolveAthleteIdentifierFromSlug(
              currentRoute.athleteSlug,
              authoritative.athletes
            )
          );
        }
      }
    );
    return () => {
      cancelled = true;
    };
  }, []);

  // Subscribe to shared Cloud Firestore state (keeps AI Studio and GitHub Pages identical)
  useEffect(() => {
    const unsubscribe = subscribeCloudPortalData(
      (cloudRaw) => {
        const migratedCloud = migratePortalData(cloudRaw);
        cloudSnapshotRef.current = migratedCloud;

        const { data: localData, localEdited } = readLocalPortalSnapshot();
        const cloudMs = Date.parse(migratedCloud.updatedAt) || 0;
        const localMs = localData ? Date.parse(localData.updatedAt) || 0 : 0;

        if (localEdited && localData && localMs > cloudMs) {
          // Local edit is strictly newer and awaiting cloud push
          return;
        }

        savePortalData(migratedCloud, false);
        setPortalData(migratedCloud);
        const currentRoute = parseRouteFromLocation(window.location);
        if (currentRoute.athleteSlug) {
          setSelectedAthleteTarget(
            resolveAthleteIdentifierFromSlug(
              currentRoute.athleteSlug,
              migratedCloud.athletes
            )
          );
        }
        setSelectedTournament((prev) =>
          prev
            ? migratedCloud.tournaments.find((t) => t.id === prev.id) ?? prev
            : null
        );
      },
      (err) => {
        // Keep cached/seed/published data active if offline, unreachable, or quota-limited
        setSyncErrorMessage(err.message);
      },
      {
        hasLocalCache: () => {
          const local = readLocalPortalSnapshot();
          return Boolean(
            local.data?.athletes?.length &&
              local.data.version === SEED_PORTAL_DATA.version
          );
        },
        onCacheConfirmed: (cloudUpdatedAt) => {
          const { data: localData, localEdited } = readLocalPortalSnapshot();
          if (
            localData &&
            !localEdited &&
            localData.updatedAt === cloudUpdatedAt &&
            !cloudSnapshotRef.current
          ) {
            cloudSnapshotRef.current = migratePortalData(localData);
          }
        },
      }
    );
    return unsubscribe;
  }, []);

  // Observe Firebase Google Admin auth state across page refreshes
  useEffect(() => {
    const unsubscribe = subscribeFirebaseAuthState((user) => {
      if (!user) {
        setFirebaseAdminUser(null);
        return;
      }
      void checkIsFirebaseAdmin(user)
        .then((allowed) => {
          if (!allowed) {
            setFirebaseAdminUser(null);
            return;
          }
          setFirebaseAdminUser(user);
          setSyncStatus('cloud-syncing');
          const currentLocal = portalDataRef.current;
          const { data: localSnapshot, localEdited } = readLocalPortalSnapshot();

          void bootstrapCloudIfEmpty(currentLocal, user, cloudSnapshotRef.current)
            .then(async ({ seeded, cloudData }) => {
              if (seeded) {
                cloudSnapshotRef.current = currentLocal;
                savePortalData(currentLocal, false);
                setSyncStatus('cloud-synced');
                return;
              }
              if (cloudData) {
                const migratedCloud = migratePortalData(cloudData);
                cloudSnapshotRef.current = migratedCloud;
                const cloudMs = Date.parse(migratedCloud.updatedAt) || 0;
                const localMs = localSnapshot
                  ? Date.parse(localSnapshot.updatedAt) || 0
                  : 0;
                const needsCloudUpgradePublish =
                  cloudData.version !== migratedCloud.version;

                if (localEdited && localSnapshot && localMs > cloudMs) {
                  const localMigrated = migratePortalData(localSnapshot);
                  await publishPortalDataToCloud(localMigrated, migratedCloud, user);
                  cloudSnapshotRef.current = localMigrated;
                  savePortalData(localMigrated, false);
                  setPortalData(localMigrated);
                } else if (needsCloudUpgradePublish) {
                  const upgradedForCloud = savePortalData(
                    migratedCloud,
                    true,
                    cloudData.updatedAt
                  );
                  await publishPortalDataToCloud(upgradedForCloud, cloudData, user);
                  cloudSnapshotRef.current = upgradedForCloud;
                  savePortalData(upgradedForCloud, false);
                  setPortalData(upgradedForCloud);
                } else {
                  savePortalData(migratedCloud, false);
                  setPortalData(migratedCloud);
                }
              }
              setSyncErrorMessage('');
              setSyncStatus('cloud-synced');
            })
            .catch((err) => {
              setSyncErrorMessage(err instanceof Error ? err.message : 'Gagal menyinkronkan ke Cloud.');
              setSyncStatus('cloud-error');
            });
        })
        .catch(() => {
          setFirebaseAdminUser(null);
        });
    });
    return unsubscribe;
  }, []);

  // Sync browser Back / Forward / direct hash changes
  useEffect(() => {
    const applyRouteFromBrowser = () => {
      const route = parseRouteFromLocation(window.location);
      if (route.athleteSlug) {
        setSelectedTournament(null);
        setSelectedAthleteTarget(
          resolveAthleteIdentifierFromSlug(
            route.athleteSlug,
            portalDataRef.current.athletes
          )
        );
        setActiveSection('keanggotaan');
      } else {
        setSelectedAthleteTarget(null);
        setAthleteNavStack([]);
        setReturnTournamentId(null);
        setActiveSection(route.section);
      }
    };
    window.addEventListener('hashchange', applyRouteFromBrowser);
    window.addEventListener('popstate', applyRouteFromBrowser);
    return () => {
      window.removeEventListener('hashchange', applyRouteFromBrowser);
      window.removeEventListener('popstate', applyRouteFromBrowser);
    };
  }, []);

  // Keep page document title synchronized with current view / athlete profile
  useEffect(() => {
    if (selectedAthleteTarget) {
      const matched = portalData.athletes.find(
        (a) => a.id === selectedAthleteTarget
      );
      const label = matched?.fullName ?? stripTitleSuffix(selectedAthleteTarget);
      document.title = `${label} · PERCASI Kota Batam`;
    } else if (selectedTournament) {
      document.title = `${selectedTournament.name} · PERCASI Kota Batam`;
    } else {
      document.title =
        activeSection === 'beranda'
          ? 'PERCASI Kota Batam · Portal Resmi Pengkot Batam'
          : `${SECTION_LABELS[activeSection]} · PERCASI Kota Batam`;
    }
  }, [selectedAthleteTarget, selectedTournament, activeSection, portalData.athletes]);

  const formatCloudSyncError = (err: unknown): string => {
    if (err instanceof Error) {
      try {
        const parsed = JSON.parse(err.message) as { error?: string };
        if (parsed.error) return parsed.error;
      } catch {
        // plain error message
      }
      return err.message;
    }
    return 'Gagal menulis ke Cloud Firestore.';
  };

  const commitPortalChange = (
    nextData: PortalData,
    options: { markLocalEdited?: boolean; tokenOverride?: string | null } = {}
  ) => {
    const { markLocalEdited = true, tokenOverride } = options;
    const saved = savePortalData(
      nextData,
      markLocalEdited,
      cloudSnapshotRef.current?.updatedAt
    );
    setPortalData(saved);

    if (firebaseAdminUser) {
      setSyncErrorMessage('');
      setSyncStatus('cloud-syncing');
      void publishPortalDataToCloud(saved, cloudSnapshotRef.current, firebaseAdminUser)
        .then(() => {
          cloudSnapshotRef.current = saved;
          savePortalData(saved, false);
          setSyncStatus('cloud-synced');
        })
        .catch((err) => {
          setSyncErrorMessage(formatCloudSyncError(err));
          setSyncStatus('cloud-error');
        });
      return;
    }

    const activeToken = tokenOverride !== undefined ? tokenOverride : adminToken;
    if (activeToken && !isStaticAdminToken(activeToken) && !activeToken.startsWith('firebase:')) {
      setSyncStatus('syncing');
      void syncPortalDataToServer(saved, activeToken).then((res) => {
        setSyncStatus(res.ok ? 'synced' : 'local-only');
      });
    } else {
      setSyncStatus('local-only');
    }
  };

  const handleForceCloudSync = () => {
    if (!firebaseAdminUser) {
      setAdminLoginOpen(true);
      return;
    }
    const saved = savePortalData(
      portalDataRef.current,
      true,
      cloudSnapshotRef.current?.updatedAt
    );
    setPortalData(saved);
    setSyncErrorMessage('');
    setSyncStatus('cloud-syncing');
    void publishPortalDataToCloud(saved, null, firebaseAdminUser)
      .then(() => {
        cloudSnapshotRef.current = saved;
        savePortalData(saved, false);
        setSyncStatus('cloud-synced');
      })
      .catch((err) => {
        setSyncErrorMessage(formatCloudSyncError(err));
        setSyncStatus('cloud-error');
      });
  };

  const pushBrowserHash = (nextHash: string) => {
    if (typeof window === 'undefined') return;
    if (window.location.hash !== nextHash) {
      window.history.pushState(null, '', nextHash);
    }
  };

  const handleNavigate = (section: NavSection) => {
    setSelectedAthleteTarget(null);
    setAthleteNavStack([]);
    setReturnTournamentId(null);
    setSelectedTournament(null);
    setActiveSection(section);
    pushBrowserHash(`#${section}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAthletePage = (
    identifier: string,
    fromTournamentId?: string
  ) => {
    if (selectedAthleteTarget) {
      setAthleteNavStack((prev) => [...prev, selectedAthleteTarget]);
    } else if (fromTournamentId) {
      setReturnTournamentId(fromTournamentId);
      setSelectedTournament(null);
    } else {
      setReturnTournamentId(null);
    }
    setSelectedAthleteTarget(identifier);
    pushBrowserHash(buildAthleteHash(identifier, portalDataRef.current.athletes));
    window.scrollTo({ top: 0 });
  };

  const handleBackFromAthletePage = () => {
    if (athleteNavStack.length > 0) {
      const prevAthlete = athleteNavStack[athleteNavStack.length - 1];
      setAthleteNavStack((prev) => prev.slice(0, -1));
      setSelectedAthleteTarget(prevAthlete);
      pushBrowserHash(
        buildAthleteHash(prevAthlete, portalDataRef.current.athletes)
      );
      window.scrollTo({ top: 0 });
      return;
    }

    setSelectedAthleteTarget(null);
    if (returnTournamentId) {
      const trn =
        portalData.tournaments.find((t) => t.id === returnTournamentId) ?? null;
      setReturnTournamentId(null);
      setSelectedTournament(trn);
      pushBrowserHash('#turnamen');
    } else {
      pushBrowserHash(`#${activeSection}`);
    }
    window.scrollTo({ top: 0 });
  };

  const handleOpenTournamentById = (tournamentId: string) => {
    const trn = portalData.tournaments.find((t) => t.id === tournamentId) ?? null;
    setSelectedAthleteTarget(null);
    setAthleteNavStack([]);
    setReturnTournamentId(null);
    setActiveSection('turnamen');
    setSelectedTournament(trn);
    pushBrowserHash('#turnamen');
    window.scrollTo({ top: 0 });
  };

  const handleOpenAddMember = () => {
    setEditingAthlete(null);
    setMemberFormOpen(true);
  };

  const handleOpenEditMember = (athlete: Athlete) => {
    setEditingAthlete(athlete);
    setMemberFormOpen(true);
  };

  const getDeletedNameSet = (data: PortalData): Set<string> | undefined => {
    if (!data.deletedAthleteNames || data.deletedAthleteNames.length === 0) {
      return undefined;
    }
    const keys = data.deletedAthleteNames
      .map((n) => normalizeAthleteName(n))
      .filter(Boolean);
    return keys.length > 0 ? new Set(keys) : undefined;
  };

  const handleSaveMember = (athlete: Athlete, isEdit: boolean) => {
    const base = portalDataRef.current;
    const previousAthlete = isEdit
      ? base.athletes.find((a) => a.id === athlete.id)
      : undefined;
    const prevKey = previousAthlete
      ? normalizeAthleteName(previousAthlete.fullName)
      : '';
    const savedKey = normalizeAthleteName(athlete.fullName);
    const nextDeletedIds = (base.deletedAthleteIds ?? []).filter(
      (id) => id !== athlete.id
    );
    const nextDeletedNames = (base.deletedAthleteNames ?? []).filter((name) => {
      const normalized = normalizeAthleteName(name);
      return normalized !== savedKey && (!prevKey || normalized !== prevKey);
    });
    const baseWithMember: PortalData = {
      ...base,
      athletes: isEdit
        ? base.athletes.map((a) => (a.id === athlete.id ? athlete : a))
        : [athlete, ...base.athletes],
      deletedAthleteIds: nextDeletedIds.length > 0 ? nextDeletedIds : undefined,
      deletedAthleteNames: nextDeletedNames.length > 0 ? nextDeletedNames : undefined,
    };

    const renameList: ParticipantRename[] =
      previousAthlete &&
      stripTitleSuffix(previousAthlete.fullName).trim() !==
        stripTitleSuffix(athlete.fullName).trim()
        ? [
            {
              fromName: previousAthlete.fullName,
              toName: athlete.fullName,
            },
          ]
        : [];

    const finalData =
      renameList.length > 0
        ? applyParticipantRenamesToPortalData(baseWithMember, renameList)
        : baseWithMember;

    commitPortalChange(finalData);
    setSelectedTournament((prev) =>
      prev
        ? finalData.tournaments.find((t) => t.id === prev.id) ?? prev
        : null
    );
    if (
      selectedAthleteTarget &&
      (selectedAthleteTarget === athlete.id ||
        (prevKey && normalizeAthleteName(selectedAthleteTarget) === prevKey))
    ) {
      setSelectedAthleteTarget(athlete.id);
      pushBrowserHash(buildAthleteHash(athlete.id, finalData.athletes));
    }
  };

  const handleDeleteMember = (athlete: Athlete) => {
    const base = portalDataRef.current;
    const normalizedKey = normalizeAthleteName(athlete.fullName);
    const nextDeletedIds = Array.from(
      new Set([...(base.deletedAthleteIds ?? []), athlete.id])
    );
    const nextDeletedNames = Array.from(
      new Set([
        ...(base.deletedAthleteNames ?? []),
        ...(normalizedKey ? [normalizedKey] : []),
      ])
    );
    const nextData: PortalData = {
      ...base,
      athletes: base.athletes.filter((a) => a.id !== athlete.id),
      deletedAthleteIds: nextDeletedIds,
      deletedAthleteNames:
        nextDeletedNames.length > 0 ? nextDeletedNames : undefined,
    };
    commitPortalChange(nextData);
    if (editingAthlete?.id === athlete.id) {
      setMemberFormOpen(false);
      setEditingAthlete(null);
    }
    if (
      selectedAthleteTarget === athlete.id ||
      (selectedAthleteTarget &&
        normalizedKey &&
        normalizeAthleteName(selectedAthleteTarget) === normalizedKey)
    ) {
      setSelectedAthleteTarget(null);
      setAthleteNavStack([]);
      setReturnTournamentId(null);
      setActiveSection('keanggotaan');
      pushBrowserHash('#keanggotaan');
    }
  };

  const handleUpdateHomePhotos = (nextPhotos: HomePhoto[]) => {
    const base = portalDataRef.current;
    const nextData: PortalData = {
      ...base,
      homePhotos: nextPhotos,
    };
    commitPortalChange(nextData);
  };

  const handleLogoutAdmin = () => {
    const token = adminToken;
    setAdminToken(null);
    setFirebaseAdminUser(null);
    setSyncStatus('idle');
    setSyncErrorMessage('');
    setMemberFormOpen(false);
    setUploadTournamentOpen(false);
    setEditingTournament(null);
    setBackupOpen(false);
    try {
      window.sessionStorage.removeItem(LEGACY_ADMIN_SESSION_TOKEN_KEY);
    } catch {
      // ignore
    }
    clearLegacyStaticAdmin();
    void signOutFirebaseAdmin();
    if (token && !isStaticAdminToken(token) && !token.startsWith('firebase:')) {
      void fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => {
        // Ignore network errors on logout cleanup
      });
    }
  };

  const handleToggleAdmin = () => {
    if (isAdminMode) {
      handleLogoutAdmin();
    } else {
      setAdminLoginOpen(true);
    }
  };

  const handleAdminAuthSuccess = (
    token: string,
    _username: string,
    firebaseUser?: User
  ) => {
    if (firebaseUser) {
      setFirebaseAdminUser(firebaseUser);
      setAdminToken(null);
      return;
    }

    if (isStaticAdminToken(token)) {
      return;
    }

    setAdminToken(token);
    const { localEdited } = readLocalPortalSnapshot();
    if (localEdited) {
      setSyncStatus('syncing');
      void syncPortalDataToServer(portalData, token).then((res) => {
        setSyncStatus(res.ok ? 'synced' : 'local-only');
      });
    } else {
      setSyncStatus('idle');
    }
  };

  const handleOpenCreateTournament = () => {
    setEditingTournament(null);
    setUploadTournamentOpen(true);
  };

  const handleOpenEditTournament = (tournament: Tournament) => {
    setEditingTournament(tournament);
    setUploadTournamentOpen(true);
  };

  const handleSaveTournament = (
    tournament: Tournament,
    isEdit: boolean,
    renames: ParticipantRename[] = []
  ) => {
    const base = portalDataRef.current;
    const nextTournaments = isEdit
      ? base.tournaments.map((t) => (t.id === tournament.id ? tournament : t))
      : [tournament, ...base.tournaments];
    const draftData: PortalData = {
      ...base,
      tournaments: nextTournaments,
    };
    const propagated =
      renames.length > 0
        ? applyParticipantRenamesToPortalData(draftData, renames)
        : draftData;
    const finalData: PortalData = {
      ...propagated,
      athletes: syncAthletesFromTournaments(
        propagated.athletes,
        propagated.tournaments,
        getDeletedNameSet(propagated)
      ),
    };
    const finalTournament =
      finalData.tournaments.find((t) => t.id === tournament.id) ?? tournament;
    commitPortalChange(finalData);
    setSelectedAthleteTarget(null);
    setAthleteNavStack([]);
    setReturnTournamentId(null);
    setActiveSection('turnamen');
    setSelectedTournament(finalTournament);
    pushBrowserHash('#turnamen');
  };

  const handleUpdateTournamentInPlace = (
    tournament: Tournament,
    renames: ParticipantRename[] = []
  ) => {
    const base = portalDataRef.current;
    const nextTournaments = base.tournaments.map((t) =>
      t.id === tournament.id ? tournament : t
    );
    const draftData: PortalData = {
      ...base,
      tournaments: nextTournaments,
    };
    const propagated =
      renames.length > 0
        ? applyParticipantRenamesToPortalData(draftData, renames)
        : draftData;
    const finalData: PortalData = {
      ...propagated,
      athletes: syncAthletesFromTournaments(
        propagated.athletes,
        propagated.tournaments,
        getDeletedNameSet(propagated)
      ),
    };
    const finalTournament =
      finalData.tournaments.find((t) => t.id === tournament.id) ?? tournament;
    commitPortalChange(finalData);
    setSelectedTournament(finalTournament);
  };

  const handleCloudUploadCredentialVerified = (
    token: string,
    _username: string
  ) => {
    if (isStaticAdminToken(token)) return;
    setAdminToken(token);
  };

  const handleCloudAdminConnected = (user: User) => {
    setFirebaseAdminUser(user);
  };

  const handleConfirmCloudUpload = async (
    payload: CloudExcelUploadPayload
  ): Promise<void> => {
    const activeCloudUser = firebaseAdminUser;
    if (!activeCloudUser) {
      throw new Error(
        'Sinkron Cloud belum aktif. Hubungkan akun Google Admin terlebih dahulu.'
      );
    }

    const parsedMaxRound =
      payload.parsed.detectedRounds.length > 0
        ? Math.max(...payload.parsed.detectedRounds)
        : 0;

    let targetTournament: Tournament;
    let nextTournaments: Tournament[];

    if (payload.targetMode === 'existing') {
      const existing = portalDataRef.current.tournaments.find(
        (t) => t.id === payload.targetTournamentId
      );
      if (!existing) {
        throw new Error('Turnamen tujuan tidak ditemukan.');
      }

      const nextPairings =
        payload.parsed.pairings.length > 0
          ? payload.replaceExistingPairings
            ? payload.parsed.pairings
            : mergeRoundPairings(
                existing.pairings,
                payload.parsed.pairings,
                payload.parsed.detectedRounds
              )
          : existing.pairings;

      const nextStandings =
        payload.parsed.standings.length > 0
          ? payload.parsed.standings
          : existing.standings;

      const nextParticipants =
        nextStandings.length > 0
          ? nextStandings.length
          : Math.max(
              existing.participantsCount,
              existing.initialRankings?.length ?? 0
            );

      targetTournament = {
        ...existing,
        rounds: Math.max(existing.rounds || 1, parsedMaxRound),
        participantsCount: nextParticipants,
        standings: nextStandings,
        pairings: nextPairings,
      };
      nextTournaments = portalDataRef.current.tournaments.map((t) =>
        t.id === existing.id ? targetTournament : t
      );
    } else {
      const meta = payload.newTournamentMeta;
      if (!meta) {
        throw new Error('Detail turnamen baru belum lengkap.');
      }
      const nextStandings = payload.parsed.standings;
      const nextPairings = payload.parsed.pairings;
      targetTournament = {
        id: `trn-${Date.now()}`,
        name: meta.name,
        status: meta.status,
        startDate: meta.startDate,
        endDate: meta.endDate,
        venue: meta.venue,
        timeControlCategory: meta.timeControlCategory,
        timeControlDetail: meta.timeControlDetail,
        rounds: Math.max(meta.rounds, parsedMaxRound, 1),
        chiefArbiter: meta.chiefArbiter,
        organizer: 'Pengkot PERCASI Kota Batam',
        participantsCount: nextStandings.length,
        description:
          meta.description ||
          `Turnamen resmi ${meta.timeControlCategory} di ${meta.venue} di bawah pengawasan Wasit Utama ${meta.chiefArbiter}.`,
        standings: nextStandings,
        pairings: nextPairings,
      };
      nextTournaments = [targetTournament, ...portalDataRef.current.tournaments];
    }

    const nextData: PortalData = {
      ...portalDataRef.current,
      athletes: syncAthletesFromTournaments(
        portalDataRef.current.athletes,
        nextTournaments,
        getDeletedNameSet(portalDataRef.current)
      ),
      tournaments: nextTournaments,
    };

    const saved = savePortalData(
      nextData,
      true,
      cloudSnapshotRef.current?.updatedAt
    );
    setPortalData(saved);
    setSyncErrorMessage('');
    setSyncStatus('cloud-syncing');

    try {
      await publishPortalDataToCloud(
        saved,
        cloudSnapshotRef.current,
        activeCloudUser
      );
      cloudSnapshotRef.current = saved;
      savePortalData(saved, false);
      setSyncStatus('cloud-synced');
    } catch (err) {
      const message = formatCloudSyncError(err);
      setSyncErrorMessage(message);
      setSyncStatus('cloud-error');
      throw new Error(message);
    }

    if (
      adminToken &&
      !isStaticAdminToken(adminToken) &&
      !adminToken.startsWith('firebase:')
    ) {
      void syncPortalDataToServer(saved, adminToken);
    }

    setSelectedAthleteTarget(null);
    setAthleteNavStack([]);
    setReturnTournamentId(null);
    setActiveSection('turnamen');
    setSelectedTournament(targetTournament);
    pushBrowserHash('#turnamen');
  };

  const handleRestoreData = async (
    restored: PortalData
  ): Promise<{ ok: boolean; error?: string }> => {
    try {
      const migrated = migratePortalData(restored);
      const saved = savePortalData(
        migrated,
        true,
        cloudSnapshotRef.current?.updatedAt
      );
      setPortalData(saved);

      if (firebaseAdminUser) {
        setSyncErrorMessage('');
        setSyncStatus('cloud-syncing');
        try {
          await publishPortalDataToCloud(saved, cloudSnapshotRef.current, firebaseAdminUser);
          cloudSnapshotRef.current = saved;
          savePortalData(saved, false);
          setSyncStatus('cloud-synced');
          return { ok: true };
        } catch (err) {
          const message = formatCloudSyncError(err);
          setSyncErrorMessage(message);
          setSyncStatus('cloud-error');
          return { ok: false, error: message };
        }
      }

      if (adminToken && !isStaticAdminToken(adminToken) && !adminToken.startsWith('firebase:')) {
        setSyncStatus('syncing');
        const res = await syncPortalDataToServer(saved, adminToken);
        setSyncStatus(res.ok ? 'synced' : 'local-only');
        if (!res.ok) {
          return {
            ok: false,
            error: res.error || 'Gagal menyimpan hasil pemulihan ke server.',
          };
        }
        return { ok: true };
      }

      setSyncStatus('local-only');
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error:
          err instanceof Error && err.message
            ? err.message
            : 'Gagal memproses berkas backup JSON.',
      };
    }
  };

  const handleResetSeed = () => {
    const fresh = resetPortalData();
    setPortalData(fresh);
    if (firebaseAdminUser) {
      setSyncStatus('cloud-syncing');
      void publishPortalDataToCloud(fresh, cloudSnapshotRef.current, firebaseAdminUser)
        .then(() => {
          cloudSnapshotRef.current = fresh;
          setSyncStatus('cloud-synced');
        })
        .catch(() => {
          setSyncStatus('cloud-error');
        });
    } else if (adminToken && !isStaticAdminToken(adminToken)) {
      setSyncStatus('syncing');
      void syncPortalDataToServer(fresh, adminToken).then((res) => {
        setSyncStatus(res.ok ? 'synced' : 'local-only');
      });
    } else if (isStaticAdminToken(adminToken)) {
      setSyncStatus('local-only');
    } else {
      setSyncStatus('idle');
    }
  };

  const returnTournament = returnTournamentId
    ? portalData.tournaments.find((t) => t.id === returnTournamentId)
    : undefined;
  const backLabel =
    athleteNavStack.length > 0
      ? 'Kembali ke Atlet Sebelumnya'
      : returnTournament
        ? `Kembali ke ${returnTournament.name}`
        : `Kembali ke ${SECTION_LABELS[activeSection]}`;

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Header
        activeSection={activeSection}
        onNavigate={handleNavigate}
        isAdminMode={isAdminMode}
        onToggleAdmin={handleToggleAdmin}
        onOpenCloudUpload={() => setCloudUploadOpen(true)}
      />

      {isAdminMode && (
        <AdminToolbar
          syncStatus={syncStatus}
          syncErrorMessage={syncErrorMessage}
          isCloudAdmin={isCloudAdmin}
          onConnectCloudAdmin={() => setAdminLoginOpen(true)}
          onForceCloudSync={handleForceCloudSync}
          onAddMember={handleOpenAddMember}
          onUploadTournament={handleOpenCreateTournament}
          onOpenCloudUpload={() => setCloudUploadOpen(true)}
          onOpenBackup={() => setBackupOpen(true)}
          onExitAdmin={handleLogoutAdmin}
        />
      )}

      <main className="flex-1">
        {selectedAthleteTarget ? (
          <AthleteDetailView
            athleteIdentifier={selectedAthleteTarget}
            athletes={portalData.athletes}
            tournaments={portalData.tournaments}
            isAdminMode={isAdminMode}
            backLabel={backLabel}
            onBack={handleBackFromAthletePage}
            onSelectAthlete={(name) => handleOpenAthletePage(name)}
            onEditMember={handleOpenEditMember}
            onDeleteMember={handleDeleteMember}
            onSelectTournament={handleOpenTournamentById}
          />
        ) : (
          <>
            {activeSection === 'beranda' && (
              <HomeView
                athletes={portalData.athletes}
                tournaments={portalData.tournaments}
                news={portalData.news}
                homePhotos={portalData.homePhotos}
                isAdminMode={isAdminMode}
                onUpdateHomePhotos={handleUpdateHomePhotos}
                onNavigate={handleNavigate}
                onSelectAthlete={(athlete) => handleOpenAthletePage(athlete.id)}
                onSelectTournament={setSelectedTournament}
                onSelectNews={setSelectedNews}
              />
            )}

            {activeSection === 'berita' && (
              <NewsView
                news={portalData.news}
                onSelectNews={setSelectedNews}
              />
            )}

            {activeSection === 'keanggotaan' && (
              <MembersView
                athletes={portalData.athletes}
                isAdminMode={isAdminMode}
                onSelectAthlete={(athlete) => handleOpenAthletePage(athlete.id)}
                onAddMember={handleOpenAddMember}
                onEditMember={handleOpenEditMember}
                onDeleteMember={handleDeleteMember}
              />
            )}

            {activeSection === 'turnamen' && (
              <TournamentsView
                tournaments={portalData.tournaments}
                athletes={portalData.athletes}
                isAdminMode={isAdminMode}
                onSelectTournament={setSelectedTournament}
                onSelectAthlete={(name) => handleOpenAthletePage(name)}
                onUploadTournament={handleOpenCreateTournament}
                onOpenCloudUpload={() => setCloudUploadOpen(true)}
                onEditTournament={handleOpenEditTournament}
              />
            )}

            {activeSection === 'peringkat' && (
              <LeaderboardView
                athletes={portalData.athletes}
                onSelectAthlete={(athlete) => handleOpenAthletePage(athlete.id)}
              />
            )}

            {activeSection === 'tentang' && (
              <AboutView
                athletes={portalData.athletes}
                onSelectAthlete={(athlete) => handleOpenAthletePage(athlete.id)}
              />
            )}
          </>
        )}
      </main>

      <Footer onNavigate={handleNavigate} />

      <TournamentDetailModal
        tournament={selectedTournament}
        athletes={portalData.athletes}
        isAdminMode={isAdminMode}
        onClose={() => setSelectedTournament(null)}
        onSelectAthlete={(name, tournamentId) =>
          handleOpenAthletePage(name, tournamentId)
        }
        onEditTournament={handleOpenEditTournament}
        onUpdateTournament={handleUpdateTournamentInPlace}
      />

      <NewsDetailModal
        article={selectedNews}
        onClose={() => setSelectedNews(null)}
      />

      <MemberFormModal
        isOpen={memberFormOpen}
        editingAthlete={editingAthlete}
        onClose={() => setMemberFormOpen(false)}
        onSave={handleSaveMember}
      />

      <UploadTournamentModal
        isOpen={uploadTournamentOpen}
        editingTournament={editingTournament}
        athletes={portalData.athletes}
        onClose={() => {
          setUploadTournamentOpen(false);
          setEditingTournament(null);
        }}
        onSaveTournament={handleSaveTournament}
      />

      <CloudExcelUploadModal
        isOpen={cloudUploadOpen}
        tournaments={portalData.tournaments}
        athletes={portalData.athletes}
        isCloudAdmin={isCloudAdmin}
        cloudAdminEmail={firebaseAdminUser?.email}
        onClose={() => setCloudUploadOpen(false)}
        onCredentialVerified={handleCloudUploadCredentialVerified}
        onCloudConnected={handleCloudAdminConnected}
        onConfirmUpload={handleConfirmCloudUpload}
      />

      <BackupModal
        isOpen={backupOpen}
        portalData={portalData}
        onClose={() => setBackupOpen(false)}
        onRestoreData={handleRestoreData}
        onResetToSeed={handleResetSeed}
      />

      <AdminLoginModal
        isOpen={adminLoginOpen}
        onClose={() => setAdminLoginOpen(false)}
        onSuccess={handleAdminAuthSuccess}
      />
    </div>
  );
}
