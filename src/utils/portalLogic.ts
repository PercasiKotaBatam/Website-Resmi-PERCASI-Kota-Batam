import * as XLSX from 'xlsx';
import type {
  ArbiterTitleCode,
  Athlete,
  AthleteCategory,
  AthleteCategoryGroup,
  AthleteGenderFilter,
  AthleteMembershipType,
  AthleteSubCategory,
  BatamDistrict,
  CoachTitleCode,
  InitialRankEntry,
  JuniorSubCategory,
  KepriCity,
  MemberDirectoryTab,
  NavSection,
  NewsArticle,
  PortalData,
  RatingCategory,
  RoundPairing,
  StandingEntry,
  TitleCode,
  Tournament,
  VeteranSubCategory,
} from '../types/chess';

export interface AthleteFilterOptions {
  query?: string;
  membershipType?: MemberDirectoryTab | 'Semua';
  title?: TitleCode | 'Semua';
  coachTitle?: CoachTitleCode | 'Semua';
  arbiterTitle?: ArbiterTitleCode | 'Semua';
  category?: AthleteCategory | 'Semua';
  categoryGroup?: AthleteCategoryGroup | 'Semua';
  subCategory?: AthleteSubCategory | 'Semua';
  gender?: AthleteGenderFilter;
  city?: KepriCity | 'Semua';
  district?: BatamDistrict | 'Semua';
}

export type RatingSortField = 'rating' | 'name';
export type SortDirection = 'asc' | 'desc';

export const TITLE_OPTIONS: TitleCode[] = [
  'GM',
  'IM',
  'FM',
  'WFM',
  'NM',
  'MP',
  'AGM',
  'AIM',
  'AFM',
  'ACM',
  'Non-Gelar',
];

export const COACH_TITLE_OPTIONS: CoachTitleCode[] = [
  'FST',
  'FT',
  'FI',
  'NI',
  'DI',
  'PN',
  'PNM',
  'PNP',
];

export const ARBITER_TITLE_OPTIONS: ArbiterTitleCode[] = [
  'IA',
  'FA',
  'NA',
  'WN',
  'WNM',
  'WNP',
];

export const MEMBERSHIP_TYPE_OPTIONS: AthleteMembershipType[] = [
  'Atlet',
  'Pengurus',
];

export const MEMBER_DIRECTORY_TABS: MemberDirectoryTab[] = [
  'Atlet',
  'Pengurus',
  'Pelatih',
  'Wasit',
];

export const GENDER_OPTIONS: ('Putra' | 'Putri')[] = ['Putra', 'Putri'];

export const CATEGORY_GROUP_OPTIONS: AthleteCategoryGroup[] = [
  'Junior',
  'Senior',
  'Veteran',
];

export const JUNIOR_SUBCATEGORY_OPTIONS: JuniorSubCategory[] = [
  'KU-7',
  'KU-8',
  'KU-9',
  'KU-10',
  'KU-11',
  'KU-12',
  'KU-13',
  'KU-14',
  'KU-15',
  'KU-16',
  'KU-17',
  'KU-18',
  'KU-19',
  'KU-20',
];

export const VETERAN_SUBCATEGORY_OPTIONS: VeteranSubCategory[] = [
  'V-50',
  'V-65',
  'V-75',
];

export const ALL_SUBCATEGORY_OPTIONS: AthleteSubCategory[] = [
  ...JUNIOR_SUBCATEGORY_OPTIONS,
  ...VETERAN_SUBCATEGORY_OPTIONS,
];

export const CATEGORY_OPTIONS: AthleteCategory[] = [
  'Junior',
  'Senior',
  'Veteran',
];

export const CITY_OPTIONS: KepriCity[] = [
  'Anambas',
  'Bintan',
  'Karimun',
  'Kota Batam',
  'Lingga',
  'Natuna',
  'Tanjung Pinang',
];

export const DISTRICT_OPTIONS: BatamDistrict[] = [
  'Batam Kota',
  'Sekupang',
  'Lubuk Baja',
  'Batu Aji',
  'Bengkong',
  'Nongsa',
  'Sungai Beduk',
  'Sagulung',
];

export function inferAthleteCity(rawValue?: string): KepriCity {
  const lower = (rawValue ?? '').trim().toLowerCase();
  if (!lower) return 'Kota Batam';
  if (lower.includes('tanjung pinang') || lower.includes('tanjungpinang')) {
    return 'Tanjung Pinang';
  }
  if (lower.includes('anambas')) return 'Anambas';
  if (lower.includes('bintan')) return 'Bintan';
  if (lower.includes('karimun')) return 'Karimun';
  if (lower.includes('lingga')) return 'Lingga';
  if (lower.includes('natuna')) return 'Natuna';
  return 'Kota Batam';
}

export function mapClubCityToAthleteLocation(rawClubCity?: string): {
  city: KepriCity;
  district: Athlete['district'];
  club: string;
} {
  const raw = (rawClubCity ?? '').trim();
  const lower = raw.toLowerCase();
  if (lower.includes('tanjung pinang') || lower.includes('tanjungpinang')) {
    return { city: 'Tanjung Pinang', district: '-', club: '-' };
  }
  if (lower.includes('bintan')) {
    return { city: 'Bintan', district: '-', club: '-' };
  }
  if (lower.includes('lingga')) {
    return { city: 'Lingga', district: '-', club: '-' };
  }
  if (lower.includes('karimun')) {
    return { city: 'Karimun', district: '-', club: '-' };
  }
  if (lower.includes('natuna')) {
    return { city: 'Natuna', district: '-', club: '-' };
  }
  if (lower.includes('anambas')) {
    return { city: 'Anambas', district: '-', club: '-' };
  }
  if (lower === 'sagulung' || lower === 'kec. sagulung') {
    return { city: 'Kota Batam', district: 'Sagulung', club: '-' };
  }
  if (lower === 'sekupang' || lower === 'kec. sekupang') {
    return { city: 'Kota Batam', district: 'Sekupang', club: '-' };
  }
  if (lower === 'batu aji' || lower === 'kec. batu aji') {
    return { city: 'Kota Batam', district: 'Batu Aji', club: '-' };
  }
  if (lower === 'lubuk baja' || lower === 'kec. lubuk baja') {
    return { city: 'Kota Batam', district: 'Lubuk Baja', club: '-' };
  }
  if (lower === 'batam kota' || lower === 'kec. batam kota') {
    return { city: 'Kota Batam', district: 'Batam Kota', club: '-' };
  }
  if (
    lower === 'sei beduk' ||
    lower === 'sungai beduk' ||
    lower === 'kec. sungai beduk' ||
    lower === 'kec. sei beduk'
  ) {
    return { city: 'Kota Batam', district: 'Sungai Beduk', club: '-' };
  }
  if (lower === 'bengkong' || lower === 'kec. bengkong') {
    return { city: 'Kota Batam', district: 'Bengkong', club: '-' };
  }
  if (lower === 'nongsa' || lower === 'kec. nongsa') {
    return { city: 'Kota Batam', district: 'Nongsa', club: '-' };
  }
  if (lower === 'junior' || lower === 'batu ampar' || !raw || raw === '-') {
    return { city: 'Kota Batam', district: 'Batam Kota', club: '-' };
  }
  return { city: 'Kota Batam', district: 'Batam Kota', club: raw };
}

export function getAthleteCity(
  athlete: Pick<Athlete, 'city' | 'club'>
): KepriCity {
  if (athlete.city && CITY_OPTIONS.includes(athlete.city)) {
    return athlete.city;
  }
  return inferAthleteCity(athlete.club);
}

export function formatAthleteLocation(athlete: {
  club?: string;
  city?: string;
  district?: string;
}): string {
  const city = athlete.city || 'Kota Batam';
  const parts: string[] = [];
  if (athlete.club && athlete.club !== '-') {
    parts.push(athlete.club);
  }
  if (
    city === 'Kota Batam' &&
    athlete.district &&
    athlete.district !== '-'
  ) {
    parts.push(`Kec. ${athlete.district}`);
  }
  parts.push(city);
  return parts.join(' · ');
}

export function getAthleteCategoryParts(
  athlete: Pick<Athlete, 'category' | 'subCategory'>
): {
  group: AthleteCategoryGroup;
  subCategory?: AthleteSubCategory;
} {
  if (
    athlete.category === 'Junior' ||
    athlete.category === 'Junior U-18' ||
    athlete.category === 'Junior U-14'
  ) {
    const inferredSub: AthleteSubCategory | undefined =
      athlete.subCategory &&
      (JUNIOR_SUBCATEGORY_OPTIONS as string[]).includes(athlete.subCategory)
        ? athlete.subCategory
        : athlete.category === 'Junior U-18'
          ? 'KU-18'
          : athlete.category === 'Junior U-14'
            ? 'KU-14'
            : undefined;
    return { group: 'Junior', subCategory: inferredSub };
  }
  if (athlete.category === 'Veteran') {
    const validSub =
      athlete.subCategory &&
      (VETERAN_SUBCATEGORY_OPTIONS as string[]).includes(athlete.subCategory)
        ? athlete.subCategory
        : undefined;
    return { group: 'Veteran', subCategory: validSub };
  }
  return { group: 'Senior' };
}

export function formatAthleteCategoryLabel(
  athlete: Pick<Athlete, 'category' | 'subCategory' | 'gender'>
): string {
  const { group, subCategory } = getAthleteCategoryParts(athlete);
  if (group === 'Junior') {
    return subCategory ? `Junior · ${subCategory}` : 'Junior';
  }
  if (group === 'Veteran') {
    return subCategory ? `Veteran · ${subCategory}` : 'Veteran';
  }
  return athlete.gender ? `Senior ${athlete.gender}` : 'Senior';
}

export function isAthletePengurus(athlete: Pick<Athlete, 'federationStatus'>): boolean {
  return athlete.federationStatus === 'Pengurus';
}

export function filterAthletes(
  athletes: Athlete[],
  options: AthleteFilterOptions
): Athlete[] {
  const normalizedQuery = (options.query ?? '').trim().toLowerCase();

  return athletes.filter((athlete) => {
    const city = getAthleteCity(athlete);
    const resolvedRole = resolveAthleteCommitteeRole(
      athlete.fullName,
      athlete.committeeRole
    );
    const isPengurusRecord = athlete.federationStatus === 'Pengurus';
    if (options.membershipType && options.membershipType !== 'Semua') {
      if (options.membershipType === 'Pengurus') {
        if (!isPengurusRecord && !resolvedRole) {
          return false;
        }
      } else if (options.membershipType === 'Pelatih') {
        if (!athlete.coachTitle) {
          return false;
        }
      } else if (options.membershipType === 'Wasit') {
        if (!athlete.arbiterTitle) {
          return false;
        }
      } else if (options.membershipType === 'Atlet') {
        if (isPengurusRecord) {
          return false;
        }
      }
    }
    if (options.gender && options.gender !== 'Semua' && athlete.gender !== options.gender) {
      return false;
    }
    if (options.title && options.title !== 'Semua' && athlete.title !== options.title) {
      return false;
    }
    if (
      options.coachTitle &&
      options.coachTitle !== 'Semua' &&
      athlete.coachTitle !== options.coachTitle
    ) {
      return false;
    }
    if (
      options.arbiterTitle &&
      options.arbiterTitle !== 'Semua' &&
      athlete.arbiterTitle !== options.arbiterTitle
    ) {
      return false;
    }
    const catParts = getAthleteCategoryParts(athlete);
    if (
      options.categoryGroup &&
      options.categoryGroup !== 'Semua' &&
      catParts.group !== options.categoryGroup
    ) {
      return false;
    }
    if (
      options.subCategory &&
      options.subCategory !== 'Semua' &&
      catParts.subCategory !== options.subCategory
    ) {
      return false;
    }
    if (options.category && options.category !== 'Semua') {
      if (
        options.category === 'Junior' ||
        options.category === 'Senior' ||
        options.category === 'Veteran'
      ) {
        if (catParts.group !== options.category) return false;
      } else if (athlete.category !== options.category) {
        return false;
      }
    }
    if (options.city && options.city !== 'Semua' && city !== options.city) {
      return false;
    }
    if (
      options.district &&
      options.district !== 'Semua' &&
      athlete.district !== options.district
    ) {
      return false;
    }
    if (normalizedQuery) {
      const searchable = [
        athlete.fullName,
        athlete.club,
        city,
        athlete.district !== '-' ? athlete.district : '',
        athlete.title,
        athlete.coachTitle ?? '',
        athlete.arbiterTitle ?? '',
        catParts.group,
        catParts.subCategory ?? '',
        resolvedRole ?? '',
      ]
        .join(' ')
        .toLowerCase();
      if (!searchable.includes(normalizedQuery)) {
        return false;
      }
    }
    return true;
  });
}

export function sortRatings(
  athletes: Athlete[],
  ratingCategory: RatingCategory,
  sortBy: RatingSortField = 'rating',
  sortDir: SortDirection = 'desc'
): Athlete[] {
  const multiplier = sortDir === 'asc' ? 1 : -1;
  return [...athletes].sort((a, b) => {
    if (sortBy === 'rating') {
      const diff = a.ratings[ratingCategory] - b.ratings[ratingCategory];
      if (diff !== 0) return diff * multiplier;
      return a.fullName.localeCompare(b.fullName, 'id');
    }
    return a.fullName.localeCompare(b.fullName, 'id') * multiplier;
  });
}

export function getTopAthletes(
  athletes: Athlete[],
  ratingCategory: RatingCategory,
  limit = 5
): Athlete[] {
  const activeAthletes = athletes.filter((a) => a.federationStatus !== 'Pengurus');
  return sortRatings(activeAthletes, ratingCategory, 'rating', 'desc').slice(0, limit);
}

export function formatRatingDelta(delta: number): string {
  if (delta > 0) return `+${delta}`;
  if (delta < 0) return `${delta}`;
  return '0';
}

export function getInitials(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'PB';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const TOURNAMENT_MONTH_MAP: Record<string, number> = {
  jan: 0,
  januari: 0,
  january: 0,
  feb: 1,
  februari: 1,
  february: 1,
  peb: 1,
  pebruari: 1,
  mar: 2,
  maret: 2,
  march: 2,
  apr: 3,
  april: 3,
  mei: 4,
  may: 4,
  jun: 5,
  juni: 5,
  june: 5,
  jul: 6,
  juli: 6,
  july: 6,
  agu: 7,
  agustus: 7,
  agt: 7,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  okt: 9,
  oktober: 9,
  oct: 9,
  october: 9,
  nov: 10,
  nop: 10,
  november: 10,
  des: 11,
  desember: 11,
  dec: 11,
  december: 11,
};

export function parseTournamentDateTimestamp(rawDate?: string): number {
  const cleaned = String(rawDate ?? '').trim();
  if (!cleaned) return 0;

  // ISO format YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = cleaned.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const year = Number.parseInt(isoMatch[1], 10);
    const month = Number.parseInt(isoMatch[2], 10) - 1;
    const day = Number.parseInt(isoMatch[3], 10);
    return Date.UTC(year, Math.max(0, Math.min(11, month)), Math.max(1, Math.min(31, day)));
  }

  // Numeric DD/MM/YYYY or DD-MM-YYYY
  const dmyNumMatch = cleaned.match(/\b(\d{1,2})[-/](\d{1,2})[-/](\d{4})\b/);
  if (dmyNumMatch) {
    const day = Number.parseInt(dmyNumMatch[1], 10);
    const month = Number.parseInt(dmyNumMatch[2], 10) - 1;
    const year = Number.parseInt(dmyNumMatch[3], 10);
    return Date.UTC(year, Math.max(0, Math.min(11, month)), Math.max(1, Math.min(31, day)));
  }

  // Indonesian / English date strings e.g. "28 November 2026", "5 Juli 2026", "28 - 29 Nov 2026", "November 2026"
  const namedMonthRegex = /(?:(\d{1,2})\s*(?:[-–—]\s*\d{1,2}\s*)?)?([A-Za-z]+)[.,\s]+(\d{4})/g;
  let match: RegExpExecArray | null;
  while ((match = namedMonthRegex.exec(cleaned)) !== null) {
    const monthKey = match[2].toLowerCase();
    if (monthKey in TOURNAMENT_MONTH_MAP) {
      const day = match[1] ? Number.parseInt(match[1], 10) : 1;
      const month = TOURNAMENT_MONTH_MAP[monthKey];
      const year = Number.parseInt(match[3], 10);
      return Date.UTC(year, month, Math.max(1, Math.min(31, day)));
    }
  }

  // Year-only fallback e.g. "2026"
  const yearOnlyMatch = cleaned.match(/\b(19\d{2}|20\d{2})\b/);
  if (yearOnlyMatch) {
    return Date.UTC(Number.parseInt(yearOnlyMatch[1], 10), 0, 1);
  }

  const nativeMs = Date.parse(cleaned);
  return Number.isFinite(nativeMs) ? nativeMs : 0;
}

export function sortTournamentsByDateDesc(tournaments: Tournament[]): Tournament[] {
  return tournaments
    .map((trn, index) => ({
      trn,
      index,
      startMs: parseTournamentDateTimestamp(trn.startDate),
      endMs: parseTournamentDateTimestamp(trn.endDate),
    }))
    .sort((a, b) => {
      if (b.startMs !== a.startMs) return b.startMs - a.startMs;
      if (b.endMs !== a.endMs) return b.endMs - a.endMs;
      return a.index - b.index;
    })
    .map((item) => item.trn);
}

export function filterTournaments(
  tournaments: Tournament[],
  query: string,
  status: Tournament['status'] | 'Semua' = 'Semua'
): Tournament[] {
  const q = query.trim().toLowerCase();
  const filtered = tournaments.filter((t) => {
    if (status !== 'Semua' && t.status !== status) return false;
    if (!q) return true;
    return [t.name, t.venue, t.chiefArbiter, t.timeControlCategory]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
  return sortTournamentsByDateDesc(filtered);
}

export interface StandingsParseResult {
  standings: StandingEntry[];
  errors: string[];
}

function splitDelimitedLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

export function parseStandingsCsv(csvText: string): StandingsParseResult {
  const rawLines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (rawLines.length === 0) {
    return { standings: [], errors: ['Berkas CSV kosong atau tidak memiliki baris data.'] };
  }

  const headerLine = rawLines[0];
  const commaCount = (headerLine.match(/,/g) ?? []).length;
  const semiCount = (headerLine.match(/;/g) ?? []).length;
  const delimiter = semiCount > commaCount ? ';' : ',';

  const matrix = rawLines.map((line) => splitDelimitedLine(line, delimiter));
  return parseStandingsMatrix(matrix);
}

export function parseStandingsJson(jsonText: string): StandingsParseResult {
  try {
    const parsed: unknown = JSON.parse(jsonText);
    const list = Array.isArray(parsed)
      ? parsed
      : typeof parsed === 'object' &&
          parsed !== null &&
          'standings' in parsed &&
          Array.isArray((parsed as { standings: unknown }).standings)
        ? (parsed as { standings: unknown[] }).standings
        : null;

    if (!list) {
      return {
        standings: [],
        errors: ['Format JSON harus berupa array pemain atau objek dengan properti "standings".'],
      };
    }

    const standings: StandingEntry[] = [];
    const errors: string[] = [];

    list.forEach((item, index) => {
      if (typeof item !== 'object' || item === null) {
        errors.push(`Entri ke-${index + 1} bukan objek yang valid.`);
        return;
      }
      const record = item as Record<string, unknown>;
      const name = String(record.name ?? record.nama ?? '').trim();
      if (!name) {
        errors.push(`Entri ke-${index + 1}: Properti "name" wajib diisi.`);
        return;
      }
      const rank = Number(record.rank ?? record.peringkat ?? index + 1);
      const points = Number(record.points ?? record.poin ?? 0);
      const buchholz = Number(record.buchholz ?? record.tb1 ?? 0);
      const ratingChange = Number(record.ratingChange ?? record.perubahan ?? 0);
      const title = String(record.title ?? record.gelar ?? 'Non-Gelar').trim() || 'Non-Gelar';
      const club = String(record.club ?? record.klub ?? 'Batam').trim() || 'Batam';
      const percasiId = record.percasiId ? String(record.percasiId).trim() : undefined;

      standings.push({
        rank: Number.isFinite(rank) ? rank : index + 1,
        title,
        name,
        club,
        points: Number.isFinite(points) ? points : 0,
        buchholz: Number.isFinite(buchholz) ? buchholz : 0,
        ratingChange: Number.isFinite(ratingChange) ? ratingChange : 0,
        percasiId,
      });
    });

    standings.sort((a, b) => a.rank - b.rank);
    return { standings, errors };
  } catch {
    return { standings: [], errors: ['Berkas JSON tidak dapat diurai. Periksa sintaks JSON Anda.'] };
  }
}

export function generateSampleCsvTemplate(): string {
  return [
    'Rank,S. No.,Name,Rating,FED,Club/Subdistrict,Pts.,Res,BH,SB,PS,Rating +/-',
    '1,1,Godfrid Harry Mollyson Siregar,2243,INA,Semanggi Chess Club,6.5,0,31.5,"31,5",27,14',
    '2,2,Nurdin Simanjuntak,1960,INA,-,6.0,0,30.0,"28,0",25,10',
    '3,3,Sahat Sitanggang,2033,INA,-,5.5,0,29.5,"25,5",24,8',
    '4,4,Suhandri,1992,INA,-,5.0,0,28.0,"23,0",21,5',
    '5,5,Hadi Hartoni Sembiring,0,INA,-,4.5,0,27.5,"20,5",19,6',
    '6,6,Jon Toni,0,INA,Semanggi Chess Club,4.0,0,25.0,"17,0",16,4',
  ].join('\n');
}

function parseNumericScore(raw: unknown): number {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) ? raw : Number.NaN;
  }
  const str = String(raw ?? '')
    .trim()
    .replace(/½/g, '.5')
    .replace(',', '.');
  if (!str) return Number.NaN;
  if (str === '.5') return 0.5;
  return Number.parseFloat(str);
}

function normalizeHeaderToken(cell: unknown): string {
  return String(cell ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

export function parseStandingsMatrix(rows: unknown[][]): StandingsParseResult {
  const nonEmptyRows = rows.filter((row) =>
    row.some((cell) => String(cell ?? '').trim() !== '')
  );

  if (nonEmptyRows.length === 0) {
    return {
      standings: [],
      errors: ['Berkas Excel kosong atau tidak memiliki baris data.'],
    };
  }

  let headerRowIdx = nonEmptyRows.findIndex((row) => {
    const tokens = row.map(normalizeHeaderToken);
    const hasNameCol = tokens.some((t) =>
      ['nama', 'name', 'pemain', 'player', 'namapemain'].includes(t)
    );
    const hasMetricCol = tokens.some((t) =>
      ['peringkat', 'rank', 'rk', 'pos', 'pts', 'poin', 'points', 'skor', 'score', 'sno', 'no'].includes(t)
    );
    return hasNameCol && hasMetricCol;
  });

  const hasHeaderRow = headerRowIdx >= 0;
  if (headerRowIdx < 0) {
    headerRowIdx = 0;
  }

  const headers = nonEmptyRows[headerRowIdx].map(normalizeHeaderToken);

  const findExactOrPartialIdx = (
    exactList: string[],
    partialList: string[],
    fallback: number
  ): number => {
    if (!hasHeaderRow) return fallback;
    const exactIdx = headers.findIndex((h) => exactList.includes(h));
    if (exactIdx >= 0) return exactIdx;
    const partialIdx = headers.findIndex((h) =>
      partialList.some((p) => h.includes(p))
    );
    return partialIdx >= 0 ? partialIdx : -1;
  };

  const sNoIdx = findExactOrPartialIdx(['sno', 'noawal', 'seed', 'startno'], ['sno', 'seed'], -1);
  const rankIdx = findExactOrPartialIdx(
    ['peringkat', 'rank', 'rk', 'pos', 'no'],
    ['peringkat', 'rank', 'pos'],
    0
  );
  const titleIdx = findExactOrPartialIdx(['gelar', 'title', 'tit'], ['gelar', 'title'], 1);
  const nameIdx = findExactOrPartialIdx(
    ['nama', 'name', 'pemain', 'player', 'namapemain'],
    ['nama', 'name', 'pemain', 'player'],
    2
  );
  const clubIdx = findExactOrPartialIdx(
    ['clubsubdistrict', 'citysubdistrict', 'subdistrict', 'klub', 'club', 'kecamatan', 'kota'],
    ['clubsubdistrict', 'citysubdistrict', 'subdistrict', 'klub', 'club', 'kecamatan', 'kota'],
    3
  );
  const ratingIdx = findExactOrPartialIdx(
    ['rating', 'rtg', 'elo'],
    ['rating', 'rtg'],
    -1
  );
  const fedIdx = findExactOrPartialIdx(['fed', 'federasi'], ['fed'], -1);
  const categoryIdx = findExactOrPartialIdx(
    ['category', 'kategori', 'type', 'kat'],
    ['category', 'kategori'],
    -1
  );
  const pointsIdx = findExactOrPartialIdx(
    ['poin', 'points', 'pts', 'skor', 'score'],
    ['poin', 'pts', 'skor', 'score'],
    4
  );
  const deIdx = findExactOrPartialIdx(['de'], [], -1);
  const resIdx = findExactOrPartialIdx(['res', 'result', 'hasil'], [], -1);
  const buchholzIdx = findExactOrPartialIdx(
    ['buchholz', 'bh', 'tb1', 'tb'],
    ['buchholz', 'tb1'],
    5
  );
  const sbIdx = findExactOrPartialIdx(['sb', 'sonnebornberger'], ['sb'], -1);
  const psIdx = findExactOrPartialIdx(['ps', 'progressive'], [], -1);
  const rawDeltaColIdx = hasHeaderRow
    ? nonEmptyRows[headerRowIdx].findIndex((cell) =>
        /\+\/-/.test(String(cell ?? ''))
      )
    : -1;
  const deltaIdx =
    rawDeltaColIdx >= 0
      ? rawDeltaColIdx
      : findExactOrPartialIdx(
          ['perubahan', 'perubahanrating', 'ratingchange', 'delta', 'chg'],
          ['perubahan', 'ratingchange', 'delta', 'chg'],
          6
        );
  const idIdx = findExactOrPartialIdx(
    ['percasiid', 'idpercasi', 'fideid', 'id'],
    ['percasiid', 'idpercasi'],
    -1
  );

  const dataRows = hasHeaderRow
    ? nonEmptyRows.slice(headerRowIdx + 1)
    : nonEmptyRows;

  if (dataRows.length === 0) {
    return {
      standings: [],
      errors: ['Berkas Excel hanya berisi judul kolom tanpa data peringkat pemain.'],
    };
  }

  const standings: StandingEntry[] = [];
  const errors: string[] = [];

  dataRows.forEach((cols, idx) => {
    const rowNumber = headerRowIdx + idx + (hasHeaderRow ? 2 : 1);
    const name = nameIdx >= 0 ? String(cols[nameIdx] ?? '').trim() : '';
    if (!name) {
      errors.push(`Baris ${rowNumber}: Nama pemain wajib diisi.`);
      return;
    }

    const rawRank = rankIdx >= 0 ? String(cols[rankIdx] ?? '').trim() : '';
    const parsedRank = rawRank ? Number.parseInt(rawRank, 10) : standings.length + 1;

    const rawPointsCell = pointsIdx >= 0 ? cols[pointsIdx] : 0;
    const rawPointsStr = String(rawPointsCell ?? '').trim();
    const parsedPoints =
      pointsIdx >= 0 && rawPointsStr !== ''
        ? parseNumericScore(rawPointsCell)
        : 0;

    if (Number.isNaN(parsedPoints)) {
      errors.push(`Baris ${rowNumber}: Nilai poin "${rawPointsStr}" tidak valid.`);
      return;
    }

    const rawBhCell = buchholzIdx >= 0 ? cols[buchholzIdx] : 0;
    const rawBhStr = String(rawBhCell ?? '').trim();
    const parsedBuchholz =
      buchholzIdx >= 0 && rawBhStr !== '' ? parseNumericScore(rawBhCell) : 0;

    const rawDelta = deltaIdx >= 0 ? String(cols[deltaIdx] ?? '').trim() : '';
    const parsedDelta = rawDelta
      ? Number.parseInt(rawDelta.replace('+', ''), 10)
      : 0;

    const rawTitle = titleIdx >= 0 ? String(cols[titleIdx] ?? '').trim() : '';
    const resolvedTitleFromName = resolvePlayerMasterTitle(name, [], rawTitle);
    const cleanPlayerName = stripTitleSuffix(name) || name;
    const club = clubIdx >= 0 ? String(cols[clubIdx] ?? '').trim() || '-' : '-';
    const percasiId =
      idIdx >= 0 ? String(cols[idIdx] ?? '').trim() || undefined : undefined;

    const entry: StandingEntry = {
      rank: Number.isNaN(parsedRank) ? standings.length + 1 : parsedRank,
      title: resolvedTitleFromName ?? (rawTitle || 'Non-Gelar'),
      name: cleanPlayerName,
      club,
      points: parsedPoints,
      buchholz: Number.isNaN(parsedBuchholz) ? 0 : parsedBuchholz,
      ratingChange: Number.isNaN(parsedDelta) ? 0 : parsedDelta,
      percasiId,
    };

    if (sNoIdx >= 0) {
      const parsedSNo = Number.parseInt(String(cols[sNoIdx] ?? '').trim(), 10);
      if (!Number.isNaN(parsedSNo)) entry.sNo = parsedSNo;
    }
    if (ratingIdx >= 0) {
      const rtgRaw = String(cols[ratingIdx] ?? '').trim();
      if (rtgRaw) {
        const numRtg = Number.parseInt(rtgRaw, 10);
        entry.rating = !Number.isNaN(numRtg) && /^\d+$/.test(rtgRaw) ? numRtg : rtgRaw;
      }
    }
    if (fedIdx >= 0) {
      const fed = String(cols[fedIdx] ?? '').trim();
      if (fed) entry.fed = fed;
    }
    if (categoryIdx >= 0) {
      const cat = String(cols[categoryIdx] ?? '').trim();
      if (cat) entry.category = cat;
    }
    if (rawPointsStr) {
      entry.pointsDisplay = rawPointsStr;
    }
    if (rawBhStr) {
      entry.bhDisplay = rawBhStr;
    }
    if (deIdx >= 0) {
      const parsedDe = Number.parseInt(String(cols[deIdx] ?? '').trim(), 10);
      if (!Number.isNaN(parsedDe)) entry.de = parsedDe;
    }
    if (resIdx >= 0) {
      const parsedRes = Number.parseInt(String(cols[resIdx] ?? '').trim(), 10);
      if (!Number.isNaN(parsedRes)) entry.res = parsedRes;
    }
    if (sbIdx >= 0) {
      const sbRaw = String(cols[sbIdx] ?? '').trim();
      if (sbRaw) entry.sb = sbRaw;
    }
    if (psIdx >= 0) {
      const psRaw = String(cols[psIdx] ?? '').trim();
      if (psRaw) entry.ps = psRaw;
    }

    standings.push(entry);
  });

  standings.sort((a, b) => a.rank - b.rank);
  return { standings, errors };
}

export function parseStandingsExcelBuffer(
  data: ArrayBuffer | Uint8Array
): StandingsParseResult {
  try {
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    if (bytes.byteLength === 0) {
      return {
        standings: [],
        errors: ['Berkas Excel kosong atau berukuran 0 byte.'],
      };
    }
    if (bytes.byteLength > MAX_EXCEL_FILE_BYTES) {
      return {
        standings: [],
        errors: ['Ukuran berkas Excel melebihi batas aman 10 MB.'],
      };
    }

    const workbook = XLSX.read(bytes, { type: 'array' });
    if (workbook.SheetNames.length === 0) {
      return {
        standings: [],
        errors: ['Berkas Excel tidak memiliki lembar kerja (worksheet).'],
      };
    }

    const preferredSheetName =
      workbook.SheetNames.find((name) =>
        /klasemen|standings|final\s*rank/i.test(name)
      ) ??
      workbook.SheetNames.find((name) =>
        /ranking|peringkat|hasil/i.test(name)
      ) ??
      workbook.SheetNames[0];

    const worksheet = workbook.Sheets[preferredSheetName];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
      header: 1,
      raw: true,
      defval: '',
    });

    return parseStandingsMatrix(rows);
  } catch {
    return {
      standings: [],
      errors: [
        'Berkas Excel (.xls / .xlsx) tidak dapat dibaca. Pastikan format file tidak rusak atau terproteksi kata sandi.',
      ],
    };
  }
}

export function generateSampleExcelBytes(): Uint8Array {
  const aoa = [
    ['Rank', 'S. No.', 'Name', 'Rating', 'FED', 'Club/Subdistrict', 'Pts.', 'Res', 'BH', 'SB', 'PS', 'Rating +/-'],
    [1, 1, 'Godfrid Harry Mollyson Siregar', 2243, 'INA', 'Semanggi Chess Club', '6½', 0, 31.5, '31,50', 27, 14],
    [2, 2, 'Nurdin Simanjuntak', 1960, 'INA', '-', 6, 0, 30, '28,00', 25, 10],
    [3, 3, 'Sahat Sitanggang', 2033, 'INA', '-', '5½', 0, 29.5, '25,50', 24, 8],
    [4, 4, 'Suhandri', 1992, 'INA', '-', 5, 0, 28, '23,00', 21, 5],
    [5, 5, 'Hadi Hartoni Sembiring', 0, 'INA', '-', '4½', 0, 27.5, '20,50', 19, 6],
    [6, 6, 'Jon Toni', 0, 'INA', 'Semanggi Chess Club', 4, 0, 25, '17,00', 16, 4],
  ];
  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Klasemen Akhir');
  const out = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  return new Uint8Array(out);
}

export interface PairingsParseResult {
  pairings: RoundPairing[];
  detectedRounds: number[];
  errors: string[];
}

export function normalizePairingResult(raw: unknown): string {
  const trimmed = String(raw ?? '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ')
    .trim();
  if (!trimmed || trimmed === '*') return '*';
  const normalizedDash = trimmed.replace(/[\u2010-\u2015\u2212]/g, '-');
  const compact = normalizedDash.replace(/\s+/g, '').toUpperCase();
  if (compact === '1-0' || compact === '1:0') return '1 - 0';
  if (compact === '0-1' || compact === '0:1') return '0 - 1';
  if (
    compact === '½-½' ||
    compact === '½:½' ||
    compact === '1/2-1/2' ||
    compact === '1/2:1/2' ||
    compact === '0.5-0.5' ||
    compact === '0,5-0,5' ||
    compact === '0.5:0.5' ||
    compact === '0,5:0,5'
  ) {
    return '½ - ½';
  }
  if (compact === '1F-0F' || compact === '1F:0F') return '1F - 0F';
  if (compact === '0F-1F' || compact === '0F:1F') return '0F - 1F';
  if (compact === '0F-0F' || compact === '0F:0F') return '0F - 0F';
  if (compact === '1F-0' || compact === '1-0F') return compact.replace('-', ' - ');
  if (compact === '0F-1' || compact === '0-1F') return compact.replace('-', ' - ');
  if (compact === '0F-0' || compact === '0-0F') return compact.replace('-', ' - ');
  if (compact === '+--') return '+ - -';
  if (compact === '--+') return '- - +';
  return normalizedDash;
}

function parseOptionalInt(raw: unknown): number | undefined {
  const s = String(raw ?? '').trim();
  if (!s) return undefined;
  const n = Number.parseInt(s, 10);
  return Number.isFinite(n) ? n : undefined;
}

function parseOptionalDisplayScore(raw: unknown): string | undefined {
  const s = String(raw ?? '').trim();
  return s ? s : undefined;
}

function extractRoundFromSheetName(sheetName: string): number | undefined {
  const match = sheetName.match(/(?:babak|round|rnd|rd)\s*[-_:]?\s*(\d+)/i);
  if (match) {
    const n = Number.parseInt(match[1], 10);
    if (Number.isFinite(n) && n >= 1) return n;
  }
  if (/^\d+$/.test(sheetName.trim())) {
    const n = Number.parseInt(sheetName.trim(), 10);
    if (Number.isFinite(n) && n >= 1) return n;
  }
  return undefined;
}

export function parsePairingsMatrix(
  rows: unknown[][],
  defaultRound = 1,
  overrideRound?: number
): PairingsParseResult {
  const nonEmptyRows = rows.filter((row) =>
    row.some((cell) => String(cell ?? '').trim() !== '')
  );

  if (nonEmptyRows.length === 0) {
    return {
      pairings: [],
      detectedRounds: [],
      errors: ['Berkas Excel pairing kosong atau tidak memiliki baris data.'],
    };
  }

  let headerRowIdx = nonEmptyRows.findIndex((row) => {
    const tokens = row.map(normalizeHeaderToken);
    const hasWhite = tokens.some((t) =>
      ['putih', 'white', 'namaputih', 'whitename', 'buahputih'].includes(t)
    );
    const hasBlack = tokens.some((t) =>
      ['hitam', 'black', 'namahitam', 'blackname', 'buahhitam'].includes(t)
    );
    return hasWhite && hasBlack;
  });

  const hasHeaderRow = headerRowIdx >= 0;
  if (headerRowIdx < 0) {
    headerRowIdx = 0;
  }

  const headers = nonEmptyRows[headerRowIdx].map(normalizeHeaderToken);

  let roundIdx = -1;
  let boardIdx = -1;
  let whiteSeedIdx = -1;
  let whiteTitleIdx = -1;
  let whiteNameIdx = -1;
  let whitePointsIdx = -1;
  let resultIdx = -1;
  let blackPointsIdx = -1;
  let blackNameIdx = -1;
  let blackTitleIdx = -1;
  let blackSeedIdx = -1;

  if (hasHeaderRow) {
    roundIdx = headers.findIndex((h) =>
      ['babak', 'round', 'rnd', 'rd'].includes(h)
    );
    boardIdx = headers.findIndex((h) =>
      ['bo', 'board', 'meja', 'no'].includes(h)
    );
    whiteNameIdx = headers.findIndex((h) =>
      ['putih', 'white', 'namaputih', 'whitename', 'buahputih'].includes(h)
    );
    blackNameIdx = headers.findIndex((h) =>
      ['hitam', 'black', 'namahitam', 'blackname', 'buahhitam'].includes(h)
    );
    resultIdx = headers.findIndex((h) =>
      ['res', 'result', 'hasil', 'skor', 'score'].includes(h)
    );
    whiteTitleIdx = headers.findIndex((h) =>
      ['gelarputih', 'whitetitle', 'titputih'].includes(h)
    );
    blackTitleIdx = headers.findIndex((h) =>
      ['gelarhitam', 'blacktitle', 'tithitam'].includes(h)
    );

    const explicitWhiteSeedIdx = headers.findIndex((h) =>
      ['snoputih', 'whiteseed', 'whitesno', 'noputih'].includes(h)
    );
    const explicitBlackSeedIdx = headers.findIndex((h) =>
      ['snohitam', 'blackseed', 'blacksno', 'nohitam'].includes(h)
    );
    const explicitWhitePtsIdx = headers.findIndex((h) =>
      ['poinputih', 'ptsputih', 'whitepts', 'whitepoints'].includes(h)
    );
    const explicitBlackPtsIdx = headers.findIndex((h) =>
      ['poinhitam', 'ptshitam', 'blackpts', 'blackpoints'].includes(h)
    );

    const snoIndices = headers
      .map((h, i) => (['sno', 'seed', 'startno'].includes(h) ? i : -1))
      .filter((i) => i >= 0);

    whiteSeedIdx =
      explicitWhiteSeedIdx >= 0
        ? explicitWhiteSeedIdx
        : snoIndices.find((i) => i < whiteNameIdx) ?? -1;
    blackSeedIdx =
      explicitBlackSeedIdx >= 0
        ? explicitBlackSeedIdx
        : snoIndices.find((i) => i > blackNameIdx) ?? -1;

    const ptsIndices = headers
      .map((h, i) => (['pts', 'poin', 'points'].includes(h) ? i : -1))
      .filter((i) => i >= 0);

    const splitBoundary = resultIdx >= 0 ? resultIdx : blackNameIdx;
    whitePointsIdx =
      explicitWhitePtsIdx >= 0
        ? explicitWhitePtsIdx
        : ptsIndices.find((i) => i < splitBoundary) ?? -1;
    blackPointsIdx =
      explicitBlackPtsIdx >= 0
        ? explicitBlackPtsIdx
        : ptsIndices.find((i) => i > resultIdx && i <= blackNameIdx) ??
          ptsIndices.find((i) => i > whiteNameIdx && i !== whitePointsIdx) ??
          -1;
  } else {
    const sampleRow = nonEmptyRows[0] ?? [];
    if (sampleRow.length >= 8) {
      boardIdx = 0;
      whiteSeedIdx = 1;
      whiteNameIdx = 2;
      whitePointsIdx = 3;
      resultIdx = 4;
      blackPointsIdx = 5;
      blackNameIdx = 6;
      blackSeedIdx = 7;
    } else if (sampleRow.length >= 5) {
      roundIdx = 0;
      boardIdx = 1;
      whiteNameIdx = 2;
      resultIdx = 3;
      blackNameIdx = 4;
    } else {
      boardIdx = 0;
      whiteNameIdx = 1;
      resultIdx = 2;
      blackNameIdx = 3;
    }
  }

  const dataRows = hasHeaderRow
    ? nonEmptyRows.slice(headerRowIdx + 1)
    : nonEmptyRows;

  if (dataRows.length === 0) {
    return {
      pairings: [],
      detectedRounds: [],
      errors: ['Berkas pairing hanya berisi judul kolom tanpa data pertandingan.'],
    };
  }

  const pairings: RoundPairing[] = [];
  const errors: string[] = [];
  const boardCounters = new Map<number, number>();

  dataRows.forEach((cols, idx) => {
    const rowNumber = headerRowIdx + idx + (hasHeaderRow ? 2 : 1);
    const whiteName =
      whiteNameIdx >= 0 ? String(cols[whiteNameIdx] ?? '').trim() : '';
    const blackName =
      blackNameIdx >= 0 ? String(cols[blackNameIdx] ?? '').trim() : '';

    if (!whiteName && !blackName) {
      return;
    }

    const firstCellLower = String(cols[0] ?? '').trim().toLowerCase();
    if (
      (firstCellLower.startsWith('chess-results') ||
        firstCellLower.startsWith('program') ||
        firstCellLower.startsWith('notes')) &&
      !blackName
    ) {
      return;
    }

    if (!whiteName || !blackName) {
      errors.push(
        `Baris ${rowNumber}: Nama pemain Putih dan Hitam wajib diisi (gunakan "BYE" jika bye).`
      );
      return;
    }

    const parsedRound =
      overrideRound !== undefined
        ? overrideRound
        : roundIdx >= 0
          ? parseOptionalInt(cols[roundIdx]) ?? defaultRound
          : defaultRound;
    const round = parsedRound >= 1 ? parsedRound : defaultRound;

    const nextBoard = (boardCounters.get(round) ?? 0) + 1;
    const parsedBoard = boardIdx >= 0 ? parseOptionalInt(cols[boardIdx]) : undefined;
    const board = parsedBoard && parsedBoard >= 1 ? parsedBoard : nextBoard;
    boardCounters.set(round, Math.max(nextBoard, board));

    const entry: RoundPairing = {
      round,
      board,
      whiteName,
      blackName,
      result:
        resultIdx >= 0 ? normalizePairingResult(cols[resultIdx]) : '*',
    };

    const whiteSeed =
      whiteSeedIdx >= 0 ? parseOptionalInt(cols[whiteSeedIdx]) : undefined;
    const blackSeed =
      blackSeedIdx >= 0 ? parseOptionalInt(cols[blackSeedIdx]) : undefined;
    const whitePoints =
      whitePointsIdx >= 0
        ? parseOptionalDisplayScore(cols[whitePointsIdx])
        : undefined;
    const blackPoints =
      blackPointsIdx >= 0
        ? parseOptionalDisplayScore(cols[blackPointsIdx])
        : undefined;
    const whiteTitle =
      whiteTitleIdx >= 0 ? String(cols[whiteTitleIdx] ?? '').trim() : '';
    const blackTitle =
      blackTitleIdx >= 0 ? String(cols[blackTitleIdx] ?? '').trim() : '';

    if (whiteSeed !== undefined) entry.whiteSeed = whiteSeed;
    if (blackSeed !== undefined) entry.blackSeed = blackSeed;
    if (whitePoints !== undefined) entry.whitePoints = whitePoints;
    if (blackPoints !== undefined) entry.blackPoints = blackPoints;
    if (whiteTitle) entry.whiteTitle = whiteTitle;
    if (blackTitle) entry.blackTitle = blackTitle;

    pairings.push(entry);
  });

  if (pairings.length === 0 && errors.length === 0) {
    errors.push('Tidak ditemukan baris pairing pertandingan yang valid.');
  }

  pairings.sort((a, b) => (a.round !== b.round ? a.round - b.round : a.board - b.board));
  const detectedRounds = Array.from(new Set(pairings.map((p) => p.round))).sort(
    (a, b) => a - b
  );

  return { pairings, detectedRounds, errors };
}

export function parsePairingsCsv(
  csvText: string,
  targetRound?: number
): PairingsParseResult {
  const rawLines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (rawLines.length === 0) {
    return {
      pairings: [],
      detectedRounds: [],
      errors: ['Berkas CSV pairing kosong atau tidak memiliki baris data.'],
    };
  }

  const headerLine = rawLines[0];
  const commaCount = (headerLine.match(/,/g) ?? []).length;
  const semiCount = (headerLine.match(/;/g) ?? []).length;
  const delimiter = semiCount > commaCount ? ';' : ',';
  const matrix = rawLines.map((line) => splitDelimitedLine(line, delimiter));
  return parsePairingsMatrix(matrix, targetRound ?? 1, targetRound);
}

export function parsePairingsExcelBuffer(
  data: ArrayBuffer | Uint8Array,
  targetRound?: number
): PairingsParseResult {
  try {
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    if (bytes.byteLength === 0) {
      return {
        pairings: [],
        detectedRounds: [],
        errors: ['Berkas Excel pairing kosong atau berukuran 0 byte.'],
      };
    }
    if (bytes.byteLength > MAX_EXCEL_FILE_BYTES) {
      return {
        pairings: [],
        detectedRounds: [],
        errors: ['Ukuran berkas Excel pairing melebihi batas aman 10 MB.'],
      };
    }

    const workbook = XLSX.read(bytes, { type: 'array' });
    if (workbook.SheetNames.length === 0) {
      return {
        pairings: [],
        detectedRounds: [],
        errors: ['Berkas Excel tidak memiliki lembar kerja (worksheet).'],
      };
    }

    if (targetRound !== undefined) {
      const matchingSheet =
        workbook.SheetNames.find(
          (name) => extractRoundFromSheetName(name) === targetRound
        ) ??
        workbook.SheetNames.find((name) =>
          /pairing|babak|round|pertandingan/i.test(name)
        ) ??
        workbook.SheetNames[0];
      const rows = XLSX.utils.sheet_to_json<unknown[]>(
        workbook.Sheets[matchingSheet],
        { header: 1, raw: true, defval: '' }
      );
      return parsePairingsMatrix(rows, targetRound, targetRound);
    }

    const roundNamedSheets = workbook.SheetNames.filter(
      (name) => extractRoundFromSheetName(name) !== undefined
    );

    if (roundNamedSheets.length > 1) {
      const allPairings: RoundPairing[] = [];
      const allErrors: string[] = [];
      roundNamedSheets.forEach((sheetName) => {
        const sheetRound = extractRoundFromSheetName(sheetName) ?? 1;
        const rows = XLSX.utils.sheet_to_json<unknown[]>(
          workbook.Sheets[sheetName],
          { header: 1, raw: true, defval: '' }
        );
        const res = parsePairingsMatrix(rows, sheetRound);
        allPairings.push(...res.pairings);
        res.errors.forEach((err) => allErrors.push(`[${sheetName}] ${err}`));
      });
      allPairings.sort((a, b) =>
        a.round !== b.round ? a.round - b.round : a.board - b.board
      );
      return {
        pairings: allPairings,
        detectedRounds: Array.from(new Set(allPairings.map((p) => p.round))).sort(
          (a, b) => a - b
        ),
        errors: allErrors,
      };
    }

    const preferredSheetName =
      workbook.SheetNames.find((name) =>
        /pairing|babak|round|pertandingan/i.test(name)
      ) ?? workbook.SheetNames[0];
    const sheetRows = XLSX.utils.sheet_to_json<unknown[]>(
      workbook.Sheets[preferredSheetName],
      { header: 1, raw: true, defval: '' }
    );
    const inferredRound = extractRoundFromSheetName(preferredSheetName) ?? 1;
    return parsePairingsMatrix(sheetRows, inferredRound);
  } catch {
    return {
      pairings: [],
      detectedRounds: [],
      errors: [
        'Berkas Excel pairing (.xls / .xlsx) tidak dapat dibaca. Pastikan format file valid.',
      ],
    };
  }
}

export function mergeRoundPairings(
  existingPairings: RoundPairing[],
  incomingPairings: RoundPairing[],
  roundsToReplace?: number[]
): RoundPairing[] {
  const replaceSet = new Set(
    roundsToReplace && roundsToReplace.length > 0
      ? roundsToReplace
      : incomingPairings.map((p) => p.round)
  );
  const kept = existingPairings.filter((p) => !replaceSet.has(p.round));
  return [...kept, ...incomingPairings].sort((a, b) =>
    a.round !== b.round ? a.round - b.round : a.board - b.board
  );
}

export function generateSamplePairingsExcelBytes(roundNumber = 1): Uint8Array {
  const aoa = [
    [
      'Babak',
      'Meja',
      'S.No. Putih',
      'Putih',
      'Poin Putih',
      'Hasil',
      'Poin Hitam',
      'Hitam',
      'S.No. Hitam',
    ],
    [
      roundNumber,
      1,
      1,
      'Godfrid Harry Mollyson Siregar, NM',
      '0',
      '1 - 0',
      '0',
      'Sahat Sitanggang, NM',
      2,
    ],
    [
      roundNumber,
      2,
      3,
      'Nurdin Simanjuntak, NM',
      '0',
      '½ - ½',
      '0',
      'Suhandri, PM',
      4,
    ],
    [
      roundNumber,
      3,
      5,
      'Jonathan Charmian Vivaldy',
      '0',
      '*',
      '0',
      'Jon Toni',
      6,
    ],
  ];
  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, `Babak ${roundNumber}`);
  const out = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  return new Uint8Array(out);
}

export interface ThreeSheetTournamentParseResult {
  sheetNames: string[];
  matchedSheets: {
    pairingSheet?: string;
    hasilSheet?: string;
    klasemenSheet?: string;
  };
  pairingCount: number;
  hasilCount: number;
  pairings: RoundPairing[];
  detectedRounds: number[];
  standings: StandingEntry[];
  missingSheets: string[];
  errors: string[];
}

function findSheetByExactOrPattern(
  sheetNames: string[],
  exactNormalized: string,
  pattern: RegExp
): string | undefined {
  const cleanExact = exactNormalized.trim().toLowerCase();
  return (
    sheetNames.find((name) => name.trim().toLowerCase() === cleanExact) ??
    sheetNames.find((name) => pattern.test(name.trim()))
  );
}

function sheetHasHeaderOnly(
  rows: unknown[][],
  isHeaderFn: (tokens: string[]) => boolean
): boolean {
  const nonEmptyRows = rows.filter((row) =>
    row.some((cell) => String(cell ?? '').trim() !== '')
  );
  if (nonEmptyRows.length === 0) return true;
  if (nonEmptyRows.length === 1) {
    const tokens = nonEmptyRows[0].map(normalizeHeaderToken);
    return isHeaderFn(tokens);
  }
  const headerIdx = nonEmptyRows.findIndex((row) =>
    isHeaderFn(row.map(normalizeHeaderToken))
  );
  return headerIdx >= 0 && headerIdx === nonEmptyRows.length - 1;
}

export function mergePairingAndResultSheets(
  pairingRows: RoundPairing[],
  resultRows: RoundPairing[]
): RoundPairing[] {
  const merged = pairingRows.map((p) => ({ ...p }));
  const byRoundBoard = new Map<string, number>();
  const byRoundPlayers = new Map<string, number>();

  merged.forEach((row, index) => {
    byRoundBoard.set(`${row.round}:${row.board}`, index);
    const wKey = normalizeAthleteName(row.whiteName);
    const bKey = normalizeAthleteName(row.blackName);
    if (wKey && bKey) {
      byRoundPlayers.set(`${row.round}:${wKey}|${bKey}`, index);
    }
  });

  resultRows.forEach((res) => {
    const rbKey = `${res.round}:${res.board}`;
    const wKey = normalizeAthleteName(res.whiteName);
    const bKey = normalizeAthleteName(res.blackName);
    const rpKey = wKey && bKey ? `${res.round}:${wKey}|${bKey}` : '';

    let matchIdx: number | undefined;
    const candidateBoardIdx = byRoundBoard.get(rbKey);
    if (candidateBoardIdx !== undefined) {
      const candidate = merged[candidateBoardIdx]!;
      const sameWhite =
        normalizeAthleteName(candidate.whiteName) === wKey ||
        areAthleteNamesEquivalent(candidate.whiteName, res.whiteName);
      const sameBlack =
        normalizeAthleteName(candidate.blackName) === bKey ||
        areAthleteNamesEquivalent(candidate.blackName, res.blackName);
      if (sameWhite && sameBlack) {
        matchIdx = candidateBoardIdx;
      }
    }
    if (matchIdx === undefined && rpKey && byRoundPlayers.has(rpKey)) {
      matchIdx = byRoundPlayers.get(rpKey);
    }
    if (matchIdx === undefined && candidateBoardIdx !== undefined) {
      matchIdx = candidateBoardIdx;
    }

    if (matchIdx !== undefined) {
      const existing = merged[matchIdx]!;
      merged[matchIdx] = {
        ...existing,
        whiteSeed: res.whiteSeed ?? existing.whiteSeed,
        blackSeed: res.blackSeed ?? existing.blackSeed,
        whiteTitle: res.whiteTitle ?? existing.whiteTitle,
        blackTitle: res.blackTitle ?? existing.blackTitle,
        whitePoints: res.whitePoints ?? existing.whitePoints,
        blackPoints: res.blackPoints ?? existing.blackPoints,
        result: res.result !== '*' ? res.result : existing.result,
      };
    } else {
      const newIndex = merged.length;
      merged.push({ ...res });
      byRoundBoard.set(rbKey, newIndex);
      if (rpKey) byRoundPlayers.set(rpKey, newIndex);
    }
  });

  merged.sort((a, b) => (a.round !== b.round ? a.round - b.round : a.board - b.board));
  return merged;
}

export function parseThreeSheetTournamentExcelBuffer(
  data: ArrayBuffer | Uint8Array
): ThreeSheetTournamentParseResult {
  try {
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    if (bytes.byteLength === 0) {
      return {
        sheetNames: [],
        matchedSheets: {},
        pairingCount: 0,
        hasilCount: 0,
        pairings: [],
        detectedRounds: [],
        standings: [],
        missingSheets: ['Pairing Babak', 'Hasil Babak', 'Klasemen Akhir'],
        errors: ['Berkas Excel kosong atau berukuran 0 byte.'],
      };
    }
    if (bytes.byteLength > MAX_EXCEL_FILE_BYTES) {
      return {
        sheetNames: [],
        matchedSheets: {},
        pairingCount: 0,
        hasilCount: 0,
        pairings: [],
        detectedRounds: [],
        standings: [],
        missingSheets: ['Pairing Babak', 'Hasil Babak', 'Klasemen Akhir'],
        errors: ['Ukuran berkas Excel melebihi batas aman 10 MB.'],
      };
    }

    const workbook = XLSX.read(bytes, { type: 'array' });
    const sheetNames = workbook.SheetNames ?? [];
    if (sheetNames.length === 0) {
      return {
        sheetNames: [],
        matchedSheets: {},
        pairingCount: 0,
        hasilCount: 0,
        pairings: [],
        detectedRounds: [],
        standings: [],
        missingSheets: ['Pairing Babak', 'Hasil Babak', 'Klasemen Akhir'],
        errors: ['Berkas Excel tidak memiliki lembar kerja (worksheet).'],
      };
    }

    const pairingSheet = findSheetByExactOrPattern(
      sheetNames,
      'Pairing Babak',
      /^pairing(\s*babak)?$/i
    );
    const hasilSheet = findSheetByExactOrPattern(
      sheetNames,
      'Hasil Babak',
      /^hasil(\s*babak)?$/i
    );
    const klasemenSheet = findSheetByExactOrPattern(
      sheetNames,
      'Klasemen Akhir',
      /^klasemen(\s*akhir)?$|^standings$/i
    );

    const missingSheets: string[] = [];
    if (!pairingSheet) missingSheets.push('Pairing Babak (Sheet1)');
    if (!hasilSheet) missingSheets.push('Hasil Babak (Sheet2)');
    if (!klasemenSheet) missingSheets.push('Klasemen Akhir (Sheet3)');

    if (missingSheets.length > 0) {
      return {
        sheetNames,
        matchedSheets: { pairingSheet, hasilSheet, klasemenSheet },
        pairingCount: 0,
        hasilCount: 0,
        pairings: [],
        detectedRounds: [],
        standings: [],
        missingSheets,
        errors: [
          `Struktur sheet Excel belum sesuai. Wajib memiliki 3 sheet bernama "Pairing Babak", "Hasil Babak", dan "Klasemen Akhir". Sheet belum ditemukan: ${missingSheets.join(', ')}.`,
        ],
      };
    }

    const errors: string[] = [];
    const isPairingHeader = (tokens: string[]) =>
      tokens.some((t) => ['putih', 'white', 'namaputih', 'whitename', 'buahputih'].includes(t)) &&
      tokens.some((t) => ['hitam', 'black', 'namahitam', 'blackname', 'buahhitam'].includes(t));
    const isStandingsHeader = (tokens: string[]) =>
      tokens.some((t) => ['nama', 'name', 'pemain', 'player', 'namapemain'].includes(t)) &&
      tokens.some((t) => ['peringkat', 'rank', 'rk', 'pos', 'pts', 'poin', 'points', 'sno'].includes(t));

    const pairingMatrix = XLSX.utils.sheet_to_json<unknown[]>(
      workbook.Sheets[pairingSheet!],
      { header: 1, raw: true, defval: '' }
    );
    const hasilMatrix = XLSX.utils.sheet_to_json<unknown[]>(
      workbook.Sheets[hasilSheet!],
      { header: 1, raw: true, defval: '' }
    );
    const klasemenMatrix = XLSX.utils.sheet_to_json<unknown[]>(
      workbook.Sheets[klasemenSheet!],
      { header: 1, raw: true, defval: '' }
    );

    let parsedPairings: RoundPairing[] = [];
    if (!sheetHasHeaderOnly(pairingMatrix, isPairingHeader)) {
      const pRes = parsePairingsMatrix(pairingMatrix, 1);
      parsedPairings = pRes.pairings;
      pRes.errors.forEach((err) => errors.push(`[Sheet "Pairing Babak"] ${err}`));
    }

    let parsedHasil: RoundPairing[] = [];
    if (!sheetHasHeaderOnly(hasilMatrix, isPairingHeader)) {
      const hRes = parsePairingsMatrix(hasilMatrix, 1);
      parsedHasil = hRes.pairings;
      hRes.errors.forEach((err) => errors.push(`[Sheet "Hasil Babak"] ${err}`));
    }

    let parsedStandings: StandingEntry[] = [];
    if (!sheetHasHeaderOnly(klasemenMatrix, isStandingsHeader)) {
      const kRes = parseStandingsMatrix(klasemenMatrix);
      parsedStandings = kRes.standings;
      kRes.errors.forEach((err) => errors.push(`[Sheet "Klasemen Akhir"] ${err}`));
    }

    if (
      parsedPairings.length === 0 &&
      parsedHasil.length === 0 &&
      parsedStandings.length === 0 &&
      errors.length === 0
    ) {
      errors.push(
        'Ketiga sheet ("Pairing Babak", "Hasil Babak", dan "Klasemen Akhir") belum berisi data pemain/pertandingan.'
      );
    }

    const pairings = mergePairingAndResultSheets(parsedPairings, parsedHasil);
    const detectedRounds = Array.from(new Set(pairings.map((p) => p.round))).sort(
      (a, b) => a - b
    );

    return {
      sheetNames,
      matchedSheets: { pairingSheet, hasilSheet, klasemenSheet },
      pairingCount: parsedPairings.length,
      hasilCount: parsedHasil.length,
      pairings,
      detectedRounds,
      standings: parsedStandings,
      missingSheets: [],
      errors,
    };
  } catch {
    return {
      sheetNames: [],
      matchedSheets: {},
      pairingCount: 0,
      hasilCount: 0,
      pairings: [],
      detectedRounds: [],
      standings: [],
      missingSheets: [],
      errors: [
        'Berkas Excel (.xls / .xlsx) tidak dapat dibaca. Pastikan format file valid dan tidak terproteksi kata sandi.',
      ],
    };
  }
}

export function generateThreeSheetTournamentExcelBytes(): Uint8Array {
  const pairingAoa = [
    ['Babak', 'Meja', 'S.No. Putih', 'Putih', 'Poin Putih', 'Hasil', 'Poin Hitam', 'Hitam', 'S.No. Hitam'],
    [1, 1, 1, 'Godfrid Harry Mollyson Siregar', '0', '*', '0', 'Sahat Sitanggang', 2],
    [1, 2, 3, 'Nurdin Simanjuntak', '0', '*', '0', 'Suhandri', 4],
    [1, 3, 5, 'Jonathan Charmian Vivaldy', '0', '*', '0', 'Jon Toni', 6],
  ];
  const hasilAoa = [
    ['Babak', 'Meja', 'S.No. Putih', 'Putih', 'Poin Putih', 'Hasil', 'Poin Hitam', 'Hitam', 'S.No. Hitam'],
    [1, 1, 1, 'Godfrid Harry Mollyson Siregar', '1', '1 - 0', '0', 'Sahat Sitanggang', 2],
    [1, 2, 3, 'Nurdin Simanjuntak', '½', '½ - ½', '½', 'Suhandri', 4],
    [1, 3, 5, 'Jonathan Charmian Vivaldy', '1', '1 - 0', '0', 'Jon Toni', 6],
  ];
  const klasemenAoa = [
    ['Rank', 'S. No.', 'Name', 'Rating', 'FED', 'Club/Subdistrict', 'Pts.', 'Res', 'BH', 'SB', 'PS', 'Rating +/-'],
    [1, 1, 'Godfrid Harry Mollyson Siregar', 2243, 'INA', 'Semanggi Chess Club', '6½', 0, 31.5, '31,50', 27, 14],
    [2, 3, 'Nurdin Simanjuntak', 1960, 'INA', '-', 6, 0, 30, '28,00', 25, 10],
    [3, 2, 'Sahat Sitanggang', 2033, 'INA', '-', '5½', 0, 29.5, '25,50', 24, 8],
    [4, 4, 'Suhandri', 1992, 'INA', '-', 5, 0, 28, '23,00', 21, 5],
    [5, 5, 'Jonathan Charmian Vivaldy', 1896, 'INA', 'Semanggi Chess Club', '4½', 0, 27.5, '20,50', 19, 6],
    [6, 6, 'Jon Toni', 0, 'INA', 'Semanggi Chess Club', 4, 0, 25, '17,00', 16, 4],
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(pairingAoa), 'Pairing Babak');
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(hasilAoa), 'Hasil Babak');
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(klasemenAoa), 'Klasemen Akhir');

  const out = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  return new Uint8Array(out);
}

export interface InitialRankingsParseResult {
  entries: InitialRankEntry[];
  usesDualRating: boolean;
  errors: string[];
}

function parseInitialRankCellRating(raw: unknown): number | '-' {
  if (typeof raw === 'number') {
    return Number.isFinite(raw) && raw > 0 ? Math.round(raw) : '-';
  }
  const str = String(raw ?? '').trim();
  if (!str || str === '-' || str === '0') return '-';
  const num = Number.parseInt(str.replace(/[^\d]/g, ''), 10);
  return Number.isFinite(num) && num > 0 ? num : '-';
}

function normalizeInitialRankGender(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return 'Putra';
  const lower = s.toLowerCase();
  if (['p', 'putri', 'f', 'female', 'w', 'woman', 'wanita', 'perempuan'].includes(lower)) {
    return 'Putri';
  }
  if (['l', 'putra', 'm', 'male', 'pria', 'laki-laki', 'lakilaki'].includes(lower)) {
    return 'Putra';
  }
  if (s === '-') return '-';
  return s;
}

export function parseInitialRankingsMatrix(
  rows: unknown[][]
): InitialRankingsParseResult {
  const nonEmptyRows = rows.filter((row) =>
    row.some((cell) => String(cell ?? '').trim() !== '')
  );

  if (nonEmptyRows.length === 0) {
    return {
      entries: [],
      usesDualRating: false,
      errors: ['Berkas Excel/CSV peringkat awal kosong atau tidak memiliki baris data.'],
    };
  }

  let headerRowIdx = nonEmptyRows.findIndex((row) => {
    const tokens = row.map(normalizeHeaderToken);
    const hasNameCol = tokens.some((t) =>
      ['nama', 'name', 'pemain', 'player', 'namapemain'].includes(t)
    );
    const hasSeedOrMetricCol = tokens.some((t) =>
      [
        'sno',
        'noawal',
        'seed',
        'startno',
        'no',
        'rating',
        'rtg',
        'nrtg',
        'irtg',
        'gender',
        'fed',
        'clubcity',
        'clubsubdistrict',
        'citysubdistrict',
        'subdistrict',
        'club',
        'klub',
        'gelar',
        'title',
      ].includes(t)
    );
    return hasNameCol && hasSeedOrMetricCol;
  });

  const hasHeaderRow = headerRowIdx >= 0;
  if (headerRowIdx < 0) {
    headerRowIdx = 0;
  }

  const headers = nonEmptyRows[headerRowIdx].map(normalizeHeaderToken);

  const findExactOrPartialIdx = (
    exactList: string[],
    partialList: string[],
    fallback: number
  ): number => {
    if (!hasHeaderRow) return fallback;
    const exactIdx = headers.findIndex((h) => exactList.includes(h));
    if (exactIdx >= 0) return exactIdx;
    const partialIdx = headers.findIndex((h) =>
      partialList.some((p) => h.includes(p))
    );
    return partialIdx >= 0 ? partialIdx : -1;
  };

  const sNoIdx = findExactOrPartialIdx(
    ['sno', 'noawal', 'seed', 'startno', 'no'],
    ['sno', 'noawal', 'seed'],
    0
  );
  const titleIdx = findExactOrPartialIdx(['gelar', 'title', 'tit'], ['gelar', 'title'], -1);
  const nameIdx = findExactOrPartialIdx(
    ['nama', 'name', 'pemain', 'player', 'namapemain'],
    ['nama', 'name', 'pemain', 'player'],
    1
  );
  const genderIdx = findExactOrPartialIdx(
    ['gender', 'jeniskelamin', 'jk', 'kelamin', 'sex', 'putraputri'],
    ['gender', 'kelamin'],
    -1
  );
  const natRatingIdx = findExactOrPartialIdx(
    ['nrtg', 'nationalrating', 'ratingnasional', 'rtgnas'],
    ['nrtg', 'nationalrating', 'ratingnasional'],
    -1
  );
  const intlRatingIdx = findExactOrPartialIdx(
    ['irtg', 'internationalrating', 'ratinginternasional', 'fidertg', 'fiderating'],
    ['irtg', 'internationalrating', 'ratinginternasional'],
    -1
  );
  const ratingIdx = findExactOrPartialIdx(
    ['rating', 'rtg', 'elo'],
    ['rating', 'rtg'],
    hasHeaderRow ? -1 : 3
  );
  const fedIdx = findExactOrPartialIdx(['fed', 'federasi', 'negara'], ['fed'], -1);
  const clubIdx = findExactOrPartialIdx(
    ['clubsubdistrict', 'citysubdistrict', 'subdistrict', 'clubcity', 'kotakecamatan', 'klubkota', 'club', 'klub', 'city', 'kota', 'kecamatan', 'asal'],
    ['clubsubdistrict', 'citysubdistrict', 'subdistrict', 'clubcity', 'club', 'klub', 'city', 'kota', 'kecamatan'],
    hasHeaderRow ? -1 : 5
  );
  const categoryIdx = findExactOrPartialIdx(
    ['category', 'kategori', 'kat'],
    ['category', 'kategori'],
    -1
  );

  const usesDualRating = natRatingIdx >= 0 || intlRatingIdx >= 0;

  const dataRows = hasHeaderRow
    ? nonEmptyRows.slice(headerRowIdx + 1)
    : nonEmptyRows;

  if (dataRows.length === 0) {
    return {
      entries: [],
      usesDualRating,
      errors: ['Berkas hanya berisi judul kolom tanpa daftar pemain peringkat awal.'],
    };
  }

  const entries: InitialRankEntry[] = [];
  const errors: string[] = [];

  dataRows.forEach((cols, idx) => {
    const rowNumber = headerRowIdx + idx + (hasHeaderRow ? 2 : 1);
    const rawName = nameIdx >= 0 ? String(cols[nameIdx] ?? '').trim() : '';

    if (!rawName) {
      const firstCellLower = String(cols[0] ?? '').trim().toLowerCase();
      if (
        !firstCellLower ||
        firstCellLower.startsWith('chess-results') ||
        firstCellLower.startsWith('program') ||
        firstCellLower.startsWith('notes')
      ) {
        return;
      }
      errors.push(`Baris ${rowNumber}: Nama pemain wajib diisi.`);
      return;
    }

    const firstCellLower = String(cols[0] ?? '').trim().toLowerCase();
    if (
      firstCellLower.startsWith('chess-results') ||
      firstCellLower.startsWith('program')
    ) {
      return;
    }

    const parsedSNo =
      sNoIdx >= 0 ? parseOptionalInt(cols[sNoIdx]) : undefined;
    const sNo = parsedSNo && parsedSNo >= 1 ? parsedSNo : entries.length + 1;
    const rawTitle = titleIdx >= 0 ? String(cols[titleIdx] ?? '').trim() : undefined;
    const resolvedTitle = resolvePlayerMasterTitle(rawName, [], rawTitle);
    const cleanName = stripTitleSuffix(rawName) || rawName;
    const gender =
      genderIdx >= 0 ? normalizeInitialRankGender(cols[genderIdx]) : 'Putra';
    const fed =
      fedIdx >= 0
        ? String(cols[fedIdx] ?? '').trim().toUpperCase() || 'INA'
        : 'INA';
    const clubCity =
      clubIdx >= 0 ? String(cols[clubIdx] ?? '').trim() || '-' : '-';
    const category =
      categoryIdx >= 0 ? String(cols[categoryIdx] ?? '').trim() || undefined : undefined;

    const entry: InitialRankEntry = {
      sNo,
      name: cleanName,
      gender,
      fed,
      clubCity,
      ...(resolvedTitle ? { title: resolvedTitle } : {}),
      ...(category ? { category } : {}),
    };

    if (usesDualRating) {
      entry.nationalRating =
        natRatingIdx >= 0
          ? parseInitialRankCellRating(cols[natRatingIdx])
          : ratingIdx >= 0
            ? parseInitialRankCellRating(cols[ratingIdx])
            : '-';
      entry.internationalRating =
        intlRatingIdx >= 0
          ? parseInitialRankCellRating(cols[intlRatingIdx])
          : '-';
    } else {
      entry.rating =
        ratingIdx >= 0 ? parseInitialRankCellRating(cols[ratingIdx]) : '-';
    }

    entries.push(entry);
  });

  if (entries.length === 0 && errors.length === 0) {
    errors.push('Tidak ditemukan data pemain yang valid dalam berkas peringkat awal.');
  }

  entries.sort((a, b) => a.sNo - b.sNo);
  return { entries, usesDualRating, errors };
}

export function parseInitialRankingsCsv(
  csvText: string
): InitialRankingsParseResult {
  const rawLines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (rawLines.length === 0) {
    return {
      entries: [],
      usesDualRating: false,
      errors: ['Berkas CSV peringkat awal kosong atau tidak memiliki baris data.'],
    };
  }

  const headerLine = rawLines[0];
  const commaCount = (headerLine.match(/,/g) ?? []).length;
  const semiCount = (headerLine.match(/;/g) ?? []).length;
  const delimiter = semiCount > commaCount ? ';' : ',';
  const matrix = rawLines.map((line) => splitDelimitedLine(line, delimiter));
  return parseInitialRankingsMatrix(matrix);
}

export function parseInitialRankingsExcelBuffer(
  data: ArrayBuffer | Uint8Array
): InitialRankingsParseResult {
  try {
    const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
    if (bytes.byteLength === 0) {
      return {
        entries: [],
        usesDualRating: false,
        errors: ['Berkas Excel peringkat awal kosong atau berukuran 0 byte.'],
      };
    }
    if (bytes.byteLength > MAX_EXCEL_FILE_BYTES) {
      return {
        entries: [],
        usesDualRating: false,
        errors: ['Ukuran berkas Excel peringkat awal melebihi batas aman 10 MB.'],
      };
    }

    const workbook = XLSX.read(bytes, { type: 'array' });
    if (workbook.SheetNames.length === 0) {
      return {
        entries: [],
        usesDualRating: false,
        errors: ['Berkas Excel tidak memiliki lembar kerja (worksheet).'],
      };
    }

    const preferredSheetName =
      workbook.SheetNames.find((name) =>
        /peringkat|initial|starting|peserta|seed|player/i.test(name)
      ) ?? workbook.SheetNames[0];

    const worksheet = workbook.Sheets[preferredSheetName];
    const rows = XLSX.utils.sheet_to_json<unknown[]>(worksheet, {
      header: 1,
      raw: true,
      defval: '',
    });

    return parseInitialRankingsMatrix(rows);
  } catch {
    return {
      entries: [],
      usesDualRating: false,
      errors: [
        'Berkas Excel (.xls / .xlsx) tidak dapat dibaca. Pastikan format file valid.',
      ],
    };
  }
}

export function generateSampleInitialRankingsExcelBytes(
  useDualRating = false
): Uint8Array {
  const aoa = useDualRating
    ? [
        ['S. No.', 'Gelar', 'Name', 'Gender', 'N. Rtg', 'I. Rtg', 'FED', 'Club/Subdistrict'],
        [1, 'NM', 'Godfrid Harry Mollyson Siregar', 'Putra', 2243, '-', 'INA', 'Sagulung'],
        [2, 'MP', 'Suhandri', 'Putra', 1992, '-', 'INA', 'KOCAK'],
        [3, '', 'Jonathan Charmian Vivaldy', 'Putra', 1896, 1875, 'INA', 'Semanggi'],
        [4, '', 'Wahyu Rizky Pratama', 'Putra', '-', '-', 'INA', 'Bengkong'],
      ]
    : [
        ['S. No.', 'Gelar', 'Name', 'Gender', 'Rating', 'FED', 'Club/Subdistrict'],
        [1, 'NM', 'Godfrid Harry Mollyson Siregar', 'Putra', 2243, 'INA', 'Sagulung'],
        [2, 'MP', 'Suhandri', 'Putra', 1992, 'INA', 'KOCAK'],
        [3, '', 'Jonathan Charmian Vivaldy', 'Putra', 1896, 'INA', 'Semanggi'],
        [4, '', 'Wahyu Rizky Pratama', 'Putra', '-', 'INA', 'Bengkong'],
      ];
  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Peringkat Awal');
  const out = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  return new Uint8Array(out);
}

export const MAX_EXCEL_FILE_BYTES = 10 * 1024 * 1024;
export const MAX_BACKUP_JSON_BYTES = 15 * 1024 * 1024;

const DANGEROUS_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const SAFE_DATA_IMAGE_REGEX = /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i;
const SAFE_HERO_SENTINEL = '__default_hero__';

/**
 * Validates URLs for safe rendering in <img src> and <a href> attributes.
 * Blocks javascript:, vbscript:, data:text/html, and data:image/svg+xml payloads.
 */
export function sanitizeSafeUrl(
  rawUrl: string | undefined,
  options: { allowDataImage?: boolean; allowSentinel?: boolean } = {}
): string {
  const { allowDataImage = true, allowSentinel = true } = options;
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (allowSentinel && trimmed === SAFE_HERO_SENTINEL) return trimmed;
  if (allowDataImage && SAFE_DATA_IMAGE_REGEX.test(trimmed)) return trimmed;
  // Allow single-slash relative paths and same-page hash links (reject protocol-relative //)
  if ((trimmed.startsWith('/') && !trimmed.startsWith('//')) || trimmed.startsWith('#')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
}

/**
 * Recursively strips prototype-pollution keys (__proto__, constructor, prototype)
 * from parsed JSON structures.
 */
export function stripDangerousObjectKeys<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousObjectKeys(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (DANGEROUS_OBJECT_KEYS.has(key)) continue;
      out[key] = stripDangerousObjectKeys(val);
    }
    return out as T;
  }
  return value;
}

export interface BackupValidationResult {
  valid: boolean;
  data?: PortalData;
  error?: string;
}

export function validatePortalBackup(jsonText: string): BackupValidationResult {
  try {
    if (typeof jsonText !== 'string' || jsonText.length === 0) {
      return { valid: false, error: 'Berkas backup kosong atau tidak valid.' };
    }
    if (jsonText.length > MAX_BACKUP_JSON_BYTES) {
      return { valid: false, error: 'Ukuran berkas backup melebihi batas aman 15 MB.' };
    }
    const rawParsed: unknown = JSON.parse(jsonText);
    if (typeof rawParsed !== 'object' || rawParsed === null || Array.isArray(rawParsed)) {
      return { valid: false, error: 'Berkas backup harus berupa objek JSON yang valid.' };
    }
    const candidate = stripDangerousObjectKeys(rawParsed) as Partial<PortalData>;
    if (
      !Array.isArray(candidate.athletes) ||
      !Array.isArray(candidate.tournaments) ||
      !Array.isArray(candidate.news)
    ) {
      return {
        valid: false,
        error: 'Struktur backup tidak lengkap: wajib memiliki daftar athletes, tournaments, dan news.',
      };
    }
    if (
      candidate.athletes.length > 10000 ||
      candidate.tournaments.length > 2000 ||
      candidate.news.length > 2000
    ) {
      return {
        valid: false,
        error: 'Jumlah data dalam berkas backup melebihi batas maksimum yang diizinkan.',
      };
    }
    const validAthletes = candidate.athletes
      .filter((a): a is Athlete => Boolean(a && typeof a === 'object' && !Array.isArray(a) && typeof a.id === 'string' && typeof a.fullName === 'string'))
      .map((a) => {
        if (!a.photoUrl) return a;
        const safePhoto = sanitizeSafeUrl(a.photoUrl, { allowDataImage: true, allowSentinel: false });
        return safePhoto ? { ...a, photoUrl: safePhoto } : { ...a, photoUrl: undefined };
      });
    const validTournaments = candidate.tournaments.filter(
      (t): t is Tournament => Boolean(t && typeof t === 'object' && !Array.isArray(t) && typeof t.id === 'string' && typeof t.name === 'string')
    );
    const validNews = candidate.news
      .filter((n): n is NewsArticle => Boolean(n && typeof n === 'object' && !Array.isArray(n) && typeof n.id === 'string' && typeof n.title === 'string'))
      .map((n) => ({
        ...n,
        imageUrl: sanitizeSafeUrl(n.imageUrl, { allowDataImage: true, allowSentinel: true }),
      }));
    const validHomePhotos = Array.isArray(candidate.homePhotos)
      ? candidate.homePhotos
          .filter(
            (p): p is NonNullable<PortalData['homePhotos']>[number] =>
              Boolean(p && typeof p === 'object' && !Array.isArray(p) && typeof p.id === 'string' && typeof p.imageUrl === 'string')
          )
          .map((p) => ({
            ...p,
            imageUrl: sanitizeSafeUrl(p.imageUrl, { allowDataImage: true, allowSentinel: true }),
          }))
          .filter((p) => p.imageUrl.length > 0)
      : undefined;
    const validDeletedIds = Array.isArray(candidate.deletedAthleteIds)
      ? candidate.deletedAthleteIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 2000)
      : undefined;
    const validDeletedNames = Array.isArray(candidate.deletedAthleteNames)
      ? candidate.deletedAthleteNames.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).slice(0, 2000)
      : undefined;
    return {
      valid: true,
      data: {
        version: typeof candidate.version === 'string' ? candidate.version.slice(0, 20) : '1.0',
        updatedAt:
          typeof candidate.updatedAt === 'string'
            ? candidate.updatedAt.slice(0, 64)
            : new Date().toISOString(),
        athletes: validAthletes,
        tournaments: validTournaments,
        news: validNews,
        ...(validHomePhotos ? { homePhotos: validHomePhotos } : {}),
        ...(validDeletedIds && validDeletedIds.length > 0 ? { deletedAthleteIds: validDeletedIds } : {}),
        ...(validDeletedNames && validDeletedNames.length > 0 ? { deletedAthleteNames: validDeletedNames } : {}),
      },
    };
  } catch {
    return { valid: false, error: 'Berkas JSON rusak atau format tidak valid.' };
  }
}

export type MatchOutcome = 'Menang' | 'Remis' | 'Kalah' | 'Berlangsung';

export interface ColorWdlStats {
  games: number;
  wins: number;
  draws: number;
  losses: number;
  points: number;
  winRate: number;
  scoreRate: number;
}

export interface OpponentFinalResult {
  rank: number;
  totalParticipants: number;
  pointsDisplay: string;
  bhDisplay?: string;
}

export interface AthleteMatchRecord {
  tournamentId: string;
  tournamentName: string;
  tournamentStatus: Tournament['status'];
  timeControlCategory: Tournament['timeControlCategory'];
  round: number;
  board: number;
  color: 'Putih' | 'Hitam';
  playerNameInMatch: string;
  playerPoints?: number | string;
  opponentName: string;
  opponentSeed?: number;
  opponentPoints?: number | string;
  opponentFinalResult?: OpponentFinalResult;
  result: string;
  outcome: MatchOutcome;
  isForfeit: boolean;
  isBye: boolean;
}

export interface AthleteTournamentStandingSummary {
  tournamentId: string;
  tournamentName: string;
  date: string;
  timeControlCategory: Tournament['timeControlCategory'];
  rank?: number;
  statusLabel?: string;
  totalParticipants: number;
  pointsDisplay: string;
  bhDisplay?: string;
  sb?: number | string;
  ps?: number | string;
  ratingChange: number;
}

export interface WalkoverBreakdownStats {
  total: number;
  wins: number;
  losses: number;
  whiteWins: number;
  whiteLosses: number;
  blackWins: number;
  blackLosses: number;
}

export interface ByeBreakdownStats {
  total: number;
  wins: number;
  whiteWins: number;
  blackWins: number;
  other: number;
}

export interface AthleteDetailProfile {
  key: string;
  fullName: string;
  title: string;
  coachTitle?: string;
  arbiterTitle?: string;
  committeeRole?: string;
  fed?: string;
  category: string;
  subCategory?: AthleteSubCategory;
  club: string;
  city?: string;
  district?: string;
  birthDate?: string;
  birthYear?: number;
  age?: number | null;
  photoUrl?: string;
  federationStatus?: string;
  bio: string;
  ratings?: Athlete['ratings'];
  tournamentRating?: number | string;
  seedNumber?: number;
  registeredAthlete?: Athlete;
  totalStats: ColorWdlStats;
  whiteStats: ColorWdlStats;
  blackStats: ColorWdlStats;
  walkoverStats: WalkoverBreakdownStats;
  byeStats: ByeBreakdownStats;
  scheduledGames: number;
  ongoingGames: number;
  matches: AthleteMatchRecord[];
  standingsRecords: AthleteTournamentStandingSummary[];
}

export const OFFICIAL_COMMITTEE_ROLES_2026_2030: Record<string, string> = {
  suhandri: 'Dewan Penasehat PERCASI Kota Batam',
  'kombes pol drg. muhammad zakir': 'Dewan Penasehat PERCASI Kota Batam',
  'irwan manalu': 'Dewan Penasehat PERCASI Kota Batam',
  'dohn fredi siregar': 'Dewan Pertimbangan PERCASI Kota Batam',
  'abdul hakim': 'Dewan Pertimbangan PERCASI Kota Batam',
  'niko nixon situmorang': 'Ketua PERCASI Kota Batam',
  'edison saragih': 'Ketua Harian PERCASI Kota Batam',
  'sahat sitanggang': 'Wakil Ketua 1 PERCASI Kota Batam',
  'agusta slamet': 'Wakil Ketua 2 PERCASI Kota Batam',
  'muh baihaqi': 'Sekretaris PERCASI Kota Batam',
  'muhammad baihaqi': 'Sekretaris PERCASI Kota Batam',
  'william weekhai': 'Wakil Sekretaris 1 PERCASI Kota Batam',
  'yurika f. angelia': 'Wakil Sekretaris 2 PERCASI Kota Batam',
  'yurika fauzia angelia': 'Wakil Sekretaris 2 PERCASI Kota Batam',
  'endi dariyusman': 'Bendahara PERCASI Kota Batam',
  'dendra sitohang': 'Wakil Bendahara PERCASI Kota Batam',
  fahrizal: 'Koordinator Bidang Hubungan Masyarakat & Atlet Disabilitas PERCASI Kota Batam',
  'fahrizal tasrifin': 'Koordinator Bidang Hubungan Masyarakat & Atlet Disabilitas PERCASI Kota Batam',
  juminto: 'Koordinator Bidang Hubungan Masyarakat PERCASI Kota Batam',
  'pandapotan panjaitan': 'Koordinator Bidang Komisi Disiplin PERCASI Kota Batam',
  'junny purnama khoh': 'Koordinator Bidang Pembinaan dan Prestasi PERCASI Kota Batam',
  fachrizal: 'Koordinator Bidang Pembinaan dan Prestasi PERCASI Kota Batam',
  'abdi lisani firdaus': 'Koordinator Bidang Kajian Pengembangan PERCASI Kota Batam',
  'slamet sugiarto': 'Koordinator Bidang Kajian Pengembangan PERCASI Kota Batam',
  'isma yudi': 'Koordinator Bidang Kajian Pengembangan PERCASI Kota Batam',
  atlantika: 'Koordinator Bidang Kesehatan PERCASI Kota Batam',
  'queen agave siregar': 'Koordinator Bidang Kesehatan PERCASI Kota Batam',
  'aldriyanto syarif': 'Koordinator Bidang Pertandingan dan Wasit PERCASI Kota Batam',
  'henny ginting': 'Koordinator Bidang Pertandingan dan Wasit PERCASI Kota Batam',
  'henny refelita ginting': 'Koordinator Bidang Pertandingan dan Wasit PERCASI Kota Batam',
  'rizky ritonga': 'Koordinator Bidang Sarana Perlengkapan PERCASI Kota Batam',
  'jon toni': 'Koordinator Bidang Sarana Perlengkapan PERCASI Kota Batam',
  'mae timbul': 'Koordinator Bidang Sarana Perlengkapan PERCASI Kota Batam',
};

export function resolveAthleteCommitteeRole(
  fullName: string,
  explicitRole?: string
): string | undefined {
  if (explicitRole && explicitRole.trim()) {
    return explicitRole.trim();
  }
  const baseBeforeComma = stripTitleSuffix(fullName).split(',')[0] ?? fullName;
  const normalizedBase = baseBeforeComma
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  const strippedHonorific = normalizedBase
    .replace(/^(letkol\s+laut)\s+/i, '')
    .trim();
  const canonicalKey =
    ATHLETE_NAME_ALIASES[strippedHonorific] ?? strippedHonorific;
  return (
    OFFICIAL_COMMITTEE_ROLES_2026_2030[normalizedBase] ??
    OFFICIAL_COMMITTEE_ROLES_2026_2030[canonicalKey]
  );
}

const VALID_NAV_SECTIONS: Set<NavSection> = new Set([
  'beranda',
  'berita',
  'keanggotaan',
  'turnamen',
  'peringkat',
  'tentang',
]);

export function createAthleteSlug(name: string): string {
  const cleanName = stripTitleSuffix(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleanName || 'atlet';
}

export function buildAthleteHash(
  identifier: string,
  athletes: Athlete[] = []
): string {
  const byId = athletes.find((a) => a.id === identifier);
  const identifierKey = normalizeAthleteName(identifier);
  const targetAthlete =
    byId ??
    athletes.find((a) => normalizeAthleteName(a.fullName) === identifierKey) ??
    athletes.find(
      (a) =>
        createAthleteSlug(a.fullName) === createAthleteSlug(identifier)
    ) ??
    athletes.find((a) => areAthleteNamesEquivalent(a.fullName, identifier));
  const displayName = targetAthlete?.fullName ?? stripTitleSuffix(identifier);
  const slug = createAthleteSlug(displayName);
  if (targetAthlete) {
    const duplicateSlugCount = athletes.filter(
      (a) => createAthleteSlug(a.fullName) === slug
    ).length;
    if (duplicateSlugCount > 1) {
      return `#atlet/${encodeURIComponent(`${slug}--${targetAthlete.id}`)}`;
    }
  }
  return `#atlet/${encodeURIComponent(slug)}`;
}

export function buildAthleteShareUrl(
  identifier: string,
  athletes: Athlete[] = [],
  origin?: string,
  pathname?: string
): string {
  const hash = buildAthleteHash(identifier, athletes);
  const resolvedOrigin =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : '');
  const resolvedPath =
    pathname ?? (typeof window !== 'undefined' ? window.location.pathname : '/');
  if (!resolvedOrigin || resolvedOrigin === 'null') {
    return hash;
  }
  const cleanPath = resolvedPath.startsWith('/') ? resolvedPath : `/${resolvedPath}`;
  return `${resolvedOrigin}${cleanPath}${hash}`;
}

const ATHLETE_SLUG_ALIASES: Record<string, string[]> = {
  'muh-baihaqi': ['muh-baihaqi', 'muhammad-baihaqi'],
  'muhammad-baihaqi': ['muhammad-baihaqi', 'muh-baihaqi'],
  'yurika-f-angelia': ['yurika-f-angelia', 'yurika-fauzia-angelia'],
  'yurika-fauzia-angelia': ['yurika-fauzia-angelia', 'yurika-f-angelia'],
  'henny-ginting': ['henny-ginting', 'henny-refelita-ginting'],
  'henny-refelita-ginting': ['henny-refelita-ginting', 'henny-ginting'],
  'ismail-yudi': ['ismail-yudi', 'isma-yudi'],
  'isma-yudi': ['isma-yudi', 'ismail-yudi'],
  fahrizal: ['fahrizal', 'fahrizal-tasrifin'],
  'fahrizal-tasrifin': ['fahrizal-tasrifin', 'fahrizal'],
  'bharata-dharma-surya': ['bharata-dharma-surya', 'bharata-surya-dharma'],
  'bharata-surya-dharma': ['bharata-surya-dharma', 'bharata-dharma-surya'],
  'yan-fitra': ['yan-fitra', 'yan-vitra'],
  'yan-vitra': ['yan-vitra', 'yan-fitra'],
  'dr-zamila-asrul': ['dr-zamila-asrul', 'zamila-asrul'],
  'zamila-asrul': ['zamila-asrul', 'dr-zamila-asrul'],
  'dennis-liu': ['dennis-liu', 'denis-liu'],
  'denis-liu': ['denis-liu', 'dennis-liu'],
  'tony-chandra': ['tony-chandra', 'toni-candra'],
  'toni-candra': ['toni-candra', 'tony-chandra'],
  iriandi: ['iriandi', 'iryandi'],
  iryandi: ['iryandi', 'iriandi'],
  jepriasyah: ['jepriasyah', 'jepriansyah'],
  jepriansyah: ['jepriansyah', 'jepriasyah'],
  'michael-yohanes': ['michael-yohanes', 'michael-yohannes'],
  'michael-yohannes': ['michael-yohannes', 'michael-yohanes'],
  'rido-kurniawan': ['rido-kurniawan', 'ridho-kurniawan'],
  'ridho-kurniawan': ['ridho-kurniawan', 'rido-kurniawan'],
  'rizki-ritonga': ['rizki-ritonga', 'rizky-ritonga'],
  'rizky-ritonga': ['rizky-ritonga', 'rizki-ritonga'],
  'muhammad-fatih-alkautsar-hamonan': [
    'muhammad-fatih-alkautsar-hamonan',
    'muhammad-fatih-alkautsar-hamonangan',
  ],
  'muhammad-fatih-alkautsar-hamonangan': [
    'muhammad-fatih-alkautsar-hamonangan',
    'muhammad-fatih-alkautsar-hamonan',
  ],
  maetimbul: ['maetimbul', 'mae-timbul'],
  'mae-timbul': ['mae-timbul', 'maetimbul'],
};

export function resolveAthleteIdentifierFromSlug(
  rawSlug: string,
  athletes: Athlete[]
): string {
  let decoded = rawSlug.trim();
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // keep raw if malformed URI encoding
  }
  const suffixMarkerIdx = decoded.lastIndexOf('--');
  if (suffixMarkerIdx >= 0) {
    const candidateId = decoded.slice(suffixMarkerIdx + 2).trim();
    if (candidateId) {
      const exact = athletes.find((a) => a.id === candidateId);
      if (exact) return exact.id;
    }
  }
  const normalizedSlug = createAthleteSlug(decoded);
  const candidateSlugs = ATHLETE_SLUG_ALIASES[normalizedSlug] ?? [normalizedSlug];
  for (const slugCandidate of candidateSlugs) {
    const matchedAthlete = athletes.find(
      (a) => createAthleteSlug(a.fullName) === slugCandidate
    );
    if (matchedAthlete) {
      return matchedAthlete.id;
    }
  }
  const slugAsQuery = decoded.replace(/-/g, ' ');
  const equivalentAthlete = athletes.find((a) =>
    areAthleteNamesEquivalent(a.fullName, slugAsQuery)
  );
  if (equivalentAthlete) {
    return equivalentAthlete.id;
  }
  return slugAsQuery;
}

export function parseRouteFromLocation(locationLike: {
  hash?: string;
  pathname?: string;
  search?: string;
}): { section: NavSection; athleteSlug: string | null } {
  const hash = (locationLike.hash ?? '').trim();
  const search = (locationLike.search ?? '').trim();
  const pathname = (locationLike.pathname ?? '').trim();

  const hashAthleteMatch = /^#\/?atlet\/([^?#]+)/i.exec(hash);
  if (hashAthleteMatch?.[1]) {
    let decodedSlug = hashAthleteMatch[1];
    try {
      decodedSlug = decodeURIComponent(decodedSlug);
    } catch {
      // ignore decode error
    }
    return {
      section: 'keanggotaan',
      athleteSlug: decodedSlug,
    };
  }

  if (search) {
    const params = new URLSearchParams(search);
    const querySlug = params.get('atlet');
    if (querySlug && querySlug.trim()) {
      return {
        section: 'keanggotaan',
        athleteSlug: querySlug.trim(),
      };
    }
  }

  const pathAthleteMatch = /\/atlet\/([^/?#]+)\/?$/i.exec(pathname);
  if (pathAthleteMatch?.[1]) {
    let decodedSlug = pathAthleteMatch[1];
    try {
      decodedSlug = decodeURIComponent(decodedSlug);
    } catch {
      // ignore decode error
    }
    return {
      section: 'keanggotaan',
      athleteSlug: decodedSlug,
    };
  }

  const cleanHashSection = hash
    .replace(/^#\/?/, '')
    .toLowerCase() as NavSection;
  if (VALID_NAV_SECTIONS.has(cleanHashSection)) {
    return {
      section: cleanHashSection,
      athleteSlug: null,
    };
  }

  return {
    section: 'beranda',
    athleteSlug: null,
  };
}

const ATHLETE_NAME_ALIASES: Record<string, string> = {
  'ismail yudi': 'isma yudi',
  'bharata dharma surya': 'bharata surya dharma',
  'yan fitra': 'yan vitra',
  'dr. zamila asrul': 'zamila asrul',
  'dr zamila asrul': 'zamila asrul',
  'dennis liu': 'denis liu',
  'tony chandra': 'toni candra',
  iriandi: 'iryandi',
  jepriasyah: 'jepriansyah',
  'michael yohanes': 'michael yohannes',
  'rido kurniawan': 'ridho kurniawan',
  'rizki ritonga': 'rizky ritonga',
  'muhammad fatih alkautsar hamonan': 'muhammad fatih alkautsar hamonangan',
  maetimbul: 'mae timbul',
};

export const MASTER_PLAYER_TITLE_CODES = new Set([
  'GM',
  'IM',
  'FM',
  'WFM',
  'WIM',
  'WGM',
  'NM',
  'MP',
  'PM',
  'AGM',
  'AIM',
  'AFM',
  'ACM',
]);

const TRAILING_TITLE_PATTERN =
  /(?:,\s*(GM|IM|FM|CM|WFM|WIM|WGM|WCM|NM|MP|PM|WNM|WN|WNP|PNP|PNM|PN|IA|FA|NA|FI|FT|FST|NI|DI|AGM|AIM|AFM|ACM)\.?\s*)+$/i;

const LEADING_HONORIFIC_PATTERN =
  /^(?:kombes\s+pol\.?\s+|letkol\s+laut\s+|(?:prof|drg?|drs|dra|ir)\.?\s+)+/i;

function sanitizeRawPlayerName(name: string): string {
  return String(name ?? '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/\u00A0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizeAthleteName(name: string): string {
  const withoutTitle = sanitizeRawPlayerName(name)
    .replace(TRAILING_TITLE_PATTERN, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  return ATHLETE_NAME_ALIASES[withoutTitle] ?? withoutTitle;
}

export function stripTitleSuffix(name: string): string {
  return sanitizeRawPlayerName(name)
    .replace(TRAILING_TITLE_PATTERN, '')
    .trim();
}

export function foldAthleteNamePhonetic(name: string): string {
  const canonicalNorm = normalizeAthleteName(name);
  if (!canonicalNorm || canonicalNorm === 'bye') return canonicalNorm;
  const cleaned = canonicalNorm
    .replace(LEADING_HONORIFIC_PATTERN, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  if (!cleaned || cleaned === 'bye') return cleaned;
  return cleaned
    .replace(/oe/g, 'u')
    .replace(/dh/g, 'd')
    .replace(/th/g, 't')
    .replace(/ch/g, 'c')
    .replace(/ph/g, 'f')
    .replace(/v/g, 'f')
    .replace(/q/g, 'k')
    .replace(/y/g, 'i')
    .replace(/([a-z0-9])\1+/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  const lenA = a.length;
  const lenB = b.length;
  if (lenA === 0) return lenB;
  if (lenB === 0) return lenA;
  const prev = new Array<number>(lenB + 1);
  const curr = new Array<number>(lenB + 1);
  for (let j = 0; j <= lenB; j += 1) prev[j] = j;
  for (let i = 1; i <= lenA; i += 1) {
    curr[0] = i;
    const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= lenB; j += 1) {
      const cost = ca === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= lenB; j += 1) prev[j] = curr[j];
  }
  return prev[lenB];
}

export function areAthleteNamesEquivalent(
  nameA?: string,
  nameB?: string
): boolean {
  if (!nameA || !nameB) return false;
  const normA = normalizeAthleteName(nameA);
  const normB = normalizeAthleteName(nameB);
  if (!normA || !normB || normA === 'bye' || normB === 'bye') return false;
  if (normA === normB) return true;

  const slugA = createAthleteSlug(nameA);
  const slugB = createAthleteSlug(nameB);
  if (slugA && slugA !== 'atlet' && slugB && slugB !== 'atlet') {
    if (slugA === slugB) return true;
    const aliasSlugsA = ATHLETE_SLUG_ALIASES[slugA];
    if (aliasSlugsA && aliasSlugsA.includes(slugB)) return true;
  }

  const foldA = foldAthleteNamePhonetic(normA);
  const foldB = foldAthleteNamePhonetic(normB);
  if (!foldA || !foldB || foldA === 'bye' || foldB === 'bye') return false;
  if (foldA.length >= 4 && foldA === foldB) return true;

  const compactA = foldA.replace(/\s+/g, '');
  const compactB = foldB.replace(/\s+/g, '');
  if (compactA.length >= 7 && compactB.length >= 7 && compactA === compactB) {
    return true;
  }

  const tokensA = foldA.split(' ').filter(Boolean);
  const tokensB = foldB.split(' ').filter(Boolean);
  if (tokensA.length !== tokensB.length || tokensA.length === 0) {
    return false;
  }

  if (
    tokensA.length >= 3 &&
    tokensA.every((t) => t.length >= 3) &&
    tokensB.every((t) => t.length >= 3)
  ) {
    const sortedA = [...tokensA].sort().join(' ');
    const sortedB = [...tokensB].sort().join(' ');
    if (sortedA === sortedB) return true;
  }

  const minFoldLen = Math.min(foldA.length, foldB.length);

  if (minFoldLen >= 16 && tokensA.length >= 2) {
    const allLeadingMatch = tokensA
      .slice(0, -1)
      .every((tok, idx) => tok === tokensB[idx]);
    if (allLeadingMatch) {
      const lastA = tokensA[tokensA.length - 1]!;
      const lastB = tokensB[tokensB.length - 1]!;
      if (
        Math.min(lastA.length, lastB.length) >= 6 &&
        (lastA.startsWith(lastB) || lastB.startsWith(lastA))
      ) {
        return true;
      }
    }
  }

  if (
    minFoldLen >= 8 &&
    foldA.slice(0, 3) === foldB.slice(0, 3) &&
    Math.abs(foldA.length - foldB.length) <= 1
  ) {
    if (tokensA.length === 1) {
      return levenshteinDistance(foldA, foldB) <= 1;
    }
    let diffCount = 0;
    for (let i = 0; i < tokensA.length; i += 1) {
      const ta = tokensA[i]!;
      const tb = tokensB[i]!;
      if (ta === tb) continue;
      diffCount += 1;
      if (diffCount > 1) return false;
      if (
        Math.min(ta.length, tb.length) < 6 ||
        ta.slice(0, 2) !== tb.slice(0, 2) ||
        levenshteinDistance(ta, tb) > 1
      ) {
        return false;
      }
    }
    return diffCount === 1;
  }

  return false;
}

export function areNamesSimilarForSameTournamentSeed(
  nameA?: string,
  nameB?: string
): boolean {
  if (!nameA || !nameB) return false;
  if (areAthleteNamesEquivalent(nameA, nameB)) return true;
  const foldA = foldAthleteNamePhonetic(nameA);
  const foldB = foldAthleteNamePhonetic(nameB);
  if (!foldA || !foldB || foldA === 'bye' || foldB === 'bye') return false;
  const tokensA = foldA.split(' ').filter((t) => t.length >= 3);
  const tokensB = foldB.split(' ').filter((t) => t.length >= 3);
  if (tokensA.length === tokensB.length && tokensA.length >= 2) {
    const setB = new Set(tokensB);
    const shared = tokensA.filter((t) => setB.has(t));
    if (shared.length >= 2) return true;
  }
  if (
    tokensA.length === 1 &&
    tokensB.length === 1 &&
    Math.min(foldA.length, foldB.length) >= 6 &&
    foldA.slice(0, 2) === foldB.slice(0, 2) &&
    levenshteinDistance(foldA, foldB) <= 2
  ) {
    return true;
  }
  return false;
}

function extractTitleSuffix(name: string): string | undefined {
  const match = name
    .trim()
    .match(/,\s*(GM|IM|FM|WFM|WIM|WGM|NM|MP|PM|WNM|WN|PNP|FA|AGM|AIM|AFM|ACM)$/i);
  if (!match) return undefined;
  const code = match[1].toUpperCase();
  return code === 'PM' ? 'MP' : code;
}

function normalizeMasterTitleCode(rawTitle?: string): string | undefined {
  if (!rawTitle) return undefined;
  const upper = rawTitle.trim().toUpperCase();
  if (!MASTER_PLAYER_TITLE_CODES.has(upper)) return undefined;
  return upper === 'PM' ? 'MP' : upper;
}

export function resolvePlayerMasterTitle(
  rawName: string,
  athletes: Athlete[],
  explicitTitle?: string
): string | undefined {
  const suffixTitle = extractTitleSuffix(rawName);
  if (suffixTitle && MASTER_PLAYER_TITLE_CODES.has(suffixTitle)) {
    return suffixTitle;
  }
  const normalizedExplicit = normalizeMasterTitleCode(explicitTitle);
  if (normalizedExplicit) {
    return normalizedExplicit;
  }
  const key = normalizeAthleteName(rawName);
  if (!key) return undefined;
  const matched =
    athletes.find((a) => normalizeAthleteName(a.fullName) === key) ??
    athletes.find((a) => areAthleteNamesEquivalent(a.fullName, rawName));
  return matched ? normalizeMasterTitleCode(matched.title) : undefined;
}

export function getPlayerDisplayParts(
  rawName: string,
  athletes: Athlete[],
  explicitTitle?: string
): { displayName: string; masterTitle?: string } {
  const trimmed = rawName.trim();
  if (!trimmed) return { displayName: '' };
  if (trimmed.toUpperCase() === 'BYE') return { displayName: 'BYE' };
  const masterTitle = resolvePlayerMasterTitle(trimmed, athletes, explicitTitle);
  const displayName = stripTitleSuffix(trimmed);
  return {
    displayName: displayName || trimmed,
    masterTitle,
  };
}

export function formatPlayerNameWithMasterTitle(
  rawName: string,
  athletes: Athlete[],
  explicitTitle?: string
): string {
  const trimmed = rawName.trim();
  if (!trimmed) return '';
  if (trimmed.toUpperCase() === 'BYE') return trimmed;

  const existingSuffix = extractTitleSuffix(trimmed);
  if (existingSuffix && MASTER_PLAYER_TITLE_CODES.has(existingSuffix)) {
    return trimmed;
  }

  const resolvedTitle = resolvePlayerMasterTitle(trimmed, athletes, explicitTitle);
  if (!resolvedTitle) {
    return trimmed;
  }
  return `${trimmed}, ${resolvedTitle}`;
}

export interface ParticipantRename {
  fromName: string;
  toName: string;
}

export function applyParticipantRenamesToPortalData(
  data: PortalData,
  renames: ParticipantRename[]
): PortalData {
  const effectiveRenames: {
    cleanFrom: string;
    fromKey: string;
    cleanTo: string;
    toKey: string;
  }[] = [];

  renames.forEach((entry) => {
    const cleanFrom = stripTitleSuffix(entry.fromName ?? '').trim();
    const cleanTo = stripTitleSuffix(entry.toName ?? '').trim();
    if (!cleanFrom || !cleanTo || cleanFrom === cleanTo) return;
    const fromKey = normalizeAthleteName(cleanFrom);
    const toKey = normalizeAthleteName(cleanTo);
    if (!fromKey || !toKey || fromKey === 'bye' || toKey === 'bye') return;
    effectiveRenames.push({ cleanFrom, fromKey, cleanTo, toKey });
  });

  if (effectiveRenames.length === 0) {
    return data;
  }

  const resolveRenamedValue = (rawName: string): { changed: boolean; nextName: string; preservedSuffix?: string } => {
    const trimmed = (rawName ?? '').trim();
    if (!trimmed || trimmed.toUpperCase() === 'BYE') {
      return { changed: false, nextName: rawName };
    }
    const cleanCurrent = stripTitleSuffix(trimmed);
    let currentKey = normalizeAthleteName(cleanCurrent);
    let resolvedName = cleanCurrent;
    let changed = false;

    for (const rule of effectiveRenames) {
      if (currentKey === rule.fromKey || resolvedName === rule.cleanFrom) {
        resolvedName = rule.cleanTo;
        currentKey = rule.toKey;
        changed = true;
      }
    }

    if (!changed) {
      return { changed: false, nextName: rawName };
    }
    const suffix = extractTitleSuffix(trimmed);
    return {
      changed: true,
      nextName: resolvedName,
      preservedSuffix: suffix,
    };
  };

  const nextTournaments = data.tournaments.map((tournament) => {
    let standingsChanged = false;
    const nextStandings = tournament.standings.map((row) => {
      const res = resolveRenamedValue(row.name);
      if (!res.changed) return row;
      standingsChanged = true;
      const nextTitle =
        row.title && row.title !== 'Non-Gelar'
          ? row.title
          : res.preservedSuffix ?? row.title;
      return {
        ...row,
        name: res.nextName,
        title: nextTitle,
      };
    });

    let initialChanged = false;
    const nextInitialRankings = tournament.initialRankings?.map((row) => {
      const res = resolveRenamedValue(row.name);
      if (!res.changed) return row;
      initialChanged = true;
      const nextTitle =
        row.title && row.title !== 'Non-Gelar'
          ? row.title
          : res.preservedSuffix ?? row.title;
      return {
        ...row,
        name: res.nextName,
        ...(nextTitle ? { title: nextTitle } : {}),
      };
    });

    let pairingsChanged = false;
    const nextPairings = tournament.pairings.map((pairing) => {
      const whiteRes = resolveRenamedValue(pairing.whiteName);
      const blackRes = resolveRenamedValue(pairing.blackName);
      if (!whiteRes.changed && !blackRes.changed) return pairing;
      pairingsChanged = true;
      const nextWhiteTitle =
        pairing.whiteTitle && pairing.whiteTitle !== 'Non-Gelar'
          ? pairing.whiteTitle
          : whiteRes.preservedSuffix ?? pairing.whiteTitle;
      const nextBlackTitle =
        pairing.blackTitle && pairing.blackTitle !== 'Non-Gelar'
          ? pairing.blackTitle
          : blackRes.preservedSuffix ?? pairing.blackTitle;
      return {
        ...pairing,
        whiteName: whiteRes.changed ? whiteRes.nextName : pairing.whiteName,
        blackName: blackRes.changed ? blackRes.nextName : pairing.blackName,
        ...(nextWhiteTitle ? { whiteTitle: nextWhiteTitle } : {}),
        ...(nextBlackTitle ? { blackTitle: nextBlackTitle } : {}),
      };
    });

    if (!standingsChanged && !initialChanged && !pairingsChanged) {
      return tournament;
    }

    return {
      ...tournament,
      standings: nextStandings,
      ...(nextInitialRankings ? { initialRankings: nextInitialRankings } : {}),
      pairings: nextPairings,
    };
  });

  // Update athletes in-place or merge duplicates cleanly
  let workingAthletes = data.athletes.map((a) => ({ ...a }));
  for (const rule of effectiveRenames) {
    const oldIdx = workingAthletes.findIndex(
      (a) =>
        normalizeAthleteName(a.fullName) === rule.fromKey ||
        stripTitleSuffix(a.fullName) === rule.cleanFrom
    );
    if (oldIdx < 0) continue;

    const existingTargetIdx = workingAthletes.findIndex(
      (a, idx) =>
        idx !== oldIdx && normalizeAthleteName(a.fullName) === rule.toKey
    );

    if (existingTargetIdx < 0) {
      workingAthletes[oldIdx] = {
        ...workingAthletes[oldIdx],
        fullName: rule.cleanTo,
      };
    } else {
      const oldAth = workingAthletes[oldIdx];
      const targetAth = workingAthletes[existingTargetIdx];
      const preferOld =
        oldAth.id.startsWith('ath-') &&
        !oldAth.id.startsWith('ath-sync-') &&
        !oldAth.id.startsWith('ath-trn-') &&
        targetAth.id.startsWith('ath-trn-');
      const primary = preferOld ? oldAth : targetAth;
      const secondary = preferOld ? targetAth : oldAth;
      const merged: Athlete = {
        ...secondary,
        ...primary,
        fullName: rule.cleanTo,
        title:
          primary.title !== 'Non-Gelar' ? primary.title : secondary.title,
        coachTitle: primary.coachTitle ?? secondary.coachTitle,
        arbiterTitle: primary.arbiterTitle ?? secondary.arbiterTitle,
        committeeRole: primary.committeeRole ?? secondary.committeeRole,
        photoUrl: primary.photoUrl ?? secondary.photoUrl,
        birthDate: primary.birthDate ?? secondary.birthDate,
        birthYear: primary.birthYear ?? secondary.birthYear,
        ratings: {
          standard: Math.max(primary.ratings.standard, secondary.ratings.standard),
          rapid: Math.max(primary.ratings.rapid, secondary.ratings.rapid),
          blitz: Math.max(primary.ratings.blitz, secondary.ratings.blitz),
        },
        tournamentHistory:
          primary.tournamentHistory.length >= secondary.tournamentHistory.length
            ? primary.tournamentHistory
            : secondary.tournamentHistory,
      };
      workingAthletes = workingAthletes
        .map((a) => (a.id === primary.id ? merged : a))
        .filter((a) => a.id !== secondary.id);
    }
  }

  return {
    ...data,
    athletes: workingAthletes,
    tournaments: nextTournaments,
  };
}

export function syncAthletesFromTournaments(
  athletes: Athlete[],
  tournaments: Tournament[],
  excludedNames?: Set<string>
): Athlete[] {
  const seenKeys = new Set<string>(
    athletes.map((a) => normalizeAthleteName(a.fullName)).filter(Boolean)
  );
  const seenSlugs = new Set<string>(
    athletes
      .map((a) => createAthleteSlug(a.fullName))
      .filter((s) => Boolean(s) && s !== 'atlet')
  );
  const seenFolds = new Set<string>();
  const seenCompactFolds = new Set<string>();
  const registeredByFirstChar = new Map<string, string[]>();

  const registerEquivIndex = (rawDisplayName: string) => {
    const fold = foldAthleteNamePhonetic(rawDisplayName);
    if (!fold || fold === 'bye') return;
    if (fold.length >= 4) seenFolds.add(fold);
    const compact = fold.replace(/\s+/g, '');
    if (compact.length >= 7) seenCompactFolds.add(compact);
    const ch = fold[0] ?? '';
    if (ch) {
      const bucket = registeredByFirstChar.get(ch) ?? [];
      bucket.push(rawDisplayName);
      registeredByFirstChar.set(ch, bucket);
    }
  };

  athletes.forEach((a) => registerEquivIndex(a.fullName));

  const excludedRawList = Array.from(excludedNames ?? []).filter(Boolean);
  const excludedSlugs = new Set<string>(
    excludedRawList
      .map((n) => createAthleteSlug(n))
      .filter((s) => Boolean(s) && s !== 'atlet')
  );
  const usedIds = new Set<string>(athletes.map((a) => a.id));
  const additions: Athlete[] = [];

  const nextUniqueId = (baseSlug: string): string => {
    let candidate = baseSlug;
    let counter = 2;
    while (usedIds.has(candidate)) {
      candidate = `${baseSlug}-${counter}`;
      counter += 1;
    }
    usedIds.add(candidate);
    return candidate;
  };

  const toTitleCode = (rawName: string, explicitTitle?: string): TitleCode => {
    const master = resolvePlayerMasterTitle(rawName, [], explicitTitle);
    if (master && TITLE_OPTIONS.includes(master as TitleCode)) {
      return master as TitleCode;
    }
    return 'Non-Gelar';
  };

  const matchesRegisteredEquiv = (cleanDisplayName: string): boolean => {
    const fold = foldAthleteNamePhonetic(cleanDisplayName);
    if (!fold || fold === 'bye') return false;
    if (fold.length >= 4 && seenFolds.has(fold)) return true;
    const compact = fold.replace(/\s+/g, '');
    if (compact.length >= 7 && seenCompactFolds.has(compact)) return true;
    const bucket = registeredByFirstChar.get(fold[0] ?? '');
    if (!bucket) return false;
    return bucket.some((existingName) =>
      areAthleteNamesEquivalent(cleanDisplayName, existingName)
    );
  };

  tournaments.forEach((tournament, tIdx) => {
    const trnTag = (tournament.id || `t${tIdx + 1}`)
      .replace(/^trn-/, '')
      .replace(/[^a-z0-9]+/gi, '-')
      .toLowerCase()
      .slice(0, 14);

    const registerCandidate = (params: {
      rawName: string;
      explicitTitle?: string;
      genderRaw?: string;
      categoryRaw?: string;
      clubCityRaw?: string;
      ratingVal?: number | string;
      seqHint: string;
    }) => {
      const cleanDisplayName = stripTitleSuffix(params.rawName);
      const key = normalizeAthleteName(cleanDisplayName);
      const slug = createAthleteSlug(cleanDisplayName);
      if (!key || key === 'bye') return;
      if (
        excludedNames?.has(key) ||
        (slug && excludedSlugs.has(slug)) ||
        excludedRawList.some((ex) =>
          areAthleteNamesEquivalent(cleanDisplayName, ex)
        )
      ) {
        return;
      }
      if (
        seenKeys.has(key) ||
        (slug && slug !== 'atlet' && seenSlugs.has(slug)) ||
        matchesRegisteredEquiv(cleanDisplayName)
      ) {
        return;
      }
      seenKeys.add(key);
      if (slug && slug !== 'atlet') seenSlugs.add(slug);
      registerEquivIndex(cleanDisplayName);

      const { city, district, club } = mapClubCityToAthleteLocation(
        params.clubCityRaw
      );
      const genderLower = (params.genderRaw ?? '').trim().toLowerCase();
      const catLower = (params.categoryRaw ?? '').trim().toLowerCase();
      const clubCityLower = (params.clubCityRaw ?? '').trim().toLowerCase();
      const isPutri = genderLower === 'putri' || catLower === 'putri' || catLower.includes('putri');
      const isJunior = catLower.includes('junior') || clubCityLower === 'junior';

      const category: AthleteCategory = isPutri
        ? 'Senior Putri'
        : isJunior
          ? 'Junior U-18'
          : 'Senior Putra';
      const numericRating = parseInitialRankNumericRating(params.ratingVal);

      additions.push({
        id: nextUniqueId(`ath-${trnTag}-${params.seqHint}`),
        fullName: cleanDisplayName,
        title: toTitleCode(params.rawName, params.explicitTitle),
        category,
        gender: isPutri ? 'Putri' : 'Putra',
        club,
        city,
        district,
        ratings: {
          standard: numericRating,
          rapid: numericRating,
          blitz: numericRating,
        },
        bio:
          city === 'Kota Batam'
            ? `Atlet catur terdaftar Pengkot PERCASI Kota Batam (Peserta ${tournament.name}).`
            : `Atlet catur asal ${city} terdaftar Pengprov PERCASI Kepulauan Riau (Peserta ${tournament.name}).`,
        federationStatus: 'Atlet',
        tournamentHistory: [],
      });
    };

    (tournament.initialRankings ?? []).forEach((entry, idx) => {
      registerCandidate({
        rawName: entry.name,
        explicitTitle: entry.title,
        genderRaw: entry.gender,
        categoryRaw: entry.category,
        clubCityRaw: entry.clubCity ?? entry.club,
        ratingVal: entry.rating ?? entry.nationalRating,
        seqHint: `ir-${String(entry.sNo ?? idx + 1).padStart(3, '0')}`,
      });
    });

    (tournament.standings ?? []).forEach((entry, idx) => {
      registerCandidate({
        rawName: entry.name,
        explicitTitle: entry.title,
        categoryRaw: entry.category,
        clubCityRaw: entry.club,
        ratingVal: entry.rating,
        seqHint: `st-${String(entry.sNo ?? entry.rank ?? idx + 1).padStart(3, '0')}`,
      });
    });

    (tournament.pairings ?? []).forEach((pairing, idx) => {
      registerCandidate({
        rawName: pairing.whiteName,
        explicitTitle: pairing.whiteTitle,
        seqHint: `p${pairing.round}-${pairing.board}w-${idx + 1}`,
      });
      registerCandidate({
        rawName: pairing.blackName,
        explicitTitle: pairing.blackTitle,
        seqHint: `p${pairing.round}-${pairing.board}b-${idx + 1}`,
      });
    });
  });

  if (additions.length === 0) return athletes;
  return [...athletes, ...additions];
}

export function evaluatePairingOutcome(
  result: string,
  color: 'Putih' | 'Hitam'
): { outcome: MatchOutcome; isForfeit: boolean } {
  const normalized = String(result ?? '')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\u2010-\u2015\u2212]/g, '-')
    .replace(/:/g, '-')
    .replace(/\s+/g, '')
    .toUpperCase();
  if (!normalized || normalized === '*') {
    return { outcome: 'Berlangsung', isForfeit: false };
  }
  const isForfeit =
    normalized.includes('F') ||
    normalized.includes('+') ||
    normalized.includes('WO') ||
    normalized === '0-0' ||
    normalized === '---' ||
    normalized === '--';

  if (
    normalized === '1-0' ||
    normalized === '1F-0F' ||
    normalized === '1F-0' ||
    normalized === '1-0F' ||
    normalized === '+--' ||
    normalized === '+/-' ||
    normalized === '+-'
  ) {
    return { outcome: color === 'Putih' ? 'Menang' : 'Kalah', isForfeit };
  }
  if (
    normalized === '0-1' ||
    normalized === '0F-1F' ||
    normalized === '0-1F' ||
    normalized === '0F-1' ||
    normalized === '--+' ||
    normalized === '-/+' ||
    normalized === '-+'
  ) {
    return { outcome: color === 'Hitam' ? 'Menang' : 'Kalah', isForfeit };
  }
  if (
    normalized === '0F-0F' ||
    normalized === '0F-0' ||
    normalized === '0-0F' ||
    normalized === '0-0' ||
    normalized === '---' ||
    normalized === '--' ||
    normalized === 'F-F' ||
    normalized === 'WO'
  ) {
    return { outcome: 'Kalah', isForfeit: true };
  }
  if (
    normalized === '½-½' ||
    normalized === '1/2-1/2' ||
    normalized === '0.5-0.5' ||
    normalized === '0,5-0,5' ||
    normalized === '½' ||
    normalized === '1/2'
  ) {
    return { outcome: 'Remis', isForfeit };
  }

  return { outcome: 'Berlangsung', isForfeit };
}

export function isByeParticipantName(name?: string): boolean {
  const norm = normalizeAthleteName(name ?? '');
  if (!norm) return false;
  return (
    norm === 'bye' ||
    norm === 'not paired' ||
    norm === 'unpaired' ||
    norm === 'free point' ||
    norm === 'free win' ||
    /^bye\b/.test(norm)
  );
}

export type PairingDisplayKind = 'played' | 'wo' | 'bye' | 'ongoing';

export interface PairingResultMeta {
  kind: PairingDisplayKind;
  shortLabel: string;
  detailLabel?: string;
  winnerSide?: 'Putih' | 'Hitam' | 'DoubleForfeit' | 'Draw';
}

export function getPairingResultMeta(
  pairing: Pick<RoundPairing, 'whiteName' | 'blackName' | 'result'>
): PairingResultMeta {
  const rawResult = String(pairing.result ?? '').trim();
  const whiteIsBye = isByeParticipantName(pairing.whiteName);
  const blackIsBye = isByeParticipantName(pairing.blackName);
  const resultUpper = rawResult.toUpperCase();
  const resultHasBye = resultUpper.includes('BYE');

  const whiteEval = evaluatePairingOutcome(rawResult, 'Putih');
  if (whiteIsBye || blackIsBye || resultHasBye) {
    if (whiteEval.outcome === 'Berlangsung') {
      return {
        kind: 'bye',
        shortLabel: 'BYE',
        detailLabel: 'Menang BYE',
        winnerSide: blackIsBye ? 'Putih' : whiteIsBye ? 'Hitam' : undefined,
      };
    }
    const winnerSide: 'Putih' | 'Hitam' | undefined =
      blackIsBye && !whiteIsBye
        ? 'Putih'
        : whiteIsBye && !blackIsBye
          ? 'Hitam'
          : undefined;
    const isWin =
      (winnerSide === 'Putih' && whiteEval.outcome === 'Menang') ||
      (winnerSide === 'Hitam' && whiteEval.outcome === 'Kalah');
    return {
      kind: 'bye',
      shortLabel: isWin ? 'Menang BYE' : 'BYE',
      detailLabel: isWin ? 'BYE · Tanpa Lawan' : 'BYE',
      winnerSide,
    };
  }

  if (whiteEval.outcome === 'Berlangsung') {
    return {
      kind: 'ongoing',
      shortLabel: 'Berlangsung',
    };
  }

  if (whiteEval.isForfeit) {
    if (whiteEval.outcome === 'Menang') {
      return {
        kind: 'wo',
        shortLabel: 'Menang WO',
        detailLabel: 'Putih Menang WO · Hitam Kalah WO',
        winnerSide: 'Putih',
      };
    }
    if (whiteEval.outcome === 'Kalah') {
      const normalized = rawResult
        .replace(/[\u200B-\u200D\uFEFF]/g, '')
        .replace(/[\u2010-\u2015\u2212]/g, '-')
        .replace(/:/g, '-')
        .replace(/\s+/g, '')
        .toUpperCase();
      const isDoubleForfeit =
        normalized === '0F-0F' ||
        normalized === '0F-0' ||
        normalized === '0-0F' ||
        normalized === '0-0' ||
        normalized === '---' ||
        normalized === '--' ||
        normalized === 'F-F';
      if (isDoubleForfeit) {
        return {
          kind: 'wo',
          shortLabel: 'Kalah WO (Ganda)',
          detailLabel: 'Kedua Pemain Kalah WO',
          winnerSide: 'DoubleForfeit',
        };
      }
      return {
        kind: 'wo',
        shortLabel: 'Menang WO',
        detailLabel: 'Hitam Menang WO · Putih Kalah WO',
        winnerSide: 'Hitam',
      };
    }
    return {
      kind: 'wo',
      shortLabel: 'WO',
      detailLabel: 'Tidak Dimainkan (WO)',
    };
  }

  return {
    kind: 'played',
    shortLabel: rawResult || '-',
    winnerSide:
      whiteEval.outcome === 'Menang'
        ? 'Putih'
        : whiteEval.outcome === 'Kalah'
          ? 'Hitam'
          : 'Draw',
  };
}

function finalizeColorStats(
  wins: number,
  draws: number,
  losses: number
): ColorWdlStats {
  const games = wins + draws + losses;
  const points = wins + draws * 0.5;
  return {
    games,
    wins,
    draws,
    losses,
    points,
    winRate: games > 0 ? Math.round((wins / games) * 1000) / 10 : 0,
    scoreRate: games > 0 ? Math.round((points / games) * 1000) / 10 : 0,
  };
}

export function buildAthleteDetailProfile(
  identifier: string,
  athletes: Athlete[],
  tournaments: Tournament[]
): AthleteDetailProfile {
  const byId = athletes.find((a) => a.id === identifier);
  const identifierKey = normalizeAthleteName(identifier);
  const identifierSlug = createAthleteSlug(identifier);
  const candidateSlugAliases = ATHLETE_SLUG_ALIASES[identifierSlug] ?? [identifierSlug];
  const registeredAthlete =
    byId ??
    athletes.find((a) => normalizeAthleteName(a.fullName) === identifierKey) ??
    athletes.find((a) => candidateSlugAliases.includes(createAthleteSlug(a.fullName))) ??
    athletes.find((a) => areAthleteNamesEquivalent(a.fullName, identifier));

  let targetKey = registeredAthlete
    ? normalizeAthleteName(registeredAthlete.fullName)
    : identifierKey;

  if (!registeredAthlete && identifierSlug) {
    let resolvedName: string | undefined;
    for (const tournament of tournaments) {
      const fromInit = tournament.initialRankings?.find((ir) =>
        candidateSlugAliases.includes(createAthleteSlug(ir.name))
      );
      if (fromInit) {
        resolvedName = fromInit.name;
        break;
      }
      const fromStanding = tournament.standings.find((s) =>
        candidateSlugAliases.includes(createAthleteSlug(s.name))
      );
      if (fromStanding) {
        resolvedName = fromStanding.name;
        break;
      }
      const fromPairing = tournament.pairings.find(
        (p) =>
          candidateSlugAliases.includes(createAthleteSlug(p.whiteName)) ||
          candidateSlugAliases.includes(createAthleteSlug(p.blackName))
      );
      if (fromPairing) {
        resolvedName = candidateSlugAliases.includes(
          createAthleteSlug(fromPairing.whiteName)
        )
          ? fromPairing.whiteName
          : fromPairing.blackName;
        break;
      }
    }
    if (!resolvedName) {
      for (const tournament of tournaments) {
        const equivInit = tournament.initialRankings?.find((ir) =>
          areAthleteNamesEquivalent(ir.name, identifier)
        );
        if (equivInit) {
          resolvedName = equivInit.name;
          break;
        }
        const equivStanding = tournament.standings.find((s) =>
          areAthleteNamesEquivalent(s.name, identifier)
        );
        if (equivStanding) {
          resolvedName = equivStanding.name;
          break;
        }
        const equivPairing = tournament.pairings.find(
          (p) =>
            areAthleteNamesEquivalent(p.whiteName, identifier) ||
            areAthleteNamesEquivalent(p.blackName, identifier)
        );
        if (equivPairing) {
          resolvedName = areAthleteNamesEquivalent(equivPairing.whiteName, identifier)
            ? equivPairing.whiteName
            : equivPairing.blackName;
          break;
        }
      }
    }
    if (resolvedName) {
      targetKey = normalizeAthleteName(resolvedName);
    }
  }

  const standingsRecords: AthleteTournamentStandingSummary[] = [];
  let matchedStanding: StandingEntry | undefined;
  let matchedInitial: InitialRankEntry | undefined;
  let fallbackDisplayName = registeredAthlete?.fullName ?? stripTitleSuffix(identifier);
  let fallbackTitle = registeredAthlete?.title ?? extractTitleSuffix(identifier) ?? 'Non-Gelar';

  const matches: AthleteMatchRecord[] = [];
  let whiteWins = 0;
  let whiteDraws = 0;
  let whiteLosses = 0;
  let blackWins = 0;
  let blackDraws = 0;
  let blackLosses = 0;
  let whiteWoWins = 0;
  let whiteWoLosses = 0;
  let blackWoWins = 0;
  let blackWoLosses = 0;
  let whiteByeWins = 0;
  let blackByeWins = 0;
  let byeOther = 0;
  let ongoingGames = 0;

  const targetSlug = createAthleteSlug(registeredAthlete?.fullName ?? targetKey);
  const referenceNames = Array.from(
    new Set(
      [registeredAthlete?.fullName, fallbackDisplayName, targetKey, identifier]
        .map((n) => stripTitleSuffix(n ?? ''))
        .filter((n) => Boolean(n) && normalizeAthleteName(n) !== 'bye')
    )
  );
  const matchesTargetPlayer = (
    candidateName?: string,
    extraRefs: string[] = []
  ): boolean => {
    if (!candidateName) return false;
    if (normalizeAthleteName(candidateName) === targetKey) return true;
    if (targetSlug && targetSlug !== 'atlet') {
      const candidateSlug = createAthleteSlug(candidateName);
      if (candidateSlug === targetSlug) return true;
    }
    if (referenceNames.some((ref) => areAthleteNamesEquivalent(candidateName, ref))) {
      return true;
    }
    if (extraRefs.some((ref) => areAthleteNamesEquivalent(candidateName, ref))) {
      return true;
    }
    return false;
  };

  const orderedTournaments = sortTournamentsByDateDesc(tournaments);
  orderedTournaments.forEach((tournament) => {
    const tournamentInitMatch = Array.isArray(tournament.initialRankings)
      ? tournament.initialRankings.find((ir) => matchesTargetPlayer(ir.name))
      : undefined;

    if (!matchedInitial && tournamentInitMatch) {
      matchedInitial = tournamentInitMatch;
      if (!registeredAthlete && tournamentInitMatch.name) {
        const cleanInitName = stripTitleSuffix(tournamentInitMatch.name);
        if (cleanInitName === 'Isma Yudi' || (cleanInitName.length > fallbackDisplayName.length && cleanInitName !== 'Ismail Yudi')) {
          fallbackDisplayName = cleanInitName;
        }
      }
      if (fallbackTitle === 'Non-Gelar') {
        const fromInitTitle = normalizeMasterTitleCode(
          tournamentInitMatch.title ?? extractTitleSuffix(tournamentInitMatch.name)
        );
        if (fromInitTitle) fallbackTitle = fromInitTitle;
      }
    }

    const extraInitRefs = tournamentInitMatch?.name ? [tournamentInitMatch.name] : [];
    const standing = tournament.standings.find((s) =>
      matchesTargetPlayer(s.name, extraInitRefs)
    );

    if (standing) {
      if (!matchedStanding) {
        matchedStanding = standing;
      }
      if (!registeredAthlete && standing.name) {
        const cleanStandingName = stripTitleSuffix(standing.name);
        if (cleanStandingName === 'Isma Yudi' || (cleanStandingName.length > fallbackDisplayName.length && cleanStandingName !== 'Ismail Yudi')) {
          fallbackDisplayName = cleanStandingName;
        }
        if (standing.title && standing.title !== 'Non-Gelar') {
          fallbackTitle = standing.title;
        }
      }
      standingsRecords.push({
        tournamentId: tournament.id,
        tournamentName: tournament.name,
        date:
          tournament.id === 'trn-kejurkot-2026'
            ? '5 Juli 2026'
            : `${tournament.startDate} – ${tournament.endDate}`,
        timeControlCategory: tournament.timeControlCategory,
        rank: standing.rank,
        totalParticipants: tournament.standings.length || tournament.participantsCount,
        pointsDisplay: standing.pointsDisplay ?? standing.points.toFixed(1),
        bhDisplay: standing.bhDisplay ?? standing.buchholz.toFixed(1),
        sb: standing.sb,
        ps: standing.ps,
        ratingChange: standing.ratingChange,
      });
    }

    const standingByName = new Map<string, StandingEntry>();
    const standingBySlug = new Map<string, StandingEntry>();
    const standingBySeed = new Map<number, StandingEntry>();
    const totalParticipants = tournament.standings.length || tournament.participantsCount;
    tournament.standings.forEach((s) => {
      const sKey = normalizeAthleteName(s.name);
      if (sKey && !standingByName.has(sKey)) {
        standingByName.set(sKey, s);
      }
      const sSlug = createAthleteSlug(s.name);
      if (sSlug && sSlug !== 'atlet' && !standingBySlug.has(sSlug)) {
        standingBySlug.set(sSlug, s);
      }
      if (typeof s.sNo === 'number' && !standingBySeed.has(s.sNo)) {
        standingBySeed.set(s.sNo, s);
      }
    });

    const tournamentTargetRefs = Array.from(
      new Set(
        [standing?.name, tournamentInitMatch?.name].filter((n): n is string => Boolean(n))
      )
    );
    const tournamentRefName = standing?.name ?? tournamentInitMatch?.name;
    const tournamentSeed = standing?.sNo ?? tournamentInitMatch?.sNo;
    const standingAtSeed =
      tournamentSeed !== undefined ? standingBySeed.get(tournamentSeed) : undefined;
    const seedOwnerMatchesTarget =
      !standingAtSeed ||
      !tournamentRefName ||
      areNamesSimilarForSameTournamentSeed(standingAtSeed.name, tournamentRefName);

    const sortedPairings = [...tournament.pairings].sort((a, b) =>
      a.round !== b.round ? a.round - b.round : a.board - b.board
    );
    const seenRoundsInTournament = new Set<number>();
    let tournamentMatchCount = 0;
    let tournamentMatchPoints = 0;

    const matchesViaSameTournamentSeed = (
      playerName: string | undefined,
      playerSeed: number | undefined
    ): boolean => {
      if (tournamentSeed === undefined || playerSeed !== tournamentSeed) {
        return false;
      }
      if (!seedOwnerMatchesTarget) return false;
      const trimmed = String(playerName ?? '').trim();
      if (!trimmed) {
        return Boolean(standing || !standingAtSeed);
      }
      return (
        Boolean(tournamentRefName) &&
        areNamesSimilarForSameTournamentSeed(trimmed, tournamentRefName)
      );
    };

    sortedPairings.forEach((pairing) => {
      const matchesWhite =
        matchesTargetPlayer(pairing.whiteName, tournamentTargetRefs) ||
        matchesViaSameTournamentSeed(pairing.whiteName, pairing.whiteSeed);
      const matchesBlack =
        matchesTargetPlayer(pairing.blackName, tournamentTargetRefs) ||
        matchesViaSameTournamentSeed(pairing.blackName, pairing.blackSeed);

      if (!matchesWhite && !matchesBlack) return;
      if (seenRoundsInTournament.has(pairing.round)) return;
      seenRoundsInTournament.add(pairing.round);

      const color: 'Putih' | 'Hitam' = matchesWhite ? 'Putih' : 'Hitam';
      const { outcome, isForfeit: parsedIsForfeit } = evaluatePairingOutcome(pairing.result, color);
      tournamentMatchCount += 1;
      if (outcome === 'Menang') {
        tournamentMatchPoints += 1;
      } else if (outcome === 'Remis') {
        tournamentMatchPoints += 0.5;
      }

      if (outcome === 'Berlangsung') {
        ongoingGames += 1;
        return;
      }

      const opponentName = matchesWhite ? pairing.blackName : pairing.whiteName;
      const isBye =
        isByeParticipantName(opponentName) ||
        String(pairing.result ?? '').toUpperCase().includes('BYE');
      const isForfeit = !isBye && parsedIsForfeit;

      if (isBye) {
        if (outcome === 'Menang') {
          if (color === 'Putih') whiteByeWins += 1;
          else blackByeWins += 1;
        } else {
          byeOther += 1;
        }
      } else if (isForfeit) {
        if (color === 'Putih') {
          if (outcome === 'Menang') whiteWoWins += 1;
          else whiteWoLosses += 1;
        } else {
          if (outcome === 'Menang') blackWoWins += 1;
          else blackWoLosses += 1;
        }
      } else if (color === 'Putih') {
        if (outcome === 'Menang') whiteWins += 1;
        else if (outcome === 'Remis') whiteDraws += 1;
        else whiteLosses += 1;
      } else {
        if (outcome === 'Menang') blackWins += 1;
        else if (outcome === 'Remis') blackDraws += 1;
        else blackLosses += 1;
      }

      const opponentSeed = matchesWhite ? pairing.blackSeed : pairing.whiteSeed;
      const opponentSlug = createAthleteSlug(opponentName);
      const opponentStanding =
        standingByName.get(normalizeAthleteName(opponentName)) ??
        (opponentSlug && opponentSlug !== 'atlet'
          ? standingBySlug.get(opponentSlug)
          : undefined) ??
        (opponentName
          ? tournament.standings.find((s) =>
              areAthleteNamesEquivalent(s.name, opponentName)
            )
          : undefined) ??
        (!String(opponentName ?? '').trim() && opponentSeed !== undefined
          ? standingBySeed.get(opponentSeed)
          : undefined);

      matches.push({
        tournamentId: tournament.id,
        tournamentName: tournament.name,
        tournamentStatus: tournament.status,
        timeControlCategory: tournament.timeControlCategory,
        round: pairing.round,
        board: pairing.board,
        color,
        playerNameInMatch: matchesWhite ? pairing.whiteName : pairing.blackName,
        playerPoints: matchesWhite ? pairing.whitePoints : pairing.blackPoints,
        opponentName,
        opponentSeed,
        opponentPoints: matchesWhite ? pairing.blackPoints : pairing.whitePoints,
        ...(opponentStanding
          ? {
              opponentFinalResult: {
                rank: opponentStanding.rank,
                totalParticipants,
                pointsDisplay:
                  opponentStanding.pointsDisplay ?? String(opponentStanding.points),
                bhDisplay:
                  opponentStanding.bhDisplay ??
                  (Number.isFinite(opponentStanding.buchholz)
                    ? String(opponentStanding.buchholz)
                    : undefined),
              },
            }
          : {}),
        result: pairing.result,
        outcome,
        isForfeit,
        isBye,
      });
    });

    if (!standing && (tournamentMatchCount > 0 || Boolean(tournamentInitMatch))) {
      const formattedPoints =
        tournamentMatchCount > 0
          ? tournamentMatchPoints === 0.5
            ? '½'
            : tournamentMatchPoints % 1 === 0.5
              ? `${Math.floor(tournamentMatchPoints)}½`
              : String(tournamentMatchPoints)
          : '-';
      const statusLabel =
        tournament.status === 'Sedang Berlangsung'
          ? 'Berlangsung'
          : tournamentInitMatch?.sNo
            ? `No. Awal #${tournamentInitMatch.sNo}`
            : 'Peserta';
      standingsRecords.push({
        tournamentId: tournament.id,
        tournamentName: tournament.name,
        date:
          tournament.id === 'trn-kejurkot-2026'
            ? '5 Juli 2026'
            : `${tournament.startDate} – ${tournament.endDate}`,
        timeControlCategory: tournament.timeControlCategory,
        statusLabel,
        totalParticipants: Math.max(
          tournament.standings.length,
          tournament.initialRankings?.length ?? 0,
          tournament.participantsCount
        ),
        pointsDisplay: formattedPoints,
        bhDisplay: '-',
        sb: '-',
        ps: '-',
        ratingChange: 0,
      });
    }
  });

  const whiteStats = finalizeColorStats(whiteWins, whiteDraws, whiteLosses);
  const blackStats = finalizeColorStats(blackWins, blackDraws, blackLosses);
  const totalStats = finalizeColorStats(
    whiteWins + blackWins,
    whiteDraws + blackDraws,
    whiteLosses + blackLosses
  );
  const walkoverWins = whiteWoWins + blackWoWins;
  const walkoverLosses = whiteWoLosses + blackWoLosses;
  const walkoverStats: WalkoverBreakdownStats = {
    total: walkoverWins + walkoverLosses,
    wins: walkoverWins,
    losses: walkoverLosses,
    whiteWins: whiteWoWins,
    whiteLosses: whiteWoLosses,
    blackWins: blackWoWins,
    blackLosses: blackWoLosses,
  };
  const byeWins = whiteByeWins + blackByeWins;
  const byeStats: ByeBreakdownStats = {
    total: byeWins + byeOther,
    wins: byeWins,
    whiteWins: whiteByeWins,
    blackWins: blackByeWins,
    other: byeOther,
  };

  const resolvedCity = registeredAthlete
    ? getAthleteCity(registeredAthlete)
    : matchedInitial?.clubCity
      ? inferAthleteCity(matchedInitial.clubCity)
      : matchedStanding?.club
        ? inferAthleteCity(matchedStanding.club)
        : 'Kota Batam';

  const resolvedFullName = registeredAthlete?.fullName ?? fallbackDisplayName;

  return {
    key: targetKey,
    fullName: resolvedFullName,
    title: fallbackTitle,
    coachTitle: registeredAthlete?.coachTitle,
    arbiterTitle: registeredAthlete?.arbiterTitle,
    committeeRole: resolveAthleteCommitteeRole(
      resolvedFullName,
      registeredAthlete?.committeeRole
    ),
    fed: matchedStanding?.fed ?? matchedInitial?.fed ?? (registeredAthlete ? 'INA' : undefined),
    category: registeredAthlete
      ? formatAthleteCategoryLabel(registeredAthlete)
      : matchedStanding?.category ?? 'Peserta Turnamen',
    subCategory: registeredAthlete
      ? getAthleteCategoryParts(registeredAthlete).subCategory
      : undefined,
    club:
      registeredAthlete?.club ??
      (matchedStanding?.club && matchedStanding.club !== '-'
        ? matchedStanding.club
        : 'Peserta Turnamen PERCASI Kepulauan Riau'),
    city: resolvedCity,
    district:
      registeredAthlete?.district && registeredAthlete.district !== '-'
        ? registeredAthlete.district
        : undefined,
    birthDate: registeredAthlete?.birthDate,
    birthYear: registeredAthlete?.birthYear,
    age: calculateAthleteAge(
      registeredAthlete?.birthDate,
      registeredAthlete?.birthYear
    ),
    photoUrl: registeredAthlete?.photoUrl,
    federationStatus: registeredAthlete?.federationStatus,
    bio:
      registeredAthlete?.bio ||
      `Peserta turnamen resmi asal ${resolvedCity} yang tercatat dalam arsip pertandingan PERCASI.`,
    ratings: registeredAthlete?.ratings,
    tournamentRating:
      matchedStanding?.rating ??
      matchedInitial?.rating ??
      matchedInitial?.nationalRating,
    seedNumber: matchedStanding?.sNo ?? matchedInitial?.sNo,
    registeredAthlete,
    totalStats,
    whiteStats,
    blackStats,
    walkoverStats,
    byeStats,
    scheduledGames: totalStats.games + walkoverStats.total + byeStats.total,
    ongoingGames,
    matches,
    standingsRecords,
  };
}

export type AthleteMatchCategoryFilter =
  | 'Semua'
  | 'Dimainkan'
  | 'WO'
  | 'BYE'
  | 'Putih'
  | 'Hitam';

export function getAthleteMatchFilterOptions(
  matches: AthleteMatchRecord[],
  tournamentFilter = 'all'
): {
  tournaments: { id: string; name: string; count: number }[];
  rounds: number[];
} {
  const tournamentMap = new Map<string, { id: string; name: string; count: number }>();
  const roundSet = new Set<number>();

  matches.forEach((m) => {
    const existing = tournamentMap.get(m.tournamentId);
    if (existing) {
      existing.count += 1;
    } else {
      tournamentMap.set(m.tournamentId, {
        id: m.tournamentId,
        name: m.tournamentName,
        count: 1,
      });
    }
    if (tournamentFilter === 'all' || m.tournamentId === tournamentFilter) {
      roundSet.add(m.round);
    }
  });

  return {
    tournaments: Array.from(tournamentMap.values()),
    rounds: Array.from(roundSet).sort((a, b) => a - b),
  };
}

export function filterAthleteMatchRecords(
  matches: AthleteMatchRecord[],
  filters: {
    category?: AthleteMatchCategoryFilter;
    tournamentId?: string | 'all';
    round?: number | 'all';
  }
): AthleteMatchRecord[] {
  const category = filters.category ?? 'Semua';
  const tournamentId = filters.tournamentId ?? 'all';
  const round = filters.round ?? 'all';

  return matches.filter((m) => {
    if (tournamentId !== 'all' && m.tournamentId !== tournamentId) {
      return false;
    }
    if (round !== 'all' && m.round !== round) {
      return false;
    }
    if (category === 'Dimainkan' && (m.isForfeit || m.isBye)) {
      return false;
    }
    if (category === 'WO' && (!m.isForfeit || m.isBye)) {
      return false;
    }
    if (category === 'BYE' && !m.isBye) {
      return false;
    }
    if ((category === 'Putih' || category === 'Hitam') && m.color !== category) {
      return false;
    }
    return true;
  });
}

export function parseInitialRankNumericRating(
  value: number | string | undefined
): number {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value > 0 ? value : 0;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed || trimmed === '-') return 0;
    const parsed = Number.parseInt(trimmed.replace(/[^\d]/g, ''), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  }
  return 0;
}

export function sortInitialRankings(
  entries: InitialRankEntry[]
): InitialRankEntry[] {
  return [...entries]
    .sort((a, b) => {
      const ratingA = Math.max(
        parseInitialRankNumericRating(a.rating),
        parseInitialRankNumericRating(a.nationalRating),
        parseInitialRankNumericRating(a.internationalRating)
      );
      const ratingB = Math.max(
        parseInitialRankNumericRating(b.rating),
        parseInitialRankNumericRating(b.nationalRating),
        parseInitialRankNumericRating(b.internationalRating)
      );
      if (ratingA > 0 && ratingB > 0) {
        if (ratingA !== ratingB) return ratingB - ratingA;
      } else if (ratingA > 0) {
        return -1;
      } else if (ratingB > 0) {
        return 1;
      }
      const nameCmp = a.name
        .trim()
        .localeCompare(b.name.trim(), 'id', { sensitivity: 'base' });
      if (nameCmp !== 0) return nameCmp;
      return (a.sNo ?? 0) - (b.sNo ?? 0);
    })
    .map((entry, idx) => ({
      ...entry,
      sNo: idx + 1,
    }));
}

export function buildInitialRankings(
  standings: StandingEntry[],
  customInitialRankings?: InitialRankEntry[]
): InitialRankEntry[] {
  if (customInitialRankings && customInitialRankings.length > 0) {
    return [...customInitialRankings].sort((a, b) => a.sNo - b.sNo);
  }
  return [...standings]
    .sort((a, b) => {
      const seedA = a.sNo ?? a.rank;
      const seedB = b.sNo ?? b.rank;
      if (seedA !== seedB) return seedA - seedB;
      const ratingA = typeof a.rating === 'number' ? a.rating : 0;
      const ratingB = typeof b.rating === 'number' ? b.rating : 0;
      if (ratingA !== ratingB) return ratingB - ratingA;
      return a.name.localeCompare(b.name, 'id');
    })
    .map((row, idx) => ({
      sNo: row.sNo ?? idx + 1,
      name: row.name,
      rating: row.rating,
      fed: row.fed,
      category: row.category,
      title: row.title,
      club: row.club,
    }));
}

export function filterPairingsByRound(
  pairings: RoundPairing[],
  selectedRound: number | 'all'
): number[] {
  const roundNumbers = Array.from(new Set(pairings.map((p) => p.round))).sort(
    (a, b) => a - b
  );
  if (selectedRound === 'all') return roundNumbers;
  return roundNumbers.filter((rnd) => rnd === selectedRound);
}

export function resolvePublicAssetUrl(assetPath: string, baseUrl?: string): string {
  const cleanAsset = assetPath.replace(/^\.\//, '').replace(/^\/+/, '');
  const resolvedBase =
    baseUrl ??
    ((import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? './');
  if (!resolvedBase || resolvedBase === './') {
    return `./${cleanAsset}`;
  }
  const normalizedBase = resolvedBase.endsWith('/')
    ? resolvedBase
    : `${resolvedBase}/`;
  return `${normalizedBase}${cleanAsset}`;
}

function parseTimestampMs(iso?: string): number {
  if (!iso) return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}

export function pickAuthoritativePortalData(options: {
  seedData: PortalData;
  publishedData?: PortalData | null;
  localData?: PortalData | null;
  localEdited?: boolean;
  cloudSynced?: boolean;
  migrate: (data: PortalData) => PortalData;
}): PortalData {
  const {
    seedData,
    publishedData,
    localData,
    localEdited = false,
    cloudSynced = false,
    migrate,
  } = options;
  const seedMs = parseTimestampMs(seedData.updatedAt);
  const pubMs = publishedData ? parseTimestampMs(publishedData.updatedAt) : 0;

  const deployedBase =
    publishedData && pubMs >= seedMs ? migrate(publishedData) : migrate(seedData);
  const deployedMs = Math.max(seedMs, pubMs);

  if (!localData || (!localEdited && !cloudSynced)) {
    return deployedBase;
  }

  const localMs = parseTimestampMs(localData.updatedAt);
  if (localMs > deployedMs) {
    return migrate(localData);
  }
  return deployedBase;
}

export function calculateAthleteAge(
  birthDate?: string,
  birthYear?: number,
  referenceDate: Date = new Date()
): number | null {
  if (birthDate) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate.trim());
    if (match) {
      const year = Number.parseInt(match[1], 10);
      const month = Number.parseInt(match[2], 10);
      const day = Number.parseInt(match[3], 10);
      const refYear = referenceDate.getFullYear();
      const refMonth = referenceDate.getMonth() + 1;
      const refDay = referenceDate.getDate();
      let age = refYear - year;
      if (refMonth < month || (refMonth === month && refDay < day)) {
        age -= 1;
      }
      return age >= 0 && age <= 120 ? age : null;
    }
  }
  if (birthYear && Number.isFinite(birthYear)) {
    const age = referenceDate.getFullYear() - birthYear;
    return age >= 0 && age <= 120 ? age : null;
  }
  return null;
}

const INDONESIAN_MONTHS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function formatAthleteBirthDisplay(
  birthDate?: string,
  birthYear?: number
): string {
  if (birthDate) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate.trim());
    if (match) {
      const year = Number.parseInt(match[1], 10);
      const monthIdx = Number.parseInt(match[2], 10) - 1;
      const day = Number.parseInt(match[3], 10);
      const monthName = INDONESIAN_MONTHS[monthIdx];
      if (monthName && day >= 1 && day <= 31) {
        return `${day} ${monthName} ${year}`;
      }
    }
    return birthDate;
  }
  if (birthYear && Number.isFinite(birthYear)) {
    return `Tahun ${birthYear}`;
  }
  return '-';
}

export function isFirestoreQuotaError(error: unknown): boolean {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '').toLowerCase()
      : '';
  const msg =
    error instanceof Error
      ? error.message.toLowerCase()
      : String(error ?? '').toLowerCase();
  return (
    code === 'resource-exhausted' ||
    msg.includes('quota limit exceeded') ||
    msg.includes('quota exceeded') ||
    msg.includes('resource-exhausted') ||
    msg.includes('free daily read units')
  );
}

export function resolveJuniorKuFromAge(
  birthDate?: string,
  birthYear?: number,
  referenceDate: Date = new Date()
): JuniorSubCategory | undefined {
  const age = calculateAthleteAge(birthDate, birthYear, referenceDate);
  if (age === null) return undefined;
  const clamped = Math.max(7, Math.min(20, age));
  return `KU-${clamped}` as JuniorSubCategory;
}

export interface JuniorSdBirthDateSpec {
  fullName: string;
  birthDate: string;
  birthYear: number;
}

export const JUNIOR_SD_BIRTH_DATE_RECORDS: readonly JuniorSdBirthDateSpec[] = [
  { fullName: 'Abqari Fattah Alfian', birthDate: '2017-02-23', birthYear: 2017 },
  { fullName: 'Adinath T.', birthDate: '2016-05-21', birthYear: 2016 },
  { fullName: 'Alexander Putra Sihaloho', birthDate: '2015-09-05', birthYear: 2015 },
  { fullName: 'Alfian Rizky Putra', birthDate: '2014-08-30', birthYear: 2014 },
  { fullName: 'Ardian Dhimas Satria', birthDate: '2015-07-21', birthYear: 2015 },
  { fullName: 'Arfan Adhyastha Prabowo', birthDate: '2014-11-30', birthYear: 2014 },
  { fullName: 'Arsya Virdianta Sitepu', birthDate: '2016-02-06', birthYear: 2016 },
  { fullName: 'Aslam Attaya Bilal', birthDate: '2015-12-30', birthYear: 2015 },
  { fullName: 'Avinesh Vinu Anandharekha', birthDate: '2014-10-24', birthYear: 2014 },
  { fullName: 'Brely Yan Lim', birthDate: '2017-04-09', birthYear: 2017 },
  { fullName: 'Charisma Mahadoa Doloksaribu', birthDate: '2016-05-17', birthYear: 2016 },
  { fullName: 'David Ranof', birthDate: '2014-11-19', birthYear: 2014 },
  { fullName: 'Fauzan Akbar Rashidi', birthDate: '2017-09-23', birthYear: 2017 },
  { fullName: 'Fayyadh Aldan Khairi', birthDate: '2014-12-05', birthYear: 2014 },
  { fullName: 'Finley Yoo', birthDate: '2016-01-09', birthYear: 2016 },
  { fullName: 'Gibran Alkahfi Hidayat', birthDate: '2018-02-10', birthYear: 2018 },
  { fullName: 'Hanindityo Josi', birthDate: '2015-07-24', birthYear: 2015 },
  { fullName: 'Harrell Jaya Prakarsa Simanungkalit', birthDate: '2015-08-15', birthYear: 2015 },
  { fullName: 'Ibrahim Hanif Marpaung', birthDate: '2016-09-09', birthYear: 2016 },
  { fullName: 'Jayvel Maxmikkel The', birthDate: '2022-09-06', birthYear: 2022 },
  { fullName: 'Jonas Maxmikkel The', birthDate: '2021-05-10', birthYear: 2021 },
  { fullName: 'Ken Jordan Lim', birthDate: '2017-08-02', birthYear: 2017 },
  { fullName: 'Kenzie Arthur Arrasyid', birthDate: '2015-01-18', birthYear: 2015 },
  { fullName: 'Kevin Franska Hidayat', birthDate: '2019-03-09', birthYear: 2019 },
  { fullName: 'Mario Sitohang', birthDate: '2016-08-02', birthYear: 2016 },
  { fullName: 'Muhammad Alfarizi', birthDate: '2014-06-19', birthYear: 2014 },
  { fullName: 'Muhammad Fatih Alkautsar Hamonangan', birthDate: '2014-07-19', birthYear: 2014 },
  { fullName: 'Muhammad Ziyad Ahsan', birthDate: '2014-08-12', birthYear: 2014 },
  { fullName: 'Nabil Achmad Attaya', birthDate: '2016-10-27', birthYear: 2016 },
  { fullName: 'Pradyun Adith Guru', birthDate: '2017-02-17', birthYear: 2017 },
  { fullName: 'Rafaell Reagan Chiang', birthDate: '2015-12-19', birthYear: 2015 },
  { fullName: 'Rayyan Al-Fatih Ishak', birthDate: '2019-07-04', birthYear: 2019 },
  { fullName: 'Reagan Langit Pardede', birthDate: '2016-07-26', birthYear: 2016 },
  { fullName: 'Shivnand Gouripuram', birthDate: '2016-05-06', birthYear: 2016 },
  { fullName: 'Sulthan Nazhirul Asrofi', birthDate: '2015-03-04', birthYear: 2015 },
  { fullName: 'Therry Wisely Rynn', birthDate: '2015-01-21', birthYear: 2015 },
];

const JUNIOR_SD_BIRTH_DATE_BY_NAME = new Map<string, JuniorSdBirthDateSpec>(
  JUNIOR_SD_BIRTH_DATE_RECORDS.map((spec) => [
    normalizeAthleteName(spec.fullName),
    spec,
  ])
);

export function applyKnownJuniorSdProfiles(
  athletes: Athlete[],
  referenceDate: Date = new Date()
): Athlete[] {
  return athletes.map((athlete) => {
    const key = normalizeAthleteName(athlete.fullName);
    const spec =
      JUNIOR_SD_BIRTH_DATE_BY_NAME.get(key) ??
      JUNIOR_SD_BIRTH_DATE_RECORDS.find((entry) =>
        areAthleteNamesEquivalent(athlete.fullName, entry.fullName)
      );
    if (!spec) {
      return athlete;
    }

    const hasDifferentCustomBirthDate =
      Boolean(athlete.birthDate) && athlete.birthDate !== spec.birthDate;
    if (hasDifferentCustomBirthDate) {
      return athlete;
    }

    const alreadyComplete =
      athlete.birthDate === spec.birthDate &&
      athlete.birthYear === spec.birthYear &&
      athlete.category === 'Junior' &&
      Boolean(athlete.subCategory);
    if (alreadyComplete) {
      return athlete;
    }

    const resolvedKu = resolveJuniorKuFromAge(
      spec.birthDate,
      spec.birthYear,
      referenceDate
    );
    return {
      ...athlete,
      birthDate: spec.birthDate,
      birthYear: spec.birthYear,
      category: 'Junior',
      ...(resolvedKu ? { subCategory: resolvedKu } : {}),
    };
  });
}



