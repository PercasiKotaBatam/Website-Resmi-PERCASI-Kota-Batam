import {
  DARWIN_CUP_INITIAL_RANKINGS,
  DARWIN_CUP_STANDINGS,
  FIRDAUS_CUP_INITIAL_RANKINGS,
  FIRDAUS_CUP_ROUND_1_PAIRINGS,
  FIRDAUS_CUP_ROUND_2_PAIRINGS,
  FIRDAUS_CUP_ROUND_3_PAIRINGS,
  FIRDAUS_CUP_ROUND_4_PAIRINGS,
  FIRDAUS_CUP_ROUND_5_PAIRINGS,
  FIRDAUS_CUP_ROUND_6_PAIRINGS,
  FIRDAUS_CUP_ROUND_7_PAIRINGS,
  FIRDAUS_CUP_STANDINGS,
  SEED_ATHLETES,
  SEED_PORTAL_DATA,
  SEED_TOURNAMENTS,
} from '../data/seedData';
import type { Athlete, HomePhoto, InitialRankEntry, PortalData } from '../types/chess';
import {
  ALL_SUBCATEGORY_OPTIONS,
  applyKnownJuniorSdProfiles,
  areAthleteNamesEquivalent,
  CITY_OPTIONS,
  inferAthleteCity,
  normalizeAthleteName,
  normalizePairingResult,
  pickAuthoritativePortalData,
  resolvePlayerMasterTitle,
  resolvePublicAssetUrl,
  stripTitleSuffix,
  syncAthletesFromTournaments,
  validatePortalBackup,
} from './portalLogic';

const STORAGE_KEY = 'percasi_batam_portal_v3';
const STORAGE_META_KEY = 'percasi_batam_portal_meta_v3';
const IDB_NAME = 'percasi_batam_portal_idb_v1';
const IDB_STORE = 'snapshots';
const IDB_KEY = 'latest';

interface PortalStorageMeta {
  localEdited: boolean;
  cloudSynced?: boolean;
  updatedAt?: string;
}

const FIRDAUS_CUP_CANONICAL_PAIRINGS = [
  ...FIRDAUS_CUP_ROUND_1_PAIRINGS,
  ...FIRDAUS_CUP_ROUND_2_PAIRINGS,
  ...FIRDAUS_CUP_ROUND_3_PAIRINGS,
  ...FIRDAUS_CUP_ROUND_4_PAIRINGS,
  ...FIRDAUS_CUP_ROUND_5_PAIRINGS,
  ...FIRDAUS_CUP_ROUND_6_PAIRINGS,
  ...FIRDAUS_CUP_ROUND_7_PAIRINGS,
];

const REMOVED_TOURNAMENT_IDS = new Set([
  'trn-rapid-walikota-2026',
  'trn-sirkuit-sekupang-2026',
]);

const REMOVED_NEWS_IDS = new Set([
  'news-01',
  'news-02',
  'news-03',
  'news-04',
]);

const LEGACY_PRE_SPLIT_VERSIONS = new Set(['1.0', '2.0', '3.0', '3.1']);

const SEED_ATHLETE_BY_NAME = new Map<string, Athlete>(
  SEED_ATHLETES.map((a) => [normalizeAthleteName(a.fullName), a])
);

function enrichInitialRankingsMasterTitles(
  entries: InitialRankEntry[],
  athletes: Athlete[]
): InitialRankEntry[] {
  return entries.map((row) => {
    const resolved = resolvePlayerMasterTitle(row.name, athletes, row.title);
    const cleanName = stripTitleSuffix(row.name);
    if (!resolved) {
      return cleanName !== row.name ? { ...row, name: cleanName } : row;
    }
    return {
      ...row,
      name: cleanName,
      title: resolved,
    };
  });
}

export function migratePortalData(data: PortalData): PortalData {
  const safeAthletes = Array.isArray(data.athletes) ? data.athletes : [];
  const safeTournaments = Array.isArray(data.tournaments) ? data.tournaments : [];
  const safeNews = Array.isArray(data.news) ? data.news : [];
  const deletedAthleteIds = Array.isArray(data.deletedAthleteIds)
    ? Array.from(
        new Set(
          data.deletedAthleteIds
            .map((id) => String(id ?? '').trim())
            .filter(Boolean)
        )
      )
    : [];
  const deletedAthleteNames = Array.isArray(data.deletedAthleteNames)
    ? Array.from(
        new Set(
          data.deletedAthleteNames
            .map((name) => normalizeAthleteName(String(name ?? '')))
            .filter(Boolean)
        )
      )
    : [];
  const deletedIdSet = new Set<string>(deletedAthleteIds);
  const deletedNameSet = new Set<string>(deletedAthleteNames);

  const scoreAthleteId = (id: string): number => {
    if (!id) return 0;
    if (id.startsWith('ath-pengurus-')) return 100;
    if (/^ath-\d+$/.test(id)) return 90;
    if (/^ath-fc-\d+$/.test(id)) return 80;
    if (/^ath-dc-\d+$/.test(id)) return 70;
    if (/^ath-fc-init-\d+$/.test(id)) return 60;
    if (/-(?:ir|st)-/.test(id)) return 40;
    if (/-p\d+-|^ath-sync-/.test(id)) return 10;
    return 55;
  };

  const mergeAthletePair = (existing: Athlete, incoming: Athlete): Athlete => {
    const seedMatch =
      SEED_ATHLETE_BY_NAME.get(normalizeAthleteName(existing.fullName)) ??
      SEED_ATHLETE_BY_NAME.get(normalizeAthleteName(incoming.fullName)) ??
      SEED_ATHLETES.find((s) => s.id === existing.id || s.id === incoming.id);

    const existingBetterId =
      seedMatch && existing.id === seedMatch.id
        ? true
        : seedMatch && incoming.id === seedMatch.id
          ? false
          : scoreAthleteId(existing.id) >= scoreAthleteId(incoming.id);

    const primary = existingBetterId ? existing : incoming;
    const secondary = existingBetterId ? incoming : existing;

    const pickBetterClub = (aClub?: string, bClub?: string): string => {
      const ca = (aClub ?? '').trim();
      const cb = (bClub ?? '').trim();
      const validA = Boolean(ca && ca !== '-');
      const validB = Boolean(cb && cb !== '-');
      if (validA && !validB) return ca;
      if (validB && !validA) return cb;
      if (!validA && !validB) return '-';
      if (
        cb.length > ca.length &&
        cb.toLowerCase().includes(ca.toLowerCase())
      ) {
        return cb;
      }
      return ca;
    };

    const resolvedCity =
      primary.city && CITY_OPTIONS.includes(primary.city) && primary.city !== 'Kota Batam'
        ? primary.city
        : secondary.city &&
            CITY_OPTIONS.includes(secondary.city) &&
            secondary.city !== 'Kota Batam'
          ? secondary.city
          : primary.city || secondary.city || 'Kota Batam';

    const pickBetterDistrict = (): Athlete['district'] => {
      if (resolvedCity !== 'Kota Batam') return '-';
      const dPrimary = primary.district;
      const dSecondary = secondary.district;
      const isSpecific = (d?: Athlete['district']): boolean =>
        Boolean(d && d !== '-' && d !== 'Batam Kota');
      if (isSpecific(dPrimary)) return dPrimary;
      if (isSpecific(dSecondary)) return dSecondary;
      if (dPrimary && dPrimary !== '-') return dPrimary;
      if (dSecondary && dSecondary !== '-') return dSecondary;
      return 'Batam Kota';
    };

    const pickCanonicalName = (): string => {
      const pNorm = normalizeAthleteName(primary.fullName);
      const sNorm = normalizeAthleteName(secondary.fullName);
      if (
        seedMatch?.fullName &&
        (primary.id !== seedMatch.id ||
          primary.fullName.toLowerCase() === primary.fullName)
      ) {
        return seedMatch.fullName;
      }
      if (pNorm === sNorm) {
        if (primary.fullName.toLowerCase() === pNorm) return primary.fullName;
        if (secondary.fullName.toLowerCase() === sNorm) return secondary.fullName;
      }
      if (
        secondary.fullName.length > primary.fullName.length &&
        secondary.fullName.toLowerCase().startsWith(primary.fullName.toLowerCase())
      ) {
        return secondary.fullName;
      }
      return primary.fullName;
    };

    const isGenericParticipantBio = (bio?: string): boolean =>
      !bio || /^Atlet catur (?:terdaftar|asal .* terdaftar)/i.test(bio.trim());

    const mergedBio =
      !isGenericParticipantBio(primary.bio)
        ? primary.bio
        : !isGenericParticipantBio(secondary.bio)
          ? secondary.bio
          : primary.bio || secondary.bio;

    const mergedStatus: Athlete['federationStatus'] =
      primary.federationStatus === 'Pengurus' ||
      secondary.federationStatus === 'Pengurus'
        ? 'Pengurus'
        : 'Atlet';

    return {
      ...secondary,
      ...primary,
      id:
        seedMatch && (primary.id === seedMatch.id || secondary.id === seedMatch.id)
          ? seedMatch.id
          : primary.id,
      fullName: pickCanonicalName(),
      title: primary.title !== 'Non-Gelar' ? primary.title : secondary.title,
      subCategory: primary.subCategory ?? secondary.subCategory,
      coachTitle: primary.coachTitle ?? secondary.coachTitle,
      arbiterTitle: primary.arbiterTitle ?? secondary.arbiterTitle,
      committeeRole: primary.committeeRole ?? secondary.committeeRole,
      photoUrl: primary.photoUrl ?? secondary.photoUrl,
      birthDate: primary.birthDate ?? secondary.birthDate,
      birthYear: primary.birthYear ?? secondary.birthYear,
      club: pickBetterClub(primary.club, secondary.club),
      city: resolvedCity,
      district: pickBetterDistrict(),
      bio: mergedBio,
      federationStatus: mergedStatus,
      ratings: {
        standard: Math.max(primary.ratings?.standard ?? 0, secondary.ratings?.standard ?? 0),
        rapid: Math.max(primary.ratings?.rapid ?? 0, secondary.ratings?.rapid ?? 0),
        blitz: Math.max(primary.ratings?.blitz ?? 0, secondary.ratings?.blitz ?? 0),
      },
      tournamentHistory:
        (primary.tournamentHistory?.length ?? 0) >= (secondary.tournamentHistory?.length ?? 0)
          ? primary.tournamentHistory
          : secondary.tournamentHistory,
    };
  };

  const dedupedAthletes: Athlete[] = [];
  const athleteIndexByKey = new Map<string, number>();
  const athleteIndexById = new Map<string, number>();

  safeAthletes.forEach((a) => {
    const legacy = a as Athlete & { percasiId?: string; fideId?: string };
    const {
      percasiId: _percasiId,
      fideId: _fideId,
      committeeRole: _restCommitteeRole,
      ...rest
    } = legacy;
    if (rest.id && deletedIdSet.has(rest.id)) {
      return;
    }
    let normalizedFullName = stripTitleSuffix(rest.fullName);
    if (rest.id === 'ath-pengurus-sek' && /^muh\.?\s+baihaqi$/i.test(normalizedFullName)) {
      normalizedFullName = 'Muhammad Baihaqi';
    } else if (rest.id === 'ath-pengurus-ws2' && /^yurika\s+f\.?\s+angelia$/i.test(normalizedFullName)) {
      normalizedFullName = 'Yurika Fauzia Angelia';
    } else if (rest.id === 'ath-pengurus-wasit3' && /^henny\s+ginting$/i.test(normalizedFullName)) {
      normalizedFullName = 'Henny Refelita Ginting';
    } else if (rest.id === 'ath-fc-046' && /^ismail\s+yudi$/i.test(normalizedFullName)) {
      normalizedFullName = 'Isma Yudi';
    } else if (rest.id === 'ath-pengurus-humas' && /^fahrizal$/i.test(normalizedFullName)) {
      return;
    }
    const key = normalizeAthleteName(normalizedFullName);
    if (
      key &&
      (deletedNameSet.has(key) ||
        deletedAthleteNames.some((del) =>
          areAthleteNamesEquivalent(normalizedFullName, del)
        ))
    ) {
      return;
    }

    const canonicalNameMatch = key ? SEED_ATHLETE_BY_NAME.get(key) : undefined;
    const seedMatch =
      canonicalNameMatch ?? SEED_ATHLETES.find((s) => s.id === rest.id);
    const resolvedCity =
      rest.city && CITY_OPTIONS.includes(rest.city)
        ? rest.city
        : seedMatch?.city ?? inferAthleteCity(rest.club);
    const resolvedDistrict =
      resolvedCity !== 'Kota Batam' && (!rest.district || rest.district === 'Batam Kota')
        ? '-'
        : rest.district;

    let committeeRole = _restCommitteeRole?.trim()
      ? _restCommitteeRole.trim()
      : seedMatch?.committeeRole;
    if (
      rest.id === 'ath-pengurus-ws2' &&
      committeeRole === 'Wakil Sekretaris PERCASI Kota Batam'
    ) {
      committeeRole = 'Wakil Sekretaris 2 PERCASI Kota Batam';
    } else if (
      key === 'paraden pakpahan' &&
      committeeRole === 'Koordinator Bidang Pertandingan dan Wasit PERCASI Kota Batam'
    ) {
      committeeRole = undefined;
    }
    const coachTitle = rest.coachTitle ?? seedMatch?.coachTitle;
    const arbiterTitle = rest.arbiterTitle ?? seedMatch?.arbiterTitle;
    const isPreMembershipSplit =
      !data.version || LEGACY_PRE_SPLIT_VERSIONS.has(data.version);
    const resolvedStatus: Athlete['federationStatus'] =
      rest.federationStatus === 'Pengurus'
        ? 'Pengurus'
        : isPreMembershipSplit && seedMatch?.federationStatus === 'Pengurus'
          ? 'Pengurus'
          : 'Atlet';
    const validSubCategory =
      rest.subCategory && ALL_SUBCATEGORY_OPTIONS.includes(rest.subCategory)
        ? rest.subCategory
        : undefined;

    const preparedAthlete: Athlete = {
      ...rest,
      fullName: normalizedFullName,
      ...(validSubCategory ? { subCategory: validSubCategory } : {}),
      ...(coachTitle ? { coachTitle } : {}),
      ...(arbiterTitle ? { arbiterTitle } : {}),
      ...(committeeRole ? { committeeRole } : {}),
      city: resolvedCity,
      district: resolvedDistrict,
      ratings: rest.ratings ?? { standard: 0, rapid: 0, blitz: 0 },
      federationStatus: resolvedStatus,
      tournamentHistory: (Array.isArray(rest.tournamentHistory)
        ? rest.tournamentHistory
        : []
      ).filter(
        (rec) =>
          rec.tournamentName !== 'Batam Rapid Open — Piala Wali Kota 2026' &&
          !/^kejurkot\s+catur\s+kota\s+batam\s+2026$/i.test(
            (rec.tournamentName || '').trim()
          )
      ),
    };

    const existingIdxById = rest.id ? athleteIndexById.get(rest.id) : undefined;
    const existingIdxByKey = key ? athleteIndexByKey.get(key) : undefined;
    const existingIdxByEquiv =
      existingIdxById === undefined && existingIdxByKey === undefined
        ? dedupedAthletes.findIndex((existing) =>
            areAthleteNamesEquivalent(existing.fullName, preparedAthlete.fullName)
          )
        : -1;

    const existingIdx =
      existingIdxById ??
      existingIdxByKey ??
      (existingIdxByEquiv >= 0 ? existingIdxByEquiv : undefined);

    if (existingIdx !== undefined) {
      const merged = mergeAthletePair(dedupedAthletes[existingIdx]!, preparedAthlete);
      dedupedAthletes[existingIdx] = merged;
      const mergedKey = normalizeAthleteName(merged.fullName);
      if (mergedKey) athleteIndexByKey.set(mergedKey, existingIdx);
      if (key) athleteIndexByKey.set(key, existingIdx);
      if (merged.id) athleteIndexById.set(merged.id, existingIdx);
      if (rest.id) athleteIndexById.set(rest.id, existingIdx);
      return;
    }

    const newIdx = dedupedAthletes.length;
    dedupedAthletes.push(preparedAthlete);
    if (key) athleteIndexByKey.set(key, newIdx);
    const canonicalPreparedKey = normalizeAthleteName(preparedAthlete.fullName);
    if (canonicalPreparedKey) athleteIndexByKey.set(canonicalPreparedKey, newIdx);
    if (preparedAthlete.id) athleteIndexById.set(preparedAthlete.id, newIdx);
  });

  const existingNames = new Set(
    dedupedAthletes.map((a) => normalizeAthleteName(a.fullName))
  );
  const existingIds = new Set(dedupedAthletes.map((a) => a.id));
  const missingSeedAthletes = SEED_ATHLETES.filter((seedAth) => {
    const seedKey = normalizeAthleteName(seedAth.fullName);
    return (
      !deletedIdSet.has(seedAth.id) &&
      !deletedNameSet.has(seedKey) &&
      !deletedAthleteNames.some((del) =>
        areAthleteNamesEquivalent(seedAth.fullName, del)
      ) &&
      !existingNames.has(seedKey) &&
      !existingIds.has(seedAth.id) &&
      !dedupedAthletes.some((a) =>
        areAthleteNamesEquivalent(a.fullName, seedAth.fullName)
      )
    );
  });
  const mergedAthletes = [...dedupedAthletes, ...missingSeedAthletes];

  const migratedTournaments = safeTournaments
    .filter((t) => !REMOVED_TOURNAMENT_IDS.has(t.id))
    .map((t) => {
      const safeStandings = Array.isArray(t.standings) ? t.standings : [];
      const safePairings = Array.isArray(t.pairings) ? t.pairings : [];
      const isDarwinCup =
        t.id === 'trn-darwin-cup-2026' || /\bdarwin\s*cup/i.test(t.name);

      if (isDarwinCup) {
        const hasLegacyTagorSeed =
          Array.isArray(t.initialRankings) &&
          t.initialRankings.length === DARWIN_CUP_INITIAL_RANKINGS.length &&
          t.initialRankings.some(
            (row) => normalizeAthleteName(row.name) === 'tagor tambunan'
          );
        const needsDarwinInitialUpgrade =
          !Array.isArray(t.initialRankings) ||
          t.initialRankings.length === 0 ||
          t.initialRankings.some(
            (row) => row.gender === undefined && row.clubCity === undefined
          ) ||
          hasLegacyTagorSeed;
        const resolvedInitial = needsDarwinInitialUpgrade
          ? DARWIN_CUP_INITIAL_RANKINGS
          : enrichInitialRankingsMasterTitles(t.initialRankings!, mergedAthletes);
        const needsDarwinStandingsUpgrade = safeStandings.length === 0;
        const resolvedStandings = needsDarwinStandingsUpgrade
          ? DARWIN_CUP_STANDINGS
          : safeStandings;
        return {
          ...t,
          status:
            needsDarwinStandingsUpgrade && t.status !== 'Selesai'
              ? ('Selesai' as const)
              : t.status,
          description:
            needsDarwinStandingsUpgrade &&
            t.description ===
              'Daftar peserta dan peringkat awal resmi turnamen Darwin Cup 2026.'
              ? 'Klasemen akhir dan daftar peringkat awal resmi turnamen Darwin Cup 2026.'
              : t.description,
          participantsCount: Math.max(
            needsDarwinInitialUpgrade ? DARWIN_CUP_INITIAL_RANKINGS.length : 0,
            resolvedInitial.length,
            resolvedStandings.length
          ),
          initialRankings: resolvedInitial,
          standings: resolvedStandings,
          pairings: safePairings,
        };
      }

      if (t.id !== 'trn-kejurkot-2026') {
        return {
          ...t,
          ...(Array.isArray(t.initialRankings)
            ? {
                initialRankings: enrichInitialRankingsMasterTitles(
                  t.initialRankings,
                  mergedAthletes
                ),
              }
            : {}),
          standings: safeStandings,
          pairings: safePairings.map((pairing) => ({
            ...pairing,
            result: normalizePairingResult(pairing.result),
          })),
        };
      }
      const isLegacyNameOrTc =
        t.name === 'Kejurkot Catur Kota Batam 2026' ||
        t.timeControlCategory === 'Standard';
      const isLegacyVenueOrDate =
        t.venue === 'Atrium Utama DC Mall Batam' ||
        t.startDate === '14 Nov 2026';
      const needsFirdausInitialUpgrade =
        !Array.isArray(t.initialRankings) ||
        t.initialRankings.length === 0 ||
        t.initialRankings.some(
          (row) => row.gender === undefined && row.clubCity === undefined
        );
      return {
        ...t,
        name: isLegacyNameOrTc ? 'Firdaus Cup 2026' : t.name,
        startDate: isLegacyVenueOrDate ? '5 Juli 2026' : t.startDate,
        endDate: isLegacyVenueOrDate ? '5 Juli 2026' : t.endDate,
        venue: isLegacyVenueOrDate
          ? 'Kampung Tua Belian, Batam Center, Kota Batam'
          : t.venue,
        chiefArbiter:
          t.chiefArbiter === 'WN Agus Kurniawan, FA' && isLegacyVenueOrDate
            ? 'Aldriyanto Syarif, PNP, WNM'
            : t.chiefArbiter,
        timeControlCategory: isLegacyNameOrTc ? 'Catur Cepat' : t.timeControlCategory,
        timeControlDetail: isLegacyNameOrTc
          ? '10 menit + 3 detik'
          : t.timeControlDetail,
        description: isLegacyNameOrTc ? '' : t.description,
        initialRankings: needsFirdausInitialUpgrade
          ? FIRDAUS_CUP_INITIAL_RANKINGS
          : enrichInitialRankingsMasterTitles(t.initialRankings!, mergedAthletes),
        standings: (safeStandings.length === 0 ? FIRDAUS_CUP_STANDINGS : safeStandings).map(
          (row) => (row.name === 'Ismail Yudi' ? { ...row, name: 'Isma Yudi' } : row)
        ),
        pairings: (
          safePairings.length === 0 ||
          safePairings.some(
            (p, i) =>
              safePairings.findIndex(
                (q, j) =>
                  j !== i &&
                  q.round === p.round &&
                  (q.board === p.board ||
                    normalizeAthleteName(q.whiteName) ===
                      normalizeAthleteName(p.whiteName) ||
                    normalizeAthleteName(q.blackName) ===
                      normalizeAthleteName(p.blackName))
              ) >= 0
          )
            ? FIRDAUS_CUP_CANONICAL_PAIRINGS
            : safePairings
        ).map((pairing) => ({
          ...pairing,
          ...(pairing.whiteName === 'Ismail Yudi' ? { whiteName: 'Isma Yudi' } : {}),
          ...(pairing.blackName === 'Ismail Yudi' ? { blackName: 'Isma Yudi' } : {}),
        })),
      };
    });

  const hasDarwinCup = migratedTournaments.some(
    (t) => t.id === 'trn-darwin-cup-2026' || /\bdarwin\s*cup/i.test(t.name)
  );
  const darwinSeed = SEED_TOURNAMENTS.find(
    (t) => t.id === 'trn-darwin-cup-2026'
  );
  if (!hasDarwinCup && darwinSeed) {
    migratedTournaments.push(darwinSeed);
  }

  const syncedAthletes = applyKnownJuniorSdProfiles(
    syncAthletesFromTournaments(
      mergedAthletes,
      migratedTournaments,
      deletedNameSet
    )
  );

  const normalizedHomePhotos: HomePhoto[] | undefined = Array.isArray(data.homePhotos)
    ? data.homePhotos
        .filter(
          (item): item is HomePhoto =>
            Boolean(
              item &&
                typeof item.id === 'string' &&
                item.id.trim().length > 0 &&
                typeof item.imageUrl === 'string' &&
                item.imageUrl.trim().length > 0
            )
        )
        .map((item, idx) => ({
          id: item.id.trim(),
          imageUrl: item.imageUrl,
          caption: typeof item.caption === 'string' ? item.caption : '',
          order: typeof item.order === 'number' && !Number.isNaN(item.order) ? item.order : idx,
          createdAt:
            typeof item.createdAt === 'string' && item.createdAt.trim()
              ? item.createdAt
              : new Date().toISOString(),
        }))
        .sort((a, b) => a.order - b.order)
    : undefined;

  return {
    ...data,
    version: SEED_PORTAL_DATA.version,
    athletes: syncedAthletes,
    tournaments: migratedTournaments,
    news: safeNews.filter((n) => !REMOVED_NEWS_IDS.has(n.id)),
    ...(normalizedHomePhotos ? { homePhotos: normalizedHomePhotos } : {}),
    ...(deletedAthleteIds.length > 0 ? { deletedAthleteIds } : { deletedAthleteIds: undefined }),
    ...(deletedAthleteNames.length > 0 ? { deletedAthleteNames } : { deletedAthleteNames: undefined }),
  };
}

function openPortalIdb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeIdbPortalSnapshot(record: {
  data: PortalData;
  localEdited: boolean;
  cloudSynced: boolean;
}): Promise<void> {
  const db = await openPortalIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(record, IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function readIdbPortalSnapshot(): Promise<{
  data: PortalData | null;
  localEdited: boolean;
  cloudSynced: boolean;
}> {
  const db = await openPortalIdb();
  if (!db) {
    return { data: null, localEdited: false, cloudSynced: false };
  }
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_KEY);
      req.onsuccess = () => {
        db.close();
        const raw = req.result as
          | { data?: PortalData; localEdited?: boolean; cloudSynced?: boolean }
          | undefined;
        if (
          raw?.data &&
          Array.isArray(raw.data.athletes) &&
          Array.isArray(raw.data.tournaments) &&
          Array.isArray(raw.data.news)
        ) {
          resolve({
            data: raw.data,
            localEdited: Boolean(raw.localEdited),
            cloudSynced: Boolean(raw.cloudSynced ?? !raw.localEdited),
          });
        } else {
          resolve({ data: null, localEdited: false, cloudSynced: false });
        }
      };
      req.onerror = () => {
        db.close();
        resolve({ data: null, localEdited: false, cloudSynced: false });
      };
    } catch {
      db.close();
      resolve({ data: null, localEdited: false, cloudSynced: false });
    }
  });
}

async function clearIdbPortalSnapshot(): Promise<void> {
  const db = await openPortalIdb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export function readLocalPortalSnapshot(): {
  data: PortalData | null;
  localEdited: boolean;
  cloudSynced: boolean;
} {
  if (typeof window === 'undefined') {
    return { data: null, localEdited: false, cloudSynced: false };
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { data: null, localEdited: false, cloudSynced: false };
    }
    const validation = validatePortalBackup(raw);
    if (!validation.valid || !validation.data) {
      return { data: null, localEdited: false, cloudSynced: false };
    }
    let localEdited = false;
    let cloudSynced = false;
    const rawMeta = window.localStorage.getItem(STORAGE_META_KEY);
    if (rawMeta) {
      const parsedMeta = JSON.parse(rawMeta) as Partial<PortalStorageMeta>;
      localEdited = Boolean(parsedMeta.localEdited);
      cloudSynced =
        Boolean(parsedMeta.cloudSynced) ||
        (!localEdited &&
          Boolean(parsedMeta.updatedAt) &&
          parsedMeta.updatedAt === validation.data.updatedAt);
    }
    return { data: validation.data, localEdited, cloudSynced };
  } catch {
    return { data: null, localEdited: false, cloudSynced: false };
  }
}

export function loadPortalData(): PortalData {
  const { data, localEdited, cloudSynced } = readLocalPortalSnapshot();
  return pickAuthoritativePortalData({
    seedData: SEED_PORTAL_DATA,
    localData: data,
    localEdited,
    cloudSynced,
    migrate: migratePortalData,
  });
}

export function savePortalData(
  data: PortalData,
  markLocalEdited = true,
  minFloorIso?: string
): PortalData {
  let nextUpdatedAt = data.updatedAt;
  if (markLocalEdited) {
    const seedMs = Date.parse(SEED_PORTAL_DATA.updatedAt) || 0;
    const dataMs = Date.parse(data.updatedAt) || 0;
    const floorMs = minFloorIso ? Date.parse(minFloorIso) || 0 : 0;
    const existingLocal = readLocalPortalSnapshot().data;
    const existingMs = existingLocal ? Date.parse(existingLocal.updatedAt) || 0 : 0;
    const monotonicMs = Math.max(
      Date.now(),
      seedMs + 1000,
      dataMs + 1000,
      floorMs + 1000,
      existingMs + 1000
    );
    nextUpdatedAt = new Date(monotonicMs).toISOString();
  }

  const payload: PortalData = {
    ...data,
    version: markLocalEdited
      ? SEED_PORTAL_DATA.version
      : data.version || SEED_PORTAL_DATA.version,
    updatedAt: nextUpdatedAt,
  };
  const cloudSynced = !markLocalEdited;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      const meta: PortalStorageMeta = {
        localEdited: markLocalEdited,
        cloudSynced,
        updatedAt: payload.updatedAt,
      };
      window.localStorage.setItem(STORAGE_META_KEY, JSON.stringify(meta));
    } catch {
      // Ignore storage errors if private browsing or 5MB localStorage limit blocks persistence
    }
    void writeIdbPortalSnapshot({
      data: payload,
      localEdited: markLocalEdited,
      cloudSynced,
    });
  }
  return payload;
}

export function resetPortalData(): PortalData {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(STORAGE_META_KEY);
    } catch {
      // Ignore storage errors if private browsing blocks persistence
    }
    void clearIdbPortalSnapshot();
  }
  return SEED_PORTAL_DATA;
}

export async function fetchPublishedPortalData(): Promise<PortalData | null> {
  const tryParseUrl = async (url: string): Promise<PortalData | null> => {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      const contentType = res.headers.get('content-type') || '';
      if (!res.ok || !contentType.includes('application/json')) return null;
      const text = await res.text();
      const validation = validatePortalBackup(text);
      if (!validation.valid || !validation.data) return null;
      return validation.data;
    } catch {
      return null;
    }
  };

  const liveServerData = await tryParseUrl(`/api/portal-data?v=${Date.now()}`);
  if (liveServerData) {
    return liveServerData;
  }

  const staticUrl = `${resolvePublicAssetUrl('data/portal-data.json')}?v=${Date.now()}`;
  return tryParseUrl(staticUrl);
}

export async function syncPortalDataToServer(
  data: PortalData,
  adminToken: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/portal-data', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      let errMsg = 'Gagal menyinkronkan data ke repositori proyek.';
      try {
        const body = (await res.json()) as { error?: string };
        if (body.error) errMsg = body.error;
      } catch {
        // ignore JSON parse failure on non-JSON response (e.g. static host 404/405)
      }
      return { ok: false, error: errMsg };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Server penyinkronan tidak tersedia pada hosting statis.' };
  }
}

export async function compressImageToBase64(
  file: File,
  maxDimension = 360,
  quality = 0.8
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.onload = () => {
      const dataUrl = String(reader.result ?? '');
      const img = new Image();
      img.onerror = () => reject(new Error('Berkas bukan gambar yang valid.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export async function compressHomePhotoToBase64(file: File): Promise<string> {
  const attempts: [number, number][] = [
    [1080, 0.72],
    [900, 0.64],
    [760, 0.56],
    [600, 0.48],
  ];
  for (const [maxDim, quality] of attempts) {
    const compressed = await compressImageToBase64(file, maxDim, quality);
    if (compressed.length <= 160000) {
      return compressed;
    }
  }
  for (const [maxDim, quality] of attempts) {
    const compressed = await compressImageToBase64(file, maxDim, quality);
    if (compressed.length <= 320000) {
      return compressed;
    }
  }
  throw new Error(
    'Ukuran gambar terlalu besar untuk disinkronkan ke Cloud. Pilih gambar dengan resolusi lebih kecil.'
  );
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadBinaryFile(
  filename: string,
  bytes: Uint8Array,
  mimeType: string
): void {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
