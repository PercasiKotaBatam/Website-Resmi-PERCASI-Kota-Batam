import test from 'node:test';
import assert from 'node:assert/strict';
import * as XLSX from 'xlsx';
import {
  applyKnownJuniorSdProfiles,
  applyParticipantRenamesToPortalData,
  ARBITER_TITLE_OPTIONS,
  areAthleteNamesEquivalent,
  areNamesSimilarForSameTournamentSeed,
  buildAthleteDetailProfile,
  buildAthleteHash,
  buildAthleteShareUrl,
  buildInitialRankings,
  CATEGORY_GROUP_OPTIONS,
  calculateAthleteAge,
  CITY_OPTIONS,
  COACH_TITLE_OPTIONS,
  createAthleteSlug,
  evaluatePairingOutcome,
  filterAthleteMatchRecords,
  filterAthletes,
  filterPairingsByRound,
  filterTournaments,
  foldAthleteNamePhonetic,
  formatAthleteBirthDisplay,
  formatAthleteCategoryLabel,
  formatAthleteLocation,
  formatPlayerNameWithMasterTitle,
  formatRatingDelta,
  generateSampleCsvTemplate,
  generateSampleExcelBytes,
  generateSampleInitialRankingsExcelBytes,
  generateSamplePairingsExcelBytes,
  generateThreeSheetTournamentExcelBytes,
  GENDER_OPTIONS,
  getAthleteCategoryParts,
  getAthleteCity,
  getAthleteMatchFilterOptions,
  getInitials,
  getPairingResultMeta,
  getPlayerDisplayParts,
  getTopAthletes,
  isAthletePengurus,
  isByeParticipantName,
  isFirestoreQuotaError,
  JUNIOR_SD_BIRTH_DATE_RECORDS,
  JUNIOR_SUBCATEGORY_OPTIONS,
  MAX_EXCEL_FILE_BYTES,
  MEMBER_DIRECTORY_TABS,
  MEMBERSHIP_TYPE_OPTIONS,
  mergePairingAndResultSheets,
  mergeRoundPairings,
  normalizeAthleteName,
  normalizePairingResult,
  parseInitialRankingsCsv,
  parseInitialRankingsExcelBuffer,
  parsePairingsCsv,
  parsePairingsExcelBuffer,
  parseRouteFromLocation,
  parseStandingsCsv,
  parseStandingsExcelBuffer,
  parseStandingsJson,
  parseThreeSheetTournamentExcelBuffer,
  sanitizeSafeUrl,
  stripDangerousObjectKeys,
  parseTournamentDateTimestamp,
  pickAuthoritativePortalData,
  resolveAthleteCommitteeRole,
  resolveAthleteIdentifierFromSlug,
  resolveJuniorKuFromAge,
  resolvePlayerMasterTitle,
  resolvePublicAssetUrl,
  sortInitialRankings,
  sortRatings,
  sortTournamentsByDateDesc,
  syncAthletesFromTournaments,
  validatePortalBackup,
  VETERAN_SUBCATEGORY_OPTIONS,
} from './portalLogic';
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
  HERO_IMAGE_URL,
  SEED_ATHLETES,
  SEED_NEWS,
  SEED_PORTAL_DATA,
  SEED_TOURNAMENTS,
} from '../data/seedData';
import {
  loadPortalData,
  migratePortalData,
  readLocalPortalSnapshot,
  savePortalData,
} from './storage';
import {
  buildInitialRankExportSection,
  buildStandingsExportSection,
  buildTournamentExportFilename,
  generateTournamentDocHtml,
  generateTournamentExcelBytes,
  generateTournamentPdfBytes,
} from './tournamentExport';
import type { Athlete, PortalData, Tournament } from '../types/chess';

const SAMPLE_ATHLETES: Athlete[] = [
  {
    id: 'a1',
    fullName: 'Godfrid Harry Mollyson Siregar',
    title: 'NM',
    category: 'Senior Putra',
    gender: 'Putra',
    birthYear: 1990,
    club: 'Semanggi Chess Club',
    district: 'Sagulung',
    ratings: { standard: 2131, rapid: 2243, blitz: 2125 },
    bio: 'National Master Batam.',
    federationStatus: 'Atlet',
    tournamentHistory: [],
  },
  {
    id: 'a2',
    fullName: 'Suhandri',
    title: 'MP',
    category: 'Senior Putra',
    gender: 'Putra',
    birthYear: 1992,
    club: '-',
    district: 'Nongsa',
    ratings: { standard: 1992, rapid: 1992, blitz: 1992 },
    bio: 'PERCASI Master Batam.',
    federationStatus: 'Atlet',
    tournamentHistory: [],
  },
  {
    id: 'a3',
    fullName: "Lu'Lu'Ul Ilmi",
    title: 'Non-Gelar',
    category: 'Senior Putri',
    gender: 'Putri',
    birthYear: 2004,
    club: 'Sagulung Chess Community',
    district: 'Sagulung',
    ratings: { standard: 1618, rapid: 1618, blitz: 1618 },
    bio: 'Atlet putri Batam.',
    federationStatus: 'Atlet',
    tournamentHistory: [],
  },
];

test('filterAthletes filters by title, category, district, and search query', () => {
  assert.equal(filterAthletes(SAMPLE_ATHLETES, { title: 'NM' }).length, 1);
  assert.equal(filterAthletes(SAMPLE_ATHLETES, { category: 'Senior Putri' }).length, 1);
  assert.equal(filterAthletes(SAMPLE_ATHLETES, { district: 'Nongsa' }).length, 1);
  assert.equal(filterAthletes(SAMPLE_ATHLETES, { query: 'nongsa' })[0]?.id, 'a2');
  assert.equal(filterAthletes(SAMPLE_ATHLETES, { query: 'godfrid' })[0]?.id, 'a1');
});

test('sortRatings orders athletes accurately by rating and name', () => {
  const byRapidDesc = sortRatings(SAMPLE_ATHLETES, 'rapid', 'rating', 'desc');
  assert.deepEqual(
    byRapidDesc.map((a) => a.id),
    ['a1', 'a2', 'a3']
  );

  const byNameAsc = sortRatings(SAMPLE_ATHLETES, 'standard', 'name', 'asc');
  assert.deepEqual(
    byNameAsc.map((a) => a.id),
    ['a1', 'a3', 'a2']
  );
});

test('parseStandingsCsv parses sample template and semicolon Swiss-Manager CSV', () => {
  const templateCsv = generateSampleCsvTemplate();
  const parsed = parseStandingsCsv(templateCsv);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.standings.length, 6);
  assert.equal(parsed.standings[0].name, 'Godfrid Harry Mollyson Siregar');
  assert.equal(parsed.standings[0].sNo, 1);
  assert.equal(parsed.standings[0].rating, 2243);
  assert.equal(parsed.standings[0].fed, 'INA');
  assert.equal(parsed.standings[0].points, 6.5);
  assert.equal(parsed.standings[0].res, 0);
  assert.equal(parsed.standings[0].buchholz, 31.5);
  assert.equal(parsed.standings[0].sb, '31,5');
  assert.equal(parsed.standings[0].ps, '27');
  assert.equal(parsed.standings[4].ratingChange, 6);

  const semiCsv = [
    'Rk;Title;Name;Club;Pts;TB1;Chg',
    '1;NM;Nurdin Simanjuntak;Lubuk Baja;6,0;28,5;+10',
    '2;NM;Sahat Sitanggang;Batu Aji;5,5;27,0;-4',
  ].join('\n');
  const parsedSemi = parseStandingsCsv(semiCsv);
  assert.equal(parsedSemi.errors.length, 0);
  assert.equal(parsedSemi.standings.length, 2);
  assert.equal(parsedSemi.standings[0].points, 6);
  assert.equal(parsedSemi.standings[1].ratingChange, -4);
});

test('parseStandingsCsv rejects empty input and missing player names', () => {
  const emptyResult = parseStandingsCsv('   ');
  assert.equal(emptyResult.standings.length, 0);
  assert.ok(emptyResult.errors.length > 0);

  const missingName = parseStandingsCsv('Peringkat,Gelar,Nama,Klub,Poin\n1,NM,,Sagulung,5.0');
  assert.equal(missingName.standings.length, 0);
  assert.ok(missingName.errors[0].includes('Nama pemain wajib diisi'));
});

test('parseStandingsJson parses array or wrapped standings object', () => {
  const jsonInput = JSON.stringify({
    standings: [
      { rank: 2, title: 'MP', name: 'Suhandri', club: 'Nongsa', points: 4.5, buchholz: 24 },
      { rank: 1, title: 'NM', name: 'Godfrid Harry Mollyson Siregar', club: 'Semanggi Chess Club', points: 6, buchholz: 30 },
    ],
  });
  const result = parseStandingsJson(jsonInput);
  assert.equal(result.errors.length, 0);
  assert.equal(result.standings[0].rank, 1);
  assert.equal(result.standings[0].name, 'Godfrid Harry Mollyson Siregar');
});

test('validatePortalBackup validates structure and rejects invalid JSON', () => {
  const invalid = validatePortalBackup('{"athletes": []}');
  assert.equal(invalid.valid, false);

  const valid = validatePortalBackup(
    JSON.stringify({
      version: '2.0',
      updatedAt: '2026-11-01T00:00:00Z',
      athletes: SAMPLE_ATHLETES,
      tournaments: [],
      news: [],
    })
  );
  assert.equal(valid.valid, true);
  assert.equal(valid.data?.athletes.length, 3);
});

test('formatting helpers return expected strings', () => {
  assert.equal(formatRatingDelta(12), '+12');
  assert.equal(formatRatingDelta(-5), '-5');
  assert.equal(formatRatingDelta(0), '0');
  assert.equal(getInitials('Godfrid Harry Mollyson Siregar'), 'GS');
});

test('Firdaus Cup 2026 seed contains complete 46-board Round 1 through 7 pairings', () => {
  assert.equal(FIRDAUS_CUP_ROUND_1_PAIRINGS.length, 46);
  assert.equal(FIRDAUS_CUP_ROUND_2_PAIRINGS.length, 46);
  assert.equal(FIRDAUS_CUP_ROUND_3_PAIRINGS.length, 46);
  assert.equal(FIRDAUS_CUP_ROUND_4_PAIRINGS.length, 46);
  assert.equal(FIRDAUS_CUP_ROUND_5_PAIRINGS.length, 46);
  assert.equal(FIRDAUS_CUP_ROUND_6_PAIRINGS.length, 46);
  assert.equal(FIRDAUS_CUP_ROUND_7_PAIRINGS.length, 46);

  const firdaus = SEED_TOURNAMENTS.find((t) => t.id === 'trn-kejurkot-2026');
  assert.ok(firdaus);
  assert.equal(firdaus.name, 'Firdaus Cup 2026');
  assert.equal(firdaus.pairings.length, 322);

  assert.equal(FIRDAUS_CUP_ROUND_3_PAIRINGS[0]?.whiteName, 'Suhandri, PM');
  assert.equal(FIRDAUS_CUP_ROUND_3_PAIRINGS[0]?.blackName, 'Denis Liu');
  assert.equal(FIRDAUS_CUP_ROUND_3_PAIRINGS[9]?.result, '½ - ½');
  assert.equal(FIRDAUS_CUP_ROUND_3_PAIRINGS[35]?.blackPoints, '½');
  assert.equal(FIRDAUS_CUP_ROUND_3_PAIRINGS[45]?.result, '0F - 0F');
  assert.equal(FIRDAUS_CUP_ROUND_3_PAIRINGS[45]?.blackSeed, 91);

  assert.equal(FIRDAUS_CUP_ROUND_4_PAIRINGS[0]?.whiteName, 'Rico Yuliansyah');
  assert.equal(FIRDAUS_CUP_ROUND_4_PAIRINGS[0]?.blackName, 'Suhandri, PM');
  assert.equal(FIRDAUS_CUP_ROUND_4_PAIRINGS[0]?.result, '½ - ½');
  assert.equal(FIRDAUS_CUP_ROUND_4_PAIRINGS[21]?.whitePoints, '1½');
  assert.equal(FIRDAUS_CUP_ROUND_4_PAIRINGS[39]?.whitePoints, '½');
  assert.equal(FIRDAUS_CUP_ROUND_4_PAIRINGS[45]?.result, '0F - 1F');
  assert.equal(FIRDAUS_CUP_ROUND_4_PAIRINGS[45]?.blackSeed, 31);

  assert.equal(FIRDAUS_CUP_ROUND_5_PAIRINGS[0]?.whiteName, 'Jon Toni');
  assert.equal(FIRDAUS_CUP_ROUND_5_PAIRINGS[0]?.blackName, 'Jonathan Charmian Vivaldy');
  assert.equal(FIRDAUS_CUP_ROUND_5_PAIRINGS[0]?.result, '0 - 1');
  assert.equal(FIRDAUS_CUP_ROUND_5_PAIRINGS[2]?.result, '½ - ½');
  assert.equal(FIRDAUS_CUP_ROUND_5_PAIRINGS[12]?.blackName, 'Godfrid Harry Mollyson Siregar, NM');
  assert.equal(FIRDAUS_CUP_ROUND_5_PAIRINGS[41]?.whitePoints, '½');
  assert.equal(FIRDAUS_CUP_ROUND_5_PAIRINGS[45]?.result, '0F - 0F');
  assert.equal(FIRDAUS_CUP_ROUND_5_PAIRINGS[45]?.blackSeed, 37);

  assert.equal(FIRDAUS_CUP_ROUND_6_PAIRINGS[0]?.whiteName, 'Jonathan Charmian Vivaldy');
  assert.equal(FIRDAUS_CUP_ROUND_6_PAIRINGS[0]?.blackName, 'Suhandri, PM');
  assert.equal(FIRDAUS_CUP_ROUND_6_PAIRINGS[0]?.result, '0 - 1');
  assert.equal(FIRDAUS_CUP_ROUND_6_PAIRINGS[22]?.blackName, 'Isma Yudi');
  assert.equal(FIRDAUS_CUP_ROUND_6_PAIRINGS[37]?.result, '½ - ½');
  assert.equal(FIRDAUS_CUP_ROUND_6_PAIRINGS[45]?.result, '0F - 0F');
  assert.equal(FIRDAUS_CUP_ROUND_6_PAIRINGS[45]?.blackSeed, 91);

  assert.equal(FIRDAUS_CUP_ROUND_7_PAIRINGS[0]?.whiteName, 'Suhandri, PM');
  assert.equal(FIRDAUS_CUP_ROUND_7_PAIRINGS[0]?.whitePoints, '5½');
  assert.equal(FIRDAUS_CUP_ROUND_7_PAIRINGS[0]?.blackName, 'Sahat Sitanggang, NM');
  assert.equal(FIRDAUS_CUP_ROUND_7_PAIRINGS[0]?.result, '1 - 0');
  assert.equal(FIRDAUS_CUP_ROUND_7_PAIRINGS[2]?.result, '½ - ½');
  assert.equal(FIRDAUS_CUP_ROUND_7_PAIRINGS[37]?.result, '½ - ½');
  assert.equal(FIRDAUS_CUP_ROUND_7_PAIRINGS[45]?.result, '0F - 0F');
  assert.equal(FIRDAUS_CUP_ROUND_7_PAIRINGS[45]?.blackSeed, 91);

  assert.equal(FIRDAUS_CUP_STANDINGS.length, 92);
  assert.equal(firdaus.standings.length, 92);
  assert.equal(new Set(FIRDAUS_CUP_STANDINGS.map((s) => s.sNo)).size, 92);
  assert.equal(FIRDAUS_CUP_STANDINGS[0]?.name, 'Suhandri, PM');
  assert.equal(FIRDAUS_CUP_STANDINGS[0]?.pointsDisplay, '6½');
  assert.equal(FIRDAUS_CUP_STANDINGS[0]?.sb, '29,5');
  assert.equal(FIRDAUS_CUP_STANDINGS[22]?.name, 'Godfrid Harry Mollyson Siregar, NM');
  assert.equal(FIRDAUS_CUP_STANDINGS[22]?.rating, 2243);
  assert.equal(FIRDAUS_CUP_STANDINGS[43]?.sNo, 23);
  assert.equal(FIRDAUS_CUP_STANDINGS[43]?.name, 'Aprizal');
  assert.equal(FIRDAUS_CUP_STANDINGS[44]?.rank, 44);
  assert.equal(FIRDAUS_CUP_STANDINGS[44]?.name, 'Rafel Risker');
  assert.equal(FIRDAUS_CUP_STANDINGS[84]?.category, 'Putri');
  assert.equal(FIRDAUS_CUP_STANDINGS[84]?.name, 'Agus Winarsih');
  assert.equal(FIRDAUS_CUP_STANDINGS[91]?.rank, 90);
  assert.equal(FIRDAUS_CUP_STANDINGS[91]?.sNo, 72);
  assert.equal(FIRDAUS_CUP_STANDINGS[91]?.name, 'Rahadani');
});

test('normalizeAthleteName and evaluatePairingOutcome handle titles, aliases, and forfeits', () => {
  assert.equal(normalizeAthleteName('Suhandri, PM'), 'suhandri');
  assert.equal(normalizeAthleteName('Godfrid Harry Mollyson Siregar, NM'), 'godfrid harry mollyson siregar');
  assert.equal(normalizeAthleteName('Ismail Yudi'), 'isma yudi');
  assert.equal(normalizeAthleteName('Isma Yudi'), 'isma yudi');

  assert.deepEqual(evaluatePairingOutcome('1 - 0', 'Putih'), { outcome: 'Menang', isForfeit: false });
  assert.deepEqual(evaluatePairingOutcome('1 - 0', 'Hitam'), { outcome: 'Kalah', isForfeit: false });
  assert.deepEqual(evaluatePairingOutcome('½ - ½', 'Putih'), { outcome: 'Remis', isForfeit: false });
  assert.deepEqual(evaluatePairingOutcome('0F - 1F', 'Hitam'), { outcome: 'Menang', isForfeit: true });
  assert.deepEqual(evaluatePairingOutcome('0F - 0F', 'Putih'), { outcome: 'Kalah', isForfeit: true });
  assert.deepEqual(evaluatePairingOutcome('*', 'Putih'), { outcome: 'Berlangsung', isForfeit: false });
});

test('buildAthleteDetailProfile computes White, Black, and Total W/D/L stats accurately', () => {
  const suhandri = buildAthleteDetailProfile('ath-04', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.equal(suhandri.fullName, 'Suhandri');
  assert.equal(suhandri.whiteStats.games, 4);
  assert.equal(suhandri.whiteStats.wins, 4);
  assert.equal(suhandri.whiteStats.draws, 0);
  assert.equal(suhandri.whiteStats.losses, 0);
  assert.equal(suhandri.blackStats.games, 3);
  assert.equal(suhandri.blackStats.wins, 2);
  assert.equal(suhandri.blackStats.draws, 1);
  assert.equal(suhandri.blackStats.losses, 0);
  assert.equal(suhandri.totalStats.games, 7);
  assert.equal(suhandri.totalStats.wins, 6);
  assert.equal(suhandri.totalStats.draws, 1);
  assert.equal(suhandri.totalStats.losses, 0);
  assert.equal(suhandri.totalStats.points, 6.5);
  assert.equal(suhandri.ongoingGames, 0);
  assert.equal(suhandri.matches.length, 7);
  assert.equal(suhandri.matches.every((m) => m.outcome !== 'Berlangsung'), true);
  assert.equal(suhandri.matches.some((m) => m.tournamentId === 'trn-rapid-walikota-2026'), false);
  assert.equal(suhandri.matches.every((m) => m.timeControlCategory === 'Catur Cepat'), true);
  assert.equal(suhandri.registeredAthlete?.tournamentHistory.length, 0);
  assert.equal(suhandri.walkoverStats.total, 0);
  assert.equal(suhandri.scheduledGames, 7);

  const godfrid = buildAthleteDetailProfile('Godfrid Harry Mollyson Siregar, NM', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.equal(godfrid.registeredAthlete?.id, 'ath-01');
  assert.equal(godfrid.totalStats.games, 7);
  assert.equal(godfrid.whiteStats.games, 4);
  assert.equal(godfrid.whiteStats.wins, 2);
  assert.equal(godfrid.whiteStats.draws, 1);
  assert.equal(godfrid.whiteStats.losses, 1);
  assert.equal(godfrid.blackStats.games, 3);
  assert.equal(godfrid.blackStats.wins, 2);
  assert.equal(godfrid.blackStats.draws, 0);
  assert.equal(godfrid.blackStats.losses, 1);
  assert.equal(godfrid.totalStats.points, 4.5);
  assert.equal(godfrid.matches.every((m) => m.timeControlCategory === 'Catur Cepat'), true);

  const jonathan = buildAthleteDetailProfile('Jonathan Charmian Vivaldy', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.ok(jonathan.registeredAthlete);
  assert.equal(jonathan.registeredAthlete.federationStatus, 'Atlet');
  assert.equal(jonathan.tournamentRating, 1896);
  assert.equal(jonathan.totalStats.games, 7);
  assert.equal(jonathan.totalStats.points, 6);
  assert.equal(jonathan.totalStats.wins + jonathan.totalStats.draws + jonathan.totalStats.losses, 7);
  assert.equal(jonathan.matches.every((m) => m.timeControlCategory === 'Catur Cepat'), true);
  assert.equal(jonathan.standingsRecords[0]?.timeControlCategory, 'Catur Cepat');

  const isma = buildAthleteDetailProfile('Ismail Yudi', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.equal(isma.fullName, 'Isma Yudi');
  assert.equal(isma.totalStats.games, 7);
  assert.equal(isma.totalStats.points, 3);
});

test('migratePortalData purges stale duplicated pairings from cached Firdaus Cup 2026 data', () => {
  const polluted = {
    ...SEED_PORTAL_DATA,
    tournaments: SEED_PORTAL_DATA.tournaments.map((t) =>
      t.id === 'trn-kejurkot-2026'
        ? {
            ...t,
            timeControlCategory: 'Standard' as const,
            pairings: [
              ...t.pairings,
              { round: 1, board: 99, whiteName: 'Suhandri', blackName: 'Dummy 1', result: '1 - 0' },
              { round: 2, board: 99, whiteName: 'Dummy 2', blackName: 'Suhandri', result: '0 - 1' },
              { round: 6, board: 99, whiteName: 'Suhandri', blackName: 'Dummy 3', result: '1 - 0' },
            ],
          }
        : t
    ),
  };

  const cleaned = migratePortalData({
    ...polluted,
    tournaments: [
      ...polluted.tournaments,
      {
        ...polluted.tournaments[0]!,
        id: 'trn-rapid-walikota-2026',
        name: 'Batam Rapid Open — Piala Wali Kota 2026',
      },
    ],
    news: [
      {
        id: 'news-01',
        title: 'Old News',
        category: 'Turnamen',
        publishedAt: '18 Nov 2026',
        author: 'Humas',
        excerpt: '...',
        content: ['...'],
        imageUrl: '',
      },
    ],
  });
  const suhandri = buildAthleteDetailProfile('ath-04', cleaned.athletes, cleaned.tournaments);
  assert.equal(cleaned.tournaments.length, 2);
  assert.equal(cleaned.tournaments[0]?.id, 'trn-kejurkot-2026');
  assert.equal(cleaned.tournaments[1]?.id, 'trn-darwin-cup-2026');
  assert.equal(cleaned.tournaments[0]?.pairings.length, 322);
  assert.equal(cleaned.tournaments[0]?.timeControlCategory, 'Catur Cepat');
  assert.equal(cleaned.news.length, 0);
  assert.equal(suhandri.totalStats.games, 7);
  assert.equal(suhandri.whiteStats.games, 4);
  assert.equal(suhandri.whiteStats.wins, 4);
  assert.equal(suhandri.blackStats.games, 3);
  assert.equal(suhandri.blackStats.wins, 2);
  assert.equal(suhandri.blackStats.draws, 1);
  assert.equal(suhandri.blackStats.losses, 0);
});

test('Firdaus Cup 2026 and Darwin Cup 2026 exist in seed with 148-player initial rankings and zero news', () => {
  assert.equal(SEED_TOURNAMENTS.length, 2);
  assert.equal(SEED_TOURNAMENTS[0]?.id, 'trn-kejurkot-2026');
  assert.equal(SEED_TOURNAMENTS[0]?.name, 'Firdaus Cup 2026');
  assert.equal(SEED_TOURNAMENTS[1]?.id, 'trn-darwin-cup-2026');
  assert.equal(SEED_TOURNAMENTS[1]?.name, 'Darwin Cup 2026');
  assert.equal(SEED_NEWS.length, 0);

  assert.equal(FIRDAUS_CUP_INITIAL_RANKINGS.length, 148);
  assert.equal(DARWIN_CUP_INITIAL_RANKINGS.length, 148);
  const customInitial = buildInitialRankings(
    FIRDAUS_CUP_STANDINGS,
    SEED_TOURNAMENTS[0]?.initialRankings
  );
  assert.equal(customInitial.length, 148);
  assert.equal(customInitial[0]?.sNo, 1);
  assert.equal(customInitial[0]?.name, 'Godfrid Harry Mollyson Siregar');
  assert.equal(customInitial[0]?.title, 'NM');
  assert.equal(customInitial[0]?.gender, 'Putra');
  assert.equal(customInitial[0]?.nationalRating, 2243);
  assert.equal(customInitial[0]?.clubCity, 'Sagulung');
  assert.equal(customInitial[1]?.name, 'Sahat Sitanggang');
  assert.equal(customInitial[1]?.title, 'NM');
  assert.equal(customInitial[3]?.name, 'Suhandri');
  assert.equal(customInitial[3]?.title, 'MP');
  assert.equal(customInitial[4]?.name, 'Nurdin Simanjuntak');
  assert.equal(customInitial[4]?.title, 'NM');
  assert.equal(customInitial[5]?.name, 'Jonathan Charmian Vivaldy');
  assert.equal(customInitial[5]?.nationalRating, 1896);
  assert.equal(customInitial[5]?.internationalRating, 1875);
  assert.equal(customInitial[26]?.name, 'Angel Priscilla Simanjuntak');
  assert.equal(customInitial[26]?.gender, 'Putri');
  assert.equal(customInitial[147]?.sNo, 148);
  assert.equal(customInitial[147]?.name, 'Zulkifli Ritonga');
  assert.equal(customInitial[147]?.clubCity, 'Batam Kota');

  const darwinInitial = buildInitialRankings([], SEED_TOURNAMENTS[1]?.initialRankings);
  assert.equal(darwinInitial.length, 148);
  assert.equal(darwinInitial[0]?.name, 'Godfrid Harry Mollyson Siregar');
  assert.equal(darwinInitial[0]?.title, 'NM');
  assert.equal(darwinInitial[0]?.rating, 2243);
  assert.equal(darwinInitial[1]?.name, 'Sahat Sitanggang');
  assert.equal(darwinInitial[1]?.title, 'NM');
  assert.equal(darwinInitial[2]?.name, 'Yanurisman Candra');
  assert.equal(darwinInitial[2]?.rating, 2026);
  assert.equal(darwinInitial[2]?.clubCity, 'Kepri - Tanjung Pinang');
  assert.equal(darwinInitial[3]?.name, 'Suhandri');
  assert.equal(darwinInitial[3]?.title, 'MP');
  assert.equal(darwinInitial[4]?.name, 'Nurdin Simanjuntak');
  assert.equal(darwinInitial[4]?.title, 'NM');
  assert.equal(darwinInitial[5]?.name, 'Jonathan Charmian Vivaldy');
  assert.equal(darwinInitial[5]?.rating, 1896);
  assert.equal(darwinInitial[5]?.internationalRating, undefined);
  assert.equal(darwinInitial[8]?.rating, 1760);
  assert.equal(
    darwinInitial.some((row) => normalizeAthleteName(row.name) === 'tagor tambunan'),
    false
  );
  const wahyuEntry = darwinInitial.find(
    (row) => normalizeAthleteName(row.name) === 'wahyu rizky pratama'
  );
  assert.ok(wahyuEntry);
  assert.equal(wahyuEntry.clubCity, 'Bengkong');
  assert.equal(wahyuEntry.sNo, 141);

  const darwinRatingsOnly = darwinInitial.slice(0, 9).map((r) => Number(r.rating));
  assert.deepEqual(darwinRatingsOnly, [2243, 2033, 2026, 1992, 1960, 1896, 1892, 1880, 1760]);

  const unratedNames = darwinInitial.slice(9).map((r) => r.name);
  for (let i = 1; i < unratedNames.length; i += 1) {
    assert.ok(
      unratedNames[i - 1]!.localeCompare(unratedNames[i]!, 'id', { sensitivity: 'base' }) <= 0,
      `Expected alphabetical order for unrated players: ${unratedNames[i - 1]} before ${unratedNames[i]}`
    );
  }

  const wahyuSeedProfile = SEED_ATHLETES.find(
    (ath) => normalizeAthleteName(ath.fullName) === 'wahyu rizky pratama'
  );
  assert.ok(wahyuSeedProfile);
  assert.equal(wahyuSeedProfile.district, 'Bengkong');

  const customSorted = sortInitialRankings([
    { sNo: 9, name: 'Zebra', rating: '-', clubCity: 'Nongsa' },
    { sNo: 3, name: 'Beta', rating: 1900, clubCity: 'Sekupang' },
    { sNo: 7, name: 'Alpha', rating: '-', clubCity: 'Bengkong' },
    { sNo: 1, name: 'Gamma', rating: 2050, clubCity: 'Sagulung' },
  ]);
  assert.deepEqual(
    customSorted.map((row) => ({ sNo: row.sNo, name: row.name })),
    [
      { sNo: 1, name: 'Gamma' },
      { sNo: 2, name: 'Beta' },
      { sNo: 3, name: 'Alpha' },
      { sNo: 4, name: 'Zebra' },
    ]
  );

  const fallbackInitial = buildInitialRankings(FIRDAUS_CUP_STANDINGS);
  assert.equal(fallbackInitial.length, 92);
  assert.equal(fallbackInitial[0]?.sNo, 1);

  const pairings = SEED_TOURNAMENTS[0]?.pairings ?? [];
  assert.deepEqual(filterPairingsByRound(pairings, 3), [3]);
  assert.deepEqual(filterPairingsByRound(pairings, 'all'), [1, 2, 3, 4, 5, 6, 7]);
});

test('parseStandingsExcelBuffer parses .xlsx and .xls workbooks including Swiss-Manager headers and half points', () => {
  const sampleXlsx = generateSampleExcelBytes();
  const parsedSample = parseStandingsExcelBuffer(sampleXlsx);
  assert.equal(parsedSample.errors.length, 0);
  assert.equal(parsedSample.standings.length, 6);
  assert.equal(parsedSample.standings[0]?.name, 'Godfrid Harry Mollyson Siregar');
  assert.equal(parsedSample.standings[0]?.points, 6.5);

  const swissSheet = XLSX.utils.aoa_to_sheet([
    ['Kejuaraan Catur Batam 2026'],
    ['Final Ranking'],
    ['Rank', 'S. No.', 'Name', 'Rating', 'FED', 'Category', 'Pts.', 'DE', 'BH', 'SB', 'PS'],
    [1, 4, 'Suhandri, PM', 1992, 'INA', 'Senior', '6½', 0, 32, '29,5', 26],
    [2, 7, 'Jonathan Charmian Vivaldy', 1896, 'INA', 'Senior', '6,0', 0, 32, '25,5', 26],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, swissSheet, 'Standings');

  const xlsBytes = XLSX.write(wb, { bookType: 'biff8', type: 'array' }) as ArrayBuffer;
  const parsedXls = parseStandingsExcelBuffer(xlsBytes);
  assert.equal(parsedXls.errors.length, 0);
  assert.equal(parsedXls.standings.length, 2);
  assert.equal(parsedXls.standings[0]?.sNo, 4);
  assert.equal(parsedXls.standings[0]?.points, 6.5);
  assert.equal(parsedXls.standings[0]?.pointsDisplay, '6½');
  assert.equal(parsedXls.standings[0]?.rating, 1992);
  assert.equal(parsedXls.standings[1]?.points, 6);

  const emptyParse = parseStandingsExcelBuffer(new Uint8Array(0));
  assert.equal(emptyParse.standings.length, 0);
  assert.ok(emptyParse.errors.length > 0);
});

test('migratePortalData preserves admin edits on Firdaus Cup 2026', () => {
  const edited = {
    ...SEED_PORTAL_DATA,
    tournaments: SEED_PORTAL_DATA.tournaments.map((t) =>
      t.id === 'trn-kejurkot-2026'
        ? {
            ...t,
            name: 'Firdaus Cup 2026 (Revisi)',
            venue: 'Aula Baru Batam Center',
            chiefArbiter: 'WN Wasit Baru, FA',
          }
        : t
    ),
  };

  const migrated = migratePortalData(edited);
  assert.equal(migrated.tournaments[0]?.name, 'Firdaus Cup 2026 (Revisi)');
  assert.equal(migrated.tournaments[0]?.venue, 'Aula Baru Batam Center');
  assert.equal(migrated.tournaments[0]?.chiefArbiter, 'WN Wasit Baru, FA');
});

test('All Firdaus Cup & Darwin Cup participants are registered as Atlet without ID PERCASI or FIDE ID', () => {
  assert.ok(SEED_ATHLETES.length >= 148);
  const seedNames = new Set(SEED_ATHLETES.map((a) => normalizeAthleteName(a.fullName)));
  FIRDAUS_CUP_STANDINGS.forEach((entry) => {
    assert.ok(
      seedNames.has(normalizeAthleteName(entry.name)),
      `Missing Firdaus Cup participant in SEED_ATHLETES: ${entry.name}`
    );
  });
  DARWIN_CUP_INITIAL_RANKINGS.forEach((entry) => {
    assert.ok(
      seedNames.has(normalizeAthleteName(entry.name)),
      `Missing Darwin Cup participant in SEED_ATHLETES: ${entry.name}`
    );
  });

  SEED_ATHLETES.forEach((athlete) => {
    const expectedStatus = athlete.id.startsWith('ath-pengurus-') ? 'Pengurus' : 'Atlet';
    assert.equal(athlete.federationStatus, expectedStatus);
    assert.equal('percasiId' in athlete, false);
    assert.equal('fideId' in athlete, false);
  });

  const legacyCached = {
    ...SEED_PORTAL_DATA,
    athletes: [
      {
        ...SEED_ATHLETES[0]!,
        percasiId: 'IDN-BTM-17001',
        fideId: '7106420',
        federationStatus: 'Aktif' as const,
      } as Athlete,
    ],
  };

  const migrated = migratePortalData(legacyCached);
  assert.equal(migrated.athletes.length, SEED_ATHLETES.length);
  migrated.athletes.forEach((athlete) => {
    const expectedStatus = athlete.id.startsWith('ath-pengurus-') ? 'Pengurus' : 'Atlet';
    assert.equal(athlete.federationStatus, expectedStatus);
    assert.equal('percasiId' in athlete, false);
    assert.equal('fideId' in athlete, false);
  });
});

test('migratePortalData upgrades cached Firdaus Cup and Darwin Cup initialRankings while preserving valid edits', () => {
  const cachedWithManualDarwinAndRound8 = {
    ...SEED_PORTAL_DATA,
    tournaments: [
      {
        ...SEED_PORTAL_DATA.tournaments[0]!,
        initialRankings: undefined,
        pairings: [
          ...SEED_PORTAL_DATA.tournaments[0]!.pairings,
          { round: 8, board: 1, whiteName: 'Suhandri, PM', blackName: 'Nurdin Simanjuntak, NM', result: '1 - 0' },
        ],
      },
      {
        ...SEED_PORTAL_DATA.tournaments[1]!,
        id: 'trn-custom-darwin',
        name: 'Darwin Cup 2026',
        venue: 'Hotel Harmoni Batam',
        initialRankings: [{ sNo: 1, name: 'Godfrid Harry Mollyson Siregar' }],
        participantsCount: 10,
      },
    ],
  };

  const migrated = migratePortalData(cachedWithManualDarwinAndRound8);
  assert.equal(migrated.tournaments[0]?.initialRankings?.length, 148);
  assert.equal(migrated.tournaments[0]?.pairings.length, 323);
  assert.equal(migrated.tournaments[0]?.pairings.some((p) => p.round === 8), true);
  assert.equal(migrated.tournaments[1]?.name, 'Darwin Cup 2026');
  assert.equal(migrated.tournaments[1]?.venue, 'Hotel Harmoni Batam');
  assert.equal(migrated.tournaments[1]?.participantsCount, 148);
  assert.equal(migrated.tournaments[1]?.initialRankings?.length, 148);

  const legacyTagorCached = {
    ...SEED_PORTAL_DATA,
    tournaments: SEED_PORTAL_DATA.tournaments.map((t) =>
      t.id === 'trn-darwin-cup-2026'
        ? {
            ...t,
            initialRankings: DARWIN_CUP_INITIAL_RANKINGS.map((row) =>
              normalizeAthleteName(row.name) === 'wahyu rizky pratama'
                ? { ...row, name: 'Tagor Tambunan', clubCity: 'Sekupang' }
                : row
            ),
          }
        : t
    ),
  };
  const upgradedFromTagor = migratePortalData(legacyTagorCached);
  assert.equal(
    upgradedFromTagor.tournaments[1]?.initialRankings?.some(
      (r) => normalizeAthleteName(r.name) === 'tagor tambunan'
    ),
    false
  );
  assert.equal(
    upgradedFromTagor.tournaments[1]?.initialRankings?.find(
      (r) => normalizeAthleteName(r.name) === 'wahyu rizky pratama'
    )?.clubCity,
    'Bengkong'
  );

  const adminEditedDarwin = {
    ...SEED_PORTAL_DATA,
    tournaments: SEED_PORTAL_DATA.tournaments.map((t) =>
      t.id === 'trn-darwin-cup-2026'
        ? {
            ...t,
            initialRankings: [
              ...(t.initialRankings ?? []).slice(0, 147),
              {
                ...DARWIN_CUP_INITIAL_RANKINGS[147]!,
                clubCity: 'Nongsa Edit',
              },
            ],
          }
        : t
    ),
  };
  const preservedAdminDarwin = migratePortalData(adminEditedDarwin);
  assert.equal(
    preservedAdminDarwin.tournaments[1]?.initialRankings?.[147]?.clubCity,
    'Nongsa Edit'
  );
});

test('parsePairingsExcelBuffer and mergeRoundPairings parse .xlsx/.xls Swiss-Manager round pairings and merge by round', () => {
  const sampleBytes = generateSamplePairingsExcelBytes(4);
  const parsedSample = parsePairingsExcelBuffer(sampleBytes, 4);
  assert.equal(parsedSample.errors.length, 0);
  assert.equal(parsedSample.pairings.length, 3);
  assert.deepEqual(parsedSample.detectedRounds, [4]);
  assert.equal(parsedSample.pairings[0]?.whiteSeed, 1);
  assert.equal(parsedSample.pairings[0]?.blackSeed, 2);
  assert.equal(parsedSample.pairings[0]?.result, '1 - 0');
  assert.equal(parsedSample.pairings[1]?.result, '½ - ½');
  assert.equal(parsedSample.pairings[2]?.result, '*');

  // Swiss-Manager export with repeated S. No. and Pts headers in .xls format
  const swissPairingSheet = XLSX.utils.aoa_to_sheet([
    ['Pairing Round 5'],
    ['Bo.', 'S. No.', 'Putih', 'Pts', 'Res.', 'Pts', 'Hitam', 'S. No.'],
    [1, 7, 'Jon Toni', '4', '0 - 1', '4', 'Jonathan Charmian Vivaldy', 6],
    [2, 4, 'Suhandri, PM', '3½', '1/2-1/2', '3½', 'Sahat Sitanggang, NM', 2],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, swissPairingSheet, 'Babak 5');
  const xlsBytes = XLSX.write(wb, { bookType: 'biff8', type: 'array' }) as ArrayBuffer;

  const parsedSwiss = parsePairingsExcelBuffer(xlsBytes, 5);
  assert.equal(parsedSwiss.errors.length, 0);
  assert.equal(parsedSwiss.pairings.length, 2);
  assert.equal(parsedSwiss.pairings[0]?.round, 5);
  assert.equal(parsedSwiss.pairings[0]?.whiteSeed, 7);
  assert.equal(parsedSwiss.pairings[0]?.blackSeed, 6);
  assert.equal(parsedSwiss.pairings[0]?.whitePoints, '4');
  assert.equal(parsedSwiss.pairings[1]?.result, '½ - ½');

  // Multi-sheet workbook auto-detection
  const multiWb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    multiWb,
    XLSX.utils.aoa_to_sheet([
      ['Meja', 'Putih', 'Hasil', 'Hitam'],
      [1, 'Pemain A', '1 - 0', 'Pemain B'],
    ]),
    'Babak 1'
  );
  XLSX.utils.book_append_sheet(
    multiWb,
    XLSX.utils.aoa_to_sheet([
      ['Meja', 'Putih', 'Hasil', 'Hitam'],
      [1, 'Pemain B', '0 - 1', 'Pemain A'],
    ]),
    'Babak 2'
  );
  const multiBytes = XLSX.write(multiWb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const parsedMulti = parsePairingsExcelBuffer(multiBytes);
  assert.equal(parsedMulti.errors.length, 0);
  assert.deepEqual(parsedMulti.detectedRounds, [1, 2]);
  assert.equal(parsedMulti.pairings.length, 2);

  // Merge replaces only target round while keeping other rounds intact
  const merged = mergeRoundPairings(parsedMulti.pairings, parsedSwiss.pairings, [5]);
  assert.equal(merged.length, 4);
  assert.deepEqual(
    merged.map((m) => m.round),
    [1, 2, 5, 5]
  );

  // CSV pairing parsing
  const csvResult = parsePairingsCsv('Meja,Putih,Hasil,Hitam\n1,Suhandri,1-0,Sahat Sitanggang', 3);
  assert.equal(csvResult.errors.length, 0);
  assert.equal(csvResult.pairings[0]?.round, 3);
  assert.equal(csvResult.pairings[0]?.result, '1 - 0');
});

test('HERO_IMAGE_URL points to uploaded tournament photo and resolvePublicAssetUrl handles GitHub Pages subpaths', () => {
  assert.equal(HERO_IMAGE_URL, './assets/aistudio/IMG_20260919_105146_a1507b0b.jpg');
  assert.equal(
    resolvePublicAssetUrl(HERO_IMAGE_URL, './'),
    './assets/aistudio/IMG_20260919_105146_a1507b0b.jpg'
  );
  assert.equal(
    resolvePublicAssetUrl(HERO_IMAGE_URL, '/percasi-batam/'),
    '/percasi-batam/assets/aistudio/IMG_20260919_105146_a1507b0b.jpg'
  );
  assert.equal(
    resolvePublicAssetUrl('data/portal-data.json', '/percasi-batam'),
    '/percasi-batam/data/portal-data.json'
  );
});

test('pickAuthoritativePortalData ignores stale passive localStorage cache and honors newer published or admin-edited snapshots', () => {
  const stalePassiveLocal = {
    ...SEED_PORTAL_DATA,
    updatedAt: '2026-12-01T00:00:00.000Z',
    tournaments: [SEED_PORTAL_DATA.tournaments[0]!],
  };
  const resolvedVisitor = pickAuthoritativePortalData({
    seedData: SEED_PORTAL_DATA,
    publishedData: null,
    localData: stalePassiveLocal,
    localEdited: false,
    migrate: migratePortalData,
  });
  assert.equal(resolvedVisitor.tournaments.length, 2);
  assert.equal(resolvedVisitor.tournaments[1]?.id, 'trn-darwin-cup-2026');

  const newerPublished = {
    ...SEED_PORTAL_DATA,
    updatedAt: '2026-11-29T10:00:00.000Z',
    tournaments: [
      ...SEED_PORTAL_DATA.tournaments,
      {
        ...SEED_PORTAL_DATA.tournaments[1]!,
        id: 'trn-published-new',
        name: 'Batam Open 2026',
      },
    ],
  };
  const resolvedWithPublished = pickAuthoritativePortalData({
    seedData: SEED_PORTAL_DATA,
    publishedData: newerPublished,
    localData: stalePassiveLocal,
    localEdited: false,
    migrate: migratePortalData,
  });
  assert.equal(resolvedWithPublished.tournaments.length, 3);
  assert.equal(resolvedWithPublished.tournaments[2]?.name, 'Batam Open 2026');

  const newerLocalAdmin = {
    ...newerPublished,
    updatedAt: '2026-11-30T10:00:00.000Z',
    tournaments: [
      ...newerPublished.tournaments,
      {
        ...SEED_PORTAL_DATA.tournaments[1]!,
        id: 'trn-local-new',
        name: 'Walikota Cup 2026',
      },
    ],
  };
  const resolvedAdmin = pickAuthoritativePortalData({
    seedData: SEED_PORTAL_DATA,
    publishedData: newerPublished,
    localData: newerLocalAdmin,
    localEdited: true,
    migrate: migratePortalData,
  });
  assert.equal(resolvedAdmin.tournaments.length, 4);
  assert.equal(resolvedAdmin.tournaments[3]?.name, 'Walikota Cup 2026');
});

test('calculateAthleteAge and formatAthleteBirthDisplay format dates, birth years, and ages accurately', () => {
  const refDate = new Date(2026, 10, 27); // 27 Nov 2026
  assert.equal(calculateAthleteAge('1990-05-14', 1990, refDate), 36);
  assert.equal(calculateAthleteAge('1990-12-15', 1990, refDate), 35);
  assert.equal(calculateAthleteAge(undefined, 1990, refDate), 36);
  assert.equal(calculateAthleteAge(undefined, undefined, refDate), null);

  assert.equal(formatAthleteBirthDisplay('1990-05-14', 1990), '14 Mei 1990');
  assert.equal(formatAthleteBirthDisplay(undefined, 1990), 'Tahun 1990');
  assert.equal(formatAthleteBirthDisplay(undefined, undefined), '-');

  const godfrid = buildAthleteDetailProfile('ath-01', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.equal(godfrid.birthYear, 1990);
  assert.equal(godfrid.age, new Date().getFullYear() - 1990);

  const customWithBirthDate = buildAthleteDetailProfile(
    'c-1',
    [
      {
        ...SAMPLE_ATHLETES[0]!,
        id: 'c-1',
        birthDate: '2000-01-10',
        birthYear: 2000,
      },
    ],
    SEED_TOURNAMENTS
  );
  assert.equal(customWithBirthDate.birthDate, '2000-01-10');
  assert.equal(
    customWithBirthDate.age,
    calculateAthleteAge('2000-01-10', 2000)
  );
});

test('Kepri city options, athlete city filtering, and location formatting work across Kepri cities', () => {
  assert.deepEqual(CITY_OPTIONS, [
    'Anambas',
    'Bintan',
    'Karimun',
    'Kota Batam',
    'Lingga',
    'Natuna',
    'Tanjung Pinang',
  ]);

  const yanurisman = SEED_ATHLETES.find(
    (a) => normalizeAthleteName(a.fullName) === 'yanurisman candra'
  );
  assert.ok(yanurisman);
  assert.equal(getAthleteCity(yanurisman), 'Tanjung Pinang');
  assert.equal(yanurisman.district, '-');
  assert.equal(formatAthleteLocation(yanurisman), 'Tanjung Pinang');

  const jumangat = SEED_ATHLETES.find(
    (a) => normalizeAthleteName(a.fullName) === 'jumangat'
  );
  assert.ok(jumangat);
  assert.equal(getAthleteCity(jumangat), 'Bintan');
  assert.equal(jumangat.district, '-');

  const syafrianto = SEED_ATHLETES.find(
    (a) => normalizeAthleteName(a.fullName) === 'syafrianto'
  );
  assert.ok(syafrianto);
  assert.equal(getAthleteCity(syafrianto), 'Lingga');
  assert.equal(syafrianto.district, '-');

  const godfrid = SEED_ATHLETES.find(
    (a) => normalizeAthleteName(a.fullName) === 'godfrid harry mollyson siregar'
  );
  assert.ok(godfrid);
  assert.equal(getAthleteCity(godfrid), 'Kota Batam');
  assert.equal(godfrid.district, 'Sagulung');

  const tpiList = filterAthletes(SEED_ATHLETES, { city: 'Tanjung Pinang' });
  assert.equal(tpiList.length, 8);
  assert.ok(tpiList.some((a) => normalizeAthleteName(a.fullName) === 'yanurisman candra'));
  assert.ok(tpiList.some((a) => normalizeAthleteName(a.fullName) === 'bharata surya dharma'));
  assert.ok(tpiList.some((a) => normalizeAthleteName(a.fullName) === 'yan vitra'));
  assert.ok(tpiList.some((a) => normalizeAthleteName(a.fullName) === 'jack mamba'));
  assert.ok(tpiList.some((a) => normalizeAthleteName(a.fullName) === 'takwin saleh'));

  const bintanList = filterAthletes(SEED_ATHLETES, { city: 'Bintan' });
  assert.equal(bintanList.length, 4);

  const linggaList = filterAthletes(SEED_ATHLETES, { city: 'Lingga' });
  assert.equal(linggaList.length, 1);

  const searchTpi = filterAthletes(SEED_ATHLETES, { query: 'tanjung pinang' });
  assert.equal(searchTpi.length, 8);

  const profileTpi = buildAthleteDetailProfile('Yanurisman Candra', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.equal(profileTpi.city, 'Tanjung Pinang');
});

test('Master titles are preserved across tournament helpers and migratePortalData upgrades untitled cached rankings', () => {
  assert.equal(
    formatPlayerNameWithMasterTitle('Godfrid Harry Mollyson Siregar', SEED_ATHLETES),
    'Godfrid Harry Mollyson Siregar, NM'
  );
  assert.equal(
    formatPlayerNameWithMasterTitle('Suhandri, PM', SEED_ATHLETES),
    'Suhandri, PM'
  );
  assert.equal(
    formatPlayerNameWithMasterTitle('Suhandri', SEED_ATHLETES),
    'Suhandri, MP'
  );
  assert.equal(
    formatPlayerNameWithMasterTitle('Jon Toni', SEED_ATHLETES, 'Non-Gelar'),
    'Jon Toni'
  );
  assert.equal(
    formatPlayerNameWithMasterTitle('BYE', SEED_ATHLETES),
    'BYE'
  );
  assert.equal(
    resolvePlayerMasterTitle('Sahat Sitanggang', SEED_ATHLETES),
    'NM'
  );
  assert.equal(
    resolvePlayerMasterTitle('Pemain Baru', [], 'FM'),
    'FM'
  );

  const untitledCached = {
    ...SEED_PORTAL_DATA,
    athletes: SEED_ATHLETES.map((a) => {
      const copy = { ...a };
      delete copy.city;
      if (a.club === 'Kepri - Tanjung Pinang') {
        return { ...copy, district: 'Batam Kota' as const };
      }
      return copy;
    }),
    tournaments: [
      ...SEED_PORTAL_DATA.tournaments.map((t) => ({
        ...t,
        initialRankings: t.initialRankings?.map((row) => ({
          ...row,
          name: row.name.replace(/,\s*(NM|PM|MP)$/i, ''),
          title: undefined,
        })),
      })),
      {
        ...SEED_PORTAL_DATA.tournaments[1]!,
        id: 'trn-custom-open',
        name: 'Kepri Open 2026',
        initialRankings: [
          { sNo: 1, name: 'Godfrid Harry Mollyson Siregar', rating: 2243, clubCity: 'Sagulung' },
          { sNo: 2, name: 'Suhandri', rating: 1992, clubCity: 'KOCAK' },
        ],
      },
    ],
  };

  const upgraded = migratePortalData(untitledCached);
  const migratedYanurisman = upgraded.athletes.find(
    (a) => normalizeAthleteName(a.fullName) === 'yanurisman candra'
  );
  assert.equal(migratedYanurisman?.city, 'Tanjung Pinang');
  assert.equal(migratedYanurisman?.district, '-');

  assert.equal(
    upgraded.tournaments[0]?.initialRankings?.[0]?.name,
    'Godfrid Harry Mollyson Siregar'
  );
  assert.equal(upgraded.tournaments[0]?.initialRankings?.[0]?.title, 'NM');
  assert.equal(
    upgraded.tournaments[1]?.initialRankings?.[3]?.name,
    'Suhandri'
  );
  assert.equal(upgraded.tournaments[1]?.initialRankings?.[3]?.title, 'MP');
  assert.equal(
    upgraded.tournaments[2]?.initialRankings?.[0]?.name,
    'Godfrid Harry Mollyson Siregar'
  );
  assert.equal(upgraded.tournaments[2]?.initialRankings?.[0]?.title, 'NM');
  assert.equal(
    upgraded.tournaments[2]?.initialRankings?.[1]?.name,
    'Suhandri'
  );
  assert.equal(upgraded.tournaments[2]?.initialRankings?.[1]?.title, 'MP');
});

test('getPlayerDisplayParts puts masterTitle in front data without trailing comma title suffix', () => {
  assert.deepEqual(
    getPlayerDisplayParts('Godfrid Harry Mollyson Siregar, NM', SEED_ATHLETES),
    { displayName: 'Godfrid Harry Mollyson Siregar', masterTitle: 'NM' }
  );
  assert.deepEqual(
    getPlayerDisplayParts('Suhandri, PM', SEED_ATHLETES),
    { displayName: 'Suhandri', masterTitle: 'MP' }
  );
  assert.deepEqual(
    getPlayerDisplayParts('Sahat Sitanggang', SEED_ATHLETES),
    { displayName: 'Sahat Sitanggang', masterTitle: 'NM' }
  );
  assert.deepEqual(
    getPlayerDisplayParts('Yanurisman Candra', [
      ...SEED_ATHLETES.filter((a) => normalizeAthleteName(a.fullName) !== 'yanurisman candra'),
      {
        ...SAMPLE_ATHLETES[0]!,
        id: 'yan-edit',
        fullName: 'Yanurisman Candra',
        title: 'NM',
      },
    ]),
    { displayName: 'Yanurisman Candra', masterTitle: 'NM' }
  );
  assert.deepEqual(
    getPlayerDisplayParts('Jon Toni', SEED_ATHLETES, 'Non-Gelar'),
    { displayName: 'Jon Toni', masterTitle: undefined }
  );
  assert.deepEqual(getPlayerDisplayParts('BYE', SEED_ATHLETES), {
    displayName: 'BYE',
  });
});

test('Every participant across all SEED_TOURNAMENTS exists in SEED_ATHLETES without duplicates, and syncAthletesFromTournaments adds only new participants', () => {
  const seedNormalized = SEED_ATHLETES.map((a) => normalizeAthleteName(a.fullName));
  const seedSet = new Set(seedNormalized);
  assert.equal(
    seedSet.size,
    SEED_ATHLETES.length,
    'SEED_ATHLETES must not contain normalized duplicate names'
  );

  SEED_TOURNAMENTS.forEach((trn) => {
    (trn.initialRankings ?? []).forEach((row) => {
      const key = normalizeAthleteName(row.name);
      if (!key || key === 'bye') return;
      assert.ok(seedSet.has(key), `Missing initialRankings player: ${row.name} (${trn.name})`);
    });
    (trn.standings ?? []).forEach((row) => {
      const key = normalizeAthleteName(row.name);
      if (!key || key === 'bye') return;
      assert.ok(seedSet.has(key), `Missing standings player: ${row.name} (${trn.name})`);
    });
    (trn.pairings ?? []).forEach((p) => {
      [p.whiteName, p.blackName].forEach((playerName) => {
        const key = normalizeAthleteName(playerName);
        if (!key || key === 'bye') return;
        assert.ok(seedSet.has(key), `Missing pairing player: ${playerName} (${trn.name})`);
      });
    });
  });

  const tagor = SEED_ATHLETES.find(
    (a) => normalizeAthleteName(a.fullName) === 'tagor tambunan'
  );
  assert.ok(tagor, 'Tagor Tambunan from Firdaus Cup 2026 initial rankings must exist in SEED_ATHLETES');
  assert.equal(tagor.district, 'Sekupang');
  assert.equal(tagor.federationStatus, 'Atlet');

  const synced = syncAthletesFromTournaments(SEED_ATHLETES, [
    {
      ...SEED_TOURNAMENTS[1]!,
      id: 'trn-kepri-baru-2026',
      name: 'Kepri Baru Cup 2026',
      initialRankings: [
        { sNo: 1, name: 'Godfrid Harry Mollyson Siregar, NM', rating: 2243, clubCity: 'Sagulung' },
        { sNo: 2, name: 'Budi Santoso Baru, FM', rating: 2110, gender: 'Putra', clubCity: 'Kepri - Karimun' },
      ],
      standings: [
        { rank: 1, sNo: 1, title: 'MP', name: 'Suhandri, PM', club: 'KOCAK', points: 6, buchholz: 25, ratingChange: 0 },
        { rank: 2, sNo: 3, title: 'Non-Gelar', name: 'Dewi Kartika Putri', club: 'Tanjung Pinang', category: 'Putri', points: 5, buchholz: 24, ratingChange: 0 },
      ],
      pairings: [
        { round: 1, board: 1, whiteName: 'Budi Santoso Baru, FM', blackName: 'Riko Pratama Pair', result: '1 - 0' },
        { round: 1, board: 2, whiteName: 'Dewi Kartika Putri', blackName: 'BYE', result: '1F - 0F' },
      ],
    },
  ]);

  assert.equal(synced.length, SEED_ATHLETES.length + 3);
  const budi = synced.find((a) => normalizeAthleteName(a.fullName) === 'budi santoso baru');
  assert.ok(budi);
  assert.equal(budi.fullName, 'Budi Santoso Baru');
  assert.equal(budi.title, 'FM');
  assert.equal(budi.city, 'Karimun');
  assert.equal(budi.federationStatus, 'Atlet');

  const dewi = synced.find((a) => normalizeAthleteName(a.fullName) === 'dewi kartika putri');
  assert.ok(dewi);
  assert.equal(dewi.city, 'Tanjung Pinang');
  assert.equal(dewi.category, 'Senior Putri');

  const riko = synced.find((a) => normalizeAthleteName(a.fullName) === 'riko pratama pair');
  assert.ok(riko);
  assert.equal(
    synced.some((a) => normalizeAthleteName(a.fullName) === 'bye'),
    false
  );
});

test('savePortalData monotonic timestamp preserves admin edits and pairings across refresh even when browser clock lags SEED_PORTAL_DATA', () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;
  const prevNow = Date.now;

  // Simulate an older client system clock (e.g. Jan 2025 while seedData is Nov 2026)
  Date.now = () => Date.parse('2025-01-15T08:00:00.000Z');
  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };

  try {
    const sampleRound1Bytes = generateSamplePairingsExcelBytes(1);
    const parsedPairings = parsePairingsExcelBuffer(sampleRound1Bytes, 1);
    assert.equal(parsedPairings.errors.length, 0);
    assert.equal(parsedPairings.pairings.length, 3);

    const editedData = {
      ...SEED_PORTAL_DATA,
      athletes: [
        ...SEED_PORTAL_DATA.athletes,
        {
          id: 'ath-persisted-test',
          fullName: 'Andi Persistensi',
          title: 'Non-Gelar' as const,
          category: 'Senior Putra' as const,
          gender: 'Putra' as const,
          club: 'Batam Chess Club',
          city: 'Kota Batam' as const,
          district: 'Batam Kota' as const,
          ratings: { standard: 1720, rapid: 1750, blitz: 1700 },
          bio: 'Uji persistensi.',
          federationStatus: 'Atlet' as const,
          tournamentHistory: [],
        },
      ],
      tournaments: SEED_PORTAL_DATA.tournaments.map((t) =>
        t.id === 'trn-darwin-cup-2026'
          ? {
              ...t,
              venue: 'Gedung Baru Batam Center',
              pairings: mergeRoundPairings(
                t.pairings,
                parsedPairings.pairings,
                parsedPairings.detectedRounds
              ),
            }
          : t
      ),
    };

    const saved = savePortalData(editedData, true);
    assert.ok(
      Date.parse(saved.updatedAt) > Date.parse(SEED_PORTAL_DATA.updatedAt),
      'Monotonic updatedAt must exceed SEED_PORTAL_DATA.updatedAt even when browser clock is behind'
    );

    const reloaded = loadPortalData();
    assert.ok(
      reloaded.athletes.some((a) => a.id === 'ath-persisted-test'),
      'Added athlete must survive loadPortalData() refresh'
    );
    const reloadedDarwin = reloaded.tournaments.find((t) => t.id === 'trn-darwin-cup-2026');
    assert.equal(reloadedDarwin?.venue, 'Gedung Baru Batam Center');
    assert.equal(reloadedDarwin?.pairings.length, 3);
    assert.equal(reloadedDarwin?.pairings[0]?.round, 1);
  } finally {
    Date.now = prevNow;
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});

test('COACH_TITLE_OPTIONS and ARBITER_TITLE_OPTIONS match exact requested order and filterAthletes/profile handle them', () => {
  assert.deepEqual(COACH_TITLE_OPTIONS, [
    'FST',
    'FT',
    'FI',
    'NI',
    'DI',
    'PN',
    'PNM',
    'PNP',
  ]);
  assert.deepEqual(ARBITER_TITLE_OPTIONS, [
    'IA',
    'FA',
    'NA',
    'WN',
    'WNM',
    'WNP',
  ]);

  const titledAthletes: Athlete[] = [
    {
      ...SAMPLE_ATHLETES[0]!,
      coachTitle: 'FI',
      arbiterTitle: 'FA',
    },
    {
      ...SAMPLE_ATHLETES[1]!,
      coachTitle: 'PNP',
      arbiterTitle: 'WNM',
    },
    {
      ...SAMPLE_ATHLETES[2]!,
    },
  ];

  assert.deepEqual(
    filterAthletes(titledAthletes, { coachTitle: 'FI' }).map((a) => a.id),
    ['a1']
  );
  assert.deepEqual(
    filterAthletes(titledAthletes, { coachTitle: 'PNP' }).map((a) => a.id),
    ['a2']
  );
  assert.deepEqual(
    filterAthletes(titledAthletes, { arbiterTitle: 'FA' }).map((a) => a.id),
    ['a1']
  );
  assert.deepEqual(
    filterAthletes(titledAthletes, { arbiterTitle: 'WNM' }).map((a) => a.id),
    ['a2']
  );
  assert.deepEqual(
    filterAthletes(titledAthletes, { coachTitle: 'PNP', arbiterTitle: 'WNM' }).map((a) => a.id),
    ['a2']
  );
  assert.deepEqual(
    filterAthletes(titledAthletes, { query: 'wnm' }).map((a) => a.id),
    ['a2']
  );
  assert.deepEqual(
    filterAthletes(titledAthletes, { query: 'fi' }).map((a) => a.id),
    ['a1']
  );

  const profileA2 = buildAthleteDetailProfile('a2', titledAthletes, SEED_TOURNAMENTS);
  assert.equal(profileA2.coachTitle, 'PNP');
  assert.equal(profileA2.arbiterTitle, 'WNM');
});

test('parseInitialRankingsExcelBuffer and parseInitialRankingsCsv handle single/dual ratings, Swiss-Manager headers, titles, and unrated rows', () => {
  const singleSample = generateSampleInitialRankingsExcelBytes(false);
  const parsedSingle = parseInitialRankingsExcelBuffer(singleSample);
  assert.equal(parsedSingle.errors.length, 0);
  assert.equal(parsedSingle.usesDualRating, false);
  assert.equal(parsedSingle.entries.length, 4);
  assert.equal(parsedSingle.entries[0]?.name, 'Godfrid Harry Mollyson Siregar');
  assert.equal(parsedSingle.entries[0]?.title, 'NM');
  assert.equal(parsedSingle.entries[0]?.rating, 2243);
  assert.equal(parsedSingle.entries[3]?.name, 'Wahyu Rizky Pratama');
  assert.equal(parsedSingle.entries[3]?.rating, '-');

  const dualSample = generateSampleInitialRankingsExcelBytes(true);
  const parsedDual = parseInitialRankingsExcelBuffer(dualSample);
  assert.equal(parsedDual.errors.length, 0);
  assert.equal(parsedDual.usesDualRating, true);
  assert.equal(parsedDual.entries.length, 4);
  assert.equal(parsedDual.entries[2]?.nationalRating, 1896);
  assert.equal(parsedDual.entries[2]?.internationalRating, 1875);
  assert.equal(parsedDual.entries[3]?.nationalRating, '-');
  assert.equal(parsedDual.entries[3]?.internationalRating, '-');

  // Swiss-Manager export with banner rows above headers and comma-suffixed titles
  const swissSheet = XLSX.utils.aoa_to_sheet([
    ['Darwin Cup 2026 - Starting List'],
    ['Updated 2026'],
    ['S. No.', 'Name', 'Gender', 'N. Rtg', 'I. Rtg', 'FED', 'Club/City'],
    [2, 'Suhandri, PM', 'L', 1992, 0, 'INA', 'KOCAK'],
    [1, 'Godfrid Harry Mollyson Siregar, NM', 'Putra', 2243, '-', 'INA', 'Sagulung'],
    [3, 'Rini Kartika', 'P', '-', '-', 'INA', 'Bengkong'],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, swissSheet, 'Starting List');
  const xlsBytes = XLSX.write(wb, { bookType: 'biff8', type: 'array' }) as ArrayBuffer;

  const parsedSwiss = parseInitialRankingsExcelBuffer(xlsBytes);
  assert.equal(parsedSwiss.errors.length, 0);
  assert.equal(parsedSwiss.usesDualRating, true);
  assert.equal(parsedSwiss.entries.length, 3);
  assert.equal(parsedSwiss.entries[0]?.sNo, 1);
  assert.equal(parsedSwiss.entries[0]?.name, 'Godfrid Harry Mollyson Siregar');
  assert.equal(parsedSwiss.entries[0]?.title, 'NM');
  assert.equal(parsedSwiss.entries[1]?.name, 'Suhandri');
  assert.equal(parsedSwiss.entries[1]?.title, 'MP');
  assert.equal(parsedSwiss.entries[1]?.gender, 'Putra');
  assert.equal(parsedSwiss.entries[1]?.internationalRating, '-');
  assert.equal(parsedSwiss.entries[2]?.gender, 'Putri');
  assert.equal(parsedSwiss.entries[2]?.nationalRating, '-');

  const csvText = [
    'S. No.;Nama;Rating;Klub/Kota',
    '1;Godfrid Harry Mollyson Siregar, NM;2243;Sagulung',
    '2;Wahyu Rizky Pratama;-;Bengkong',
  ].join('\n');
  const parsedCsv = parseInitialRankingsCsv(csvText);
  assert.equal(parsedCsv.errors.length, 0);
  assert.equal(parsedCsv.entries.length, 2);
  assert.equal(parsedCsv.entries[0]?.title, 'NM');
  assert.equal(parsedCsv.entries[0]?.rating, 2243);
  assert.equal(parsedCsv.entries[1]?.rating, '-');
});

test('migratePortalData preserves custom Excel-uploaded initialRankings with <148 players on Darwin Cup 2026 and Firdaus Cup 2026', () => {
  const uploaded = [
    { sNo: 1, name: 'Excel Test Grandmaster', title: 'GM', gender: 'Putra', rating: 2510, fed: 'INA', clubCity: 'Batam Kota' },
    { sNo: 2, name: 'Godfrid Harry Mollyson Siregar', title: 'NM', gender: 'Putra', rating: 2243, fed: 'INA', clubCity: 'Sagulung' },
    { sNo: 3, name: 'Wahyu Rizky Pratama', gender: 'Putra', rating: '-' as const, fed: 'INA', clubCity: 'Bengkong' },
  ];

  const modified = {
    ...SEED_PORTAL_DATA,
    tournaments: SEED_PORTAL_DATA.tournaments.map((t) => ({
      ...t,
      initialRankings: uploaded,
      participantsCount: Math.max(uploaded.length, t.standings.length),
    })),
  };

  const migrated = migratePortalData(modified);
  const firdaus = migrated.tournaments.find((t) => t.id === 'trn-kejurkot-2026');
  const darwin = migrated.tournaments.find((t) => t.id === 'trn-darwin-cup-2026');
  assert.equal(firdaus?.initialRankings?.length, 3);
  assert.equal(firdaus?.initialRankings?.[0]?.name, 'Excel Test Grandmaster');
  assert.equal(darwin?.initialRankings?.length, 3);
  assert.equal(darwin?.initialRankings?.[0]?.name, 'Excel Test Grandmaster');
  assert.equal(darwin?.participantsCount, 148);
});

test('Darwin Cup 2026 Klasemen Akhir matches 148-row Swiss-Manager table, parses Res./Club/Rating +/-, and backfills empty cached standings', () => {
  assert.equal(DARWIN_CUP_STANDINGS.length, 148);
  const darwinTournament = SEED_TOURNAMENTS.find((t) => t.id === 'trn-darwin-cup-2026');
  assert.ok(darwinTournament);
  assert.equal(darwinTournament.status, 'Selesai');
  assert.equal(darwinTournament.standings.length, 148);
  assert.equal(darwinTournament.participantsCount, 148);

  const uniqueSeeds = new Set(DARWIN_CUP_STANDINGS.map((row) => row.sNo));
  assert.equal(uniqueSeeds.size, 148);
  for (let s = 1; s <= 148; s += 1) {
    assert.ok(uniqueSeeds.has(s), `Expected S. No. ${s} in DARWIN_CUP_STANDINGS`);
  }

  assert.deepEqual(DARWIN_CUP_STANDINGS[0], {
    rank: 1,
    sNo: 6,
    title: 'Non-Gelar',
    name: 'Jon Toni',
    club: 'Sagulung',
    rating: 1892,
    fed: 'INA',
    points: 5,
    pointsDisplay: '5',
    res: 0,
    buchholz: 24,
    bhDisplay: '24',
    sb: '19,00',
    ps: 20,
    ratingChange: 0,
  });
  assert.equal(DARWIN_CUP_STANDINGS[2]?.name, 'Yanurisman Candra');
  assert.equal(DARWIN_CUP_STANDINGS[2]?.pointsDisplay, '4½');
  assert.equal(DARWIN_CUP_STANDINGS[2]?.sb, '14,25');
  assert.equal(DARWIN_CUP_STANDINGS[5]?.name, 'Sahat Sitanggang');
  assert.equal(DARWIN_CUP_STANDINGS[5]?.title, 'NM');
  assert.equal(DARWIN_CUP_STANDINGS[31]?.name, 'Suhandri');
  assert.equal(DARWIN_CUP_STANDINGS[31]?.title, 'MP');
  assert.equal(DARWIN_CUP_STANDINGS[32]?.name, 'Nurdin Simanjuntak');
  assert.equal(DARWIN_CUP_STANDINGS[32]?.title, 'NM');
  assert.equal(DARWIN_CUP_STANDINGS[109]?.rank, 109);
  assert.equal(DARWIN_CUP_STANDINGS[109]?.sNo, 43);
  assert.equal(DARWIN_CUP_STANDINGS[109]?.name, 'Dr. Zamila Asrul');
  assert.equal(DARWIN_CUP_STANDINGS[109]?.fed, 'ina');
  assert.equal(DARWIN_CUP_STANDINGS[109]?.club, 'kodaeral IV');
  assert.equal(DARWIN_CUP_STANDINGS[114]?.rank, 115);
  assert.equal(DARWIN_CUP_STANDINGS[114]?.sNo, 141);
  assert.equal(DARWIN_CUP_STANDINGS[114]?.name, 'Wahyu Rizky Pratama');
  assert.equal(DARWIN_CUP_STANDINGS[114]?.pointsDisplay, '½');
  assert.equal(DARWIN_CUP_STANDINGS[115]?.rank, 116);
  assert.equal(DARWIN_CUP_STANDINGS[115]?.sNo, 1);
  assert.equal(DARWIN_CUP_STANDINGS[115]?.name, 'Godfrid Harry Mollyson Siregar');
  assert.equal(DARWIN_CUP_STANDINGS[115]?.title, 'NM');
  assert.equal(DARWIN_CUP_STANDINGS[115]?.rating, 2243);
  assert.equal(DARWIN_CUP_STANDINGS[147]?.rank, 147);
  assert.equal(DARWIN_CUP_STANDINGS[147]?.sNo, 103);
  assert.equal(DARWIN_CUP_STANDINGS[147]?.name, 'Muhammad Rizky Alfariz');

  // Alias linking check for Dr. Zamila Asrul -> Zamila Asrul
  const zamilaProfile = buildAthleteDetailProfile('Dr. Zamila Asrul', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.equal(zamilaProfile.fullName, 'Zamila Asrul');
  assert.equal(zamilaProfile.standingsRecords.some((r) => r.tournamentId === 'trn-darwin-cup-2026' && r.rank === 109), true);

  // Backfill empty cached Darwin Cup standings while keeping future custom standings edits
  const legacyEmptyDarwin = {
    ...SEED_PORTAL_DATA,
    tournaments: SEED_PORTAL_DATA.tournaments.map((t) =>
      t.id === 'trn-darwin-cup-2026'
        ? { ...t, status: 'Sedang Berlangsung' as const, standings: [] }
        : t
    ),
  };
  const backfilled = migratePortalData(legacyEmptyDarwin);
  const upgradedDarwin = backfilled.tournaments.find((t) => t.id === 'trn-darwin-cup-2026');
  assert.equal(upgradedDarwin?.standings.length, 148);
  assert.equal(upgradedDarwin?.status, 'Selesai');

  const customStandingsDarwin = {
    ...SEED_PORTAL_DATA,
    tournaments: SEED_PORTAL_DATA.tournaments.map((t) =>
      t.id === 'trn-darwin-cup-2026'
        ? { ...t, standings: DARWIN_CUP_STANDINGS.slice(0, 5) }
        : t
    ),
  };
  const preservedStandings = migratePortalData(customStandingsDarwin);
  assert.equal(preservedStandings.tournaments[1]?.standings.length, 5);

  // Excel Swiss-Manager sheet with Club, Res., and Rating +/- columns
  const darwinSheet = XLSX.utils.aoa_to_sheet([
    ['Rank', 'S. No.', 'Name', 'Rating', 'FED', 'Club', 'Pts.', 'Res.', 'BH', 'SB', 'PS', 'Rating +/-'],
    [1, 6, 'Jon Toni', 1892, 'INA', 'Sagulung', 5, 0, 24, '19,00', 20, '+12'],
    [3, 3, 'Yanurisman Candra', 2026, 'INA', 'Kepri - Tanjung Pinang', '4½', 0, 21, '14,25', '17½', '-4'],
  ]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, darwinSheet, 'Klasemen');
  const xlsxBytes = XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const parsed = parseStandingsExcelBuffer(xlsxBytes);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.standings.length, 2);
  assert.equal(parsed.standings[0]?.club, 'Sagulung');
  assert.equal(parsed.standings[0]?.res, 0);
  assert.equal(parsed.standings[0]?.rating, 1892);
  assert.equal(parsed.standings[0]?.ratingChange, 12);
  assert.equal(parsed.standings[1]?.points, 4.5);
  assert.equal(parsed.standings[1]?.pointsDisplay, '4½');
  assert.equal(parsed.standings[1]?.ratingChange, -4);
});

test('generateSampleExcelBytes uses 12 Klasemen Akhir display columns and round-trips cleanly', () => {
  const bytes = generateSampleExcelBytes();
  const wb = XLSX.read(bytes, { type: 'array' });
  assert.equal(wb.SheetNames[0], 'Klasemen Akhir');
  const rows = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets['Klasemen Akhir']!, {
    header: 1,
    raw: true,
    defval: '',
  });
  assert.deepEqual(rows[0], [
    'Rank',
    'S. No.',
    'Name',
    'Rating',
    'FED',
    'Club/Subdistrict',
    'Pts.',
    'Res',
    'BH',
    'SB',
    'PS',
    'Rating +/-',
  ]);

  const parsed = parseStandingsExcelBuffer(bytes);
  assert.equal(parsed.errors.length, 0);
  assert.equal(parsed.standings.length, 6);
  assert.equal(parsed.standings[0]?.sNo, 1);
  assert.equal(parsed.standings[0]?.rating, 2243);
  assert.equal(parsed.standings[0]?.fed, 'INA');
  assert.equal(parsed.standings[0]?.club, 'Semanggi Chess Club');
  assert.equal(parsed.standings[0]?.pointsDisplay, '6½');
  assert.equal(parsed.standings[0]?.res, 0);
  assert.equal(parsed.standings[0]?.sb, '31,50');
  assert.equal(parsed.standings[0]?.ps, '27');
  assert.equal(parsed.standings[0]?.ratingChange, 14);
});

test('generateThreeSheetTournamentExcelBytes and parseThreeSheetTournamentExcelBuffer handle Pairing Babak, Hasil Babak, and Klasemen Akhir', () => {
  const templateBytes = generateThreeSheetTournamentExcelBytes();
  const templateWb = XLSX.read(templateBytes, { type: 'array' });
  assert.deepEqual(templateWb.SheetNames, [
    'Pairing Babak',
    'Hasil Babak',
    'Klasemen Akhir',
  ]);

  const parsedTemplate = parseThreeSheetTournamentExcelBuffer(templateBytes);
  assert.equal(parsedTemplate.errors.length, 0);
  assert.deepEqual(parsedTemplate.missingSheets, []);
  assert.equal(parsedTemplate.pairingCount, 3);
  assert.equal(parsedTemplate.hasilCount, 3);
  assert.equal(parsedTemplate.pairings.length, 3);
  assert.equal(parsedTemplate.pairings[0]?.result, '1 - 0');
  assert.equal(parsedTemplate.pairings[1]?.result, '½ - ½');
  assert.equal(parsedTemplate.pairings[2]?.result, '1 - 0');
  assert.equal(parsedTemplate.standings.length, 6);
  assert.equal(parsedTemplate.standings[0]?.name, 'Godfrid Harry Mollyson Siregar');
  assert.equal(parsedTemplate.standings[0]?.res, 0);

  // parseStandingsExcelBuffer also picks Sheet3 "Klasemen Akhir" instead of Sheet2 "Hasil Babak"
  const directStandings = parseStandingsExcelBuffer(templateBytes);
  assert.equal(directStandings.errors.length, 0);
  assert.equal(directStandings.standings.length, 6);

  // Merge check when Sheet2 Hasil Babak adds another round & updates existing board
  const merged = mergePairingAndResultSheets(
    [
      { round: 1, board: 1, whiteName: 'Pemain A', blackName: 'Pemain B', result: '*' },
      { round: 2, board: 1, whiteName: 'Pemain C', blackName: 'Pemain D', result: '*' },
    ],
    [
      { round: 1, board: 1, whiteName: 'Pemain A', blackName: 'Pemain B', result: '0 - 1', whitePoints: '0', blackPoints: '1' },
      { round: 3, board: 1, whiteName: 'Pemain A', blackName: 'Pemain C', result: '½ - ½' },
    ]
  );
  assert.equal(merged.length, 3);
  assert.equal(merged[0]?.result, '0 - 1');
  assert.equal(merged[0]?.blackPoints, '1');
  assert.equal(merged[1]?.result, '*');
  assert.equal(merged[2]?.round, 3);

  // Partial 3-sheet workbook (header-only Klasemen Akhir while Pairing Babak & Hasil Babak have data)
  const partialWb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    partialWb,
    XLSX.utils.aoa_to_sheet([
      ['Babak', 'Meja', 'Putih', 'Hitam'],
      [1, 1, 'Jon Toni', 'Suhandri'],
    ]),
    'Pairing Babak'
  );
  XLSX.utils.book_append_sheet(
    partialWb,
    XLSX.utils.aoa_to_sheet([
      ['Babak', 'Meja', 'Putih', 'Hasil', 'Hitam'],
      [1, 1, 'Jon Toni', '1 - 0', 'Suhandri'],
    ]),
    'Hasil Babak'
  );
  XLSX.utils.book_append_sheet(
    partialWb,
    XLSX.utils.aoa_to_sheet([
      ['Rank', 'S. No.', 'Name', 'Rating', 'FED', 'Club', 'Pts.', 'Res', 'BH', 'SB', 'PS', 'Rating +/-'],
    ]),
    'Klasemen Akhir'
  );
  const partialBytes = XLSX.write(partialWb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const parsedPartial = parseThreeSheetTournamentExcelBuffer(partialBytes);
  assert.equal(parsedPartial.errors.length, 0);
  assert.equal(parsedPartial.pairings.length, 1);
  assert.equal(parsedPartial.pairings[0]?.result, '1 - 0');
  assert.equal(parsedPartial.standings.length, 0);

  // Invalid workbook missing required sheets reports descriptive error
  const wrongWb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wrongWb, XLSX.utils.aoa_to_sheet([['Rank', 'Name'], [1, 'Jon Toni']]), 'Sheet1');
  const wrongBytes = XLSX.write(wrongWb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  const parsedWrong = parseThreeSheetTournamentExcelBuffer(wrongBytes);
  assert.ok(parsedWrong.errors.length > 0);
  assert.equal(parsedWrong.missingSheets.length, 3);
});

test('Athlete shareable URL slugs, hash parsing, and back-lookup handle names and duplicate disambiguation', () => {
  assert.equal(createAthleteSlug('Niko Nixon Situmorang'), 'niko-nixon-situmorang');
  assert.equal(createAthleteSlug('Godfrid Harry Mollyson Siregar, NM'), 'godfrid-harry-mollyson-siregar');
  assert.equal(createAthleteSlug('William Weekhai'), 'william-weekhai');

  const nikoAthlete = SEED_ATHLETES.find(
    (a) => normalizeAthleteName(a.fullName) === 'niko nixon situmorang'
  );
  assert.ok(nikoAthlete);

  assert.equal(buildAthleteHash(nikoAthlete.id, SEED_ATHLETES), '#atlet/niko-nixon-situmorang');
  assert.equal(buildAthleteHash('William Weekhai', SEED_ATHLETES), '#atlet/william-weekhai');
  assert.equal(
    buildAthleteShareUrl(nikoAthlete.id, SEED_ATHLETES, 'https://percasikotabatam.github.io', '/'),
    'https://percasikotabatam.github.io/#atlet/niko-nixon-situmorang'
  );

  assert.equal(
    resolveAthleteIdentifierFromSlug('niko-nixon-situmorang', SEED_ATHLETES),
    nikoAthlete.id
  );
  assert.equal(
    resolveAthleteIdentifierFromSlug('godfrid-harry-mollyson-siregar', SEED_ATHLETES),
    'ath-01'
  );

  assert.deepEqual(parseRouteFromLocation({ hash: '#atlet/niko-nixon-situmorang' }), {
    section: 'keanggotaan',
    athleteSlug: 'niko-nixon-situmorang',
  });
  assert.deepEqual(parseRouteFromLocation({ search: '?atlet=william-weekhai' }), {
    section: 'keanggotaan',
    athleteSlug: 'william-weekhai',
  });
  assert.deepEqual(parseRouteFromLocation({ hash: '#tentang' }), {
    section: 'tentang',
    athleteSlug: null,
  });

  // Duplicate-name disambiguation falls back to --id suffix
  const dupAthletes: Athlete[] = [
    { ...SAMPLE_ATHLETES[0]!, id: 'dup-1', fullName: 'Budi Santoso' },
    { ...SAMPLE_ATHLETES[0]!, id: 'dup-2', fullName: 'Budi Santoso' },
  ];
  assert.equal(buildAthleteHash('dup-2', dupAthletes), '#atlet/budi-santoso--dup-2');
  assert.equal(resolveAthleteIdentifierFromSlug('budi-santoso--dup-2', dupAthletes), 'dup-2');
});

test('Walkout / Forfeit games are separated from played-game stats on real and synthetic pairings', () => {
  const pictor = buildAthleteDetailProfile('Pictor Saut Hasiholan', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.equal(pictor.scheduledGames, 7);
  assert.equal(pictor.totalStats.games, 1);
  assert.equal(pictor.totalStats.wins, 0);
  assert.equal(pictor.totalStats.draws, 1);
  assert.equal(pictor.totalStats.losses, 0);
  assert.equal(pictor.walkoverStats.total, 6);
  assert.equal(pictor.walkoverStats.wins, 2);
  assert.equal(pictor.walkoverStats.losses, 4);
  assert.equal(pictor.matches.filter((m) => m.isForfeit).length, 6);
  assert.equal(pictor.matches.filter((m) => !m.isForfeit).length, 1);

  const lucious = buildAthleteDetailProfile('Lucious Edlin', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.equal(lucious.walkoverStats.wins, 1);
  assert.equal(lucious.totalStats.games, 6);
  assert.equal(lucious.scheduledGames, 7);

  const edison = buildAthleteDetailProfile('Edison Saragih', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.equal(edison.walkoverStats.wins, 1);
  assert.equal(edison.totalStats.games, 6);
  assert.equal(edison.scheduledGames, 7);

  // Synthetic edge notations (+ - -, - - +, 0F - 0F)
  assert.deepEqual(evaluatePairingOutcome('+ - -', 'Putih'), { outcome: 'Menang', isForfeit: true });
  assert.deepEqual(evaluatePairingOutcome('+ - -', 'Hitam'), { outcome: 'Kalah', isForfeit: true });
  assert.deepEqual(evaluatePairingOutcome('- - +', 'Hitam'), { outcome: 'Menang', isForfeit: true });
});

test('Nonexistent Kejurkot Catur Kota Batam 2026 history is removed from seeds and stripped during migration', () => {
  SEED_ATHLETES.forEach((athlete) => {
    const hasKejurkot = athlete.tournamentHistory.some((h) =>
      /kejurkot\s+catur\s+kota\s+batam\s+2026/i.test(h.tournamentName)
    );
    assert.equal(hasKejurkot, false, `Unexpected Kejurkot 2026 record on ${athlete.fullName}`);
  });

  const stalePortal = {
    ...SEED_PORTAL_DATA,
    athletes: SEED_ATHLETES.map((a) =>
      a.id === 'ath-01'
        ? {
            ...a,
            tournamentHistory: [
              {
                tournamentName: 'Kejurkot Catur Kota Batam 2026',
                date: '14–16 Nov 2026',
                category: 'Catur Cepat',
                rank: 1,
                points: 5.5,
                totalRounds: 7,
                ratingChange: 12,
              },
            ],
          }
        : a
    ),
  };

  const migrated = migratePortalData(stalePortal);
  const migratedAth01 = migrated.athletes.find((a) => a.id === 'ath-01');
  assert.equal(migratedAth01?.tournamentHistory.length, 0);
});

test('Official SK 2026-2030 Pengurus roles are attached to athletes and searchable while non-Kombes player is excluded', () => {
  const niko = buildAthleteDetailProfile('Niko Nixon Situmorang', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.equal(niko.committeeRole, 'Ketua PERCASI Kota Batam');
  const nikoAthId = niko.registeredAthlete!.id;

  const william = buildAthleteDetailProfile('William Weekhai', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.ok(william.registeredAthlete);
  assert.equal(william.committeeRole, 'Wakil Sekretaris 1 PERCASI Kota Batam');
  assert.equal(william.title, 'AIM');
  assert.equal(william.coachTitle, 'DI');
  assert.equal(william.arbiterTitle, 'WNP');

  const suhandri = buildAthleteDetailProfile('ath-04', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.equal(suhandri.committeeRole, 'Dewan Penasehat PERCASI Kota Batam');

  const junny = buildAthleteDetailProfile('ath-07', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.equal(junny.committeeRole, 'Koordinator Bidang Pembinaan dan Prestasi PERCASI Kota Batam');

  const aldriyanto = buildAthleteDetailProfile('ath-08', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.equal(aldriyanto.committeeRole, 'Koordinator Bidang Pertandingan dan Wasit PERCASI Kota Batam');

  // Bare player "Muhammad Zakir" without "Kombes Pol Drg." must NOT be tagged as Dewan Penasehat
  assert.equal(resolveAthleteCommitteeRole('Muhammad Zakir'), undefined);
  assert.equal(
    resolveAthleteCommitteeRole('Kombes Pol Drg. Muhammad Zakir'),
    'Dewan Penasehat PERCASI Kota Batam'
  );

  // Admin custom role edit survives migratePortalData
  const customEdited = {
    ...SEED_PORTAL_DATA,
    athletes: SEED_ATHLETES.map((a) =>
      a.id === nikoAthId
        ? { ...a, committeeRole: 'Ketua Umum PERCASI Kota Batam' }
        : a
    ),
  };
  const migrated = migratePortalData(customEdited);
  const migratedNiko = migrated.athletes.find((a) => a.id === nikoAthId);
  assert.equal(migratedNiko?.committeeRole, 'Ketua Umum PERCASI Kota Batam');

  // filterAthletes query matches committeeRole
  const ketumResults = filterAthletes(SEED_ATHLETES, { query: 'Wakil Sekretaris 1' });
  assert.equal(ketumResults.some((a) => normalizeAthleteName(a.fullName) === 'william weekhai'), true);
});

test('Membership split (Pengurus vs Atlet) and cascading Athlete categories (Junior KU-7..KU-20, Senior, Veteran V-50..V-75)', () => {
  assert.deepEqual(MEMBERSHIP_TYPE_OPTIONS, ['Atlet', 'Pengurus']);
  assert.deepEqual(CATEGORY_GROUP_OPTIONS, ['Junior', 'Senior', 'Veteran']);
  assert.deepEqual(JUNIOR_SUBCATEGORY_OPTIONS, [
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
  ]);
  assert.deepEqual(VETERAN_SUBCATEGORY_OPTIONS, ['V-50', 'V-65', 'V-75']);

  // Pure Pengurus profile (William Weekhai) vs Dual-role Atlet+Pengurus (Niko Nixon Situmorang) vs Atlet (Pictor)
  const williamProfile = buildAthleteDetailProfile('William Weekhai', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.equal(williamProfile.federationStatus, 'Pengurus');
  assert.equal(isAthletePengurus(williamProfile.registeredAthlete!), true);

  const nikoProfile = buildAthleteDetailProfile('Niko Nixon Situmorang', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.equal(nikoProfile.federationStatus, 'Atlet');
  assert.equal(nikoProfile.committeeRole, 'Ketua PERCASI Kota Batam');

  const pictorProfile = buildAthleteDetailProfile('Pictor Saut Hasiholan', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.equal(pictorProfile.federationStatus, 'Atlet');

  // Filtering Pengurus vs Atlet
  const pengurusList = filterAthletes(SEED_ATHLETES, { membershipType: 'Pengurus' });
  assert.equal(pengurusList.some((a) => normalizeAthleteName(a.fullName) === 'william weekhai'), true);
  assert.equal(pengurusList.some((a) => normalizeAthleteName(a.fullName) === 'niko nixon situmorang'), true);
  assert.equal(pengurusList.some((a) => normalizeAthleteName(a.fullName) === 'pictor saut hasiholan'), false);

  const atletList = filterAthletes(SEED_ATHLETES, { membershipType: 'Atlet' });
  assert.equal(atletList.some((a) => normalizeAthleteName(a.fullName) === 'william weekhai'), false);
  assert.equal(atletList.some((a) => normalizeAthleteName(a.fullName) === 'niko nixon situmorang'), true);

  // Synthetic cascading categories & legacy compatibility
  const catTestAthletes: Athlete[] = [
    {
      ...SAMPLE_ATHLETES[0]!,
      id: 'cat-ku12',
      fullName: 'Atlet Junior KU12',
      category: 'Junior',
      subCategory: 'KU-12',
      federationStatus: 'Atlet',
    },
    {
      ...SAMPLE_ATHLETES[0]!,
      id: 'cat-u18-legacy',
      fullName: 'Atlet Junior U18 Legacy',
      category: 'Junior U-18',
      federationStatus: 'Atlet',
    },
    {
      ...SAMPLE_ATHLETES[0]!,
      id: 'cat-senior',
      fullName: 'Atlet Senior Putra',
      category: 'Senior Putra',
      federationStatus: 'Atlet',
    },
    {
      ...SAMPLE_ATHLETES[0]!,
      id: 'cat-vet65',
      fullName: 'Atlet Veteran V65',
      category: 'Veteran',
      subCategory: 'V-65',
      federationStatus: 'Atlet',
    },
    {
      ...SAMPLE_ATHLETES[0]!,
      id: 'cat-pengurus-only',
      fullName: 'Pengurus Murni',
      category: 'Senior',
      ratings: { standard: 2450, rapid: 2400, blitz: 2400 },
      federationStatus: 'Pengurus',
    },
  ];

  assert.deepEqual(getAthleteCategoryParts(catTestAthletes[1]!), {
    group: 'Junior',
    subCategory: 'KU-18',
  });
  assert.equal(formatAthleteCategoryLabel(catTestAthletes[0]!), 'Junior · KU-12');
  assert.equal(formatAthleteCategoryLabel(catTestAthletes[3]!), 'Veteran · V-65');
  assert.equal(formatAthleteCategoryLabel(catTestAthletes[2]!), 'Senior Putra');

  assert.deepEqual(
    filterAthletes(catTestAthletes, { membershipType: 'Atlet', categoryGroup: 'Junior' }).map((a) => a.id),
    ['cat-ku12', 'cat-u18-legacy']
  );
  assert.deepEqual(
    filterAthletes(catTestAthletes, {
      membershipType: 'Atlet',
      categoryGroup: 'Junior',
      subCategory: 'KU-12',
    }).map((a) => a.id),
    ['cat-ku12']
  );
  assert.deepEqual(
    filterAthletes(catTestAthletes, {
      membershipType: 'Atlet',
      categoryGroup: 'Junior',
      subCategory: 'KU-18',
    }).map((a) => a.id),
    ['cat-u18-legacy']
  );
  assert.deepEqual(
    filterAthletes(catTestAthletes, {
      membershipType: 'Atlet',
      categoryGroup: 'Veteran',
      subCategory: 'V-65',
    }).map((a) => a.id),
    ['cat-vet65']
  );

  // getTopAthletes excludes Pengurus
  const topIds = getTopAthletes(catTestAthletes, 'standard', 10).map((a) => a.id);
  assert.equal(topIds.includes('cat-pengurus-only'), false);

  // migratePortalData preserves Pengurus + subCategory and upgrades pre-3.2 ath-pengurus-* seeds
  const pre32Cached = {
    ...SEED_PORTAL_DATA,
    version: '3.1',
    athletes: SEED_ATHLETES.map((a) =>
      a.id === 'ath-pengurus-ws1'
        ? { ...a, federationStatus: 'Atlet' as const }
        : a.id === 'ath-01'
          ? { ...a, category: 'Veteran' as const, subCategory: 'V-50' as const }
          : a
    ),
  };
  const migrated32 = migratePortalData(pre32Cached);
  assert.equal(
    migrated32.athletes.find((a) => a.id === 'ath-pengurus-ws1')?.federationStatus,
    'Pengurus'
  );
  const migratedAth01 = migrated32.athletes.find((a) => a.id === 'ath-01');
  assert.equal(migratedAth01?.category, 'Veteran');
  assert.equal(migratedAth01?.subCategory, 'V-50');

  // Renamed cached/Firestore athlete sharing seeded ID must NOT produce duplicate IDs
  const renamedSeedIdData = {
    ...SEED_PORTAL_DATA,
    version: '3.1',
    athletes: SEED_ATHLETES.map((a) =>
      a.id === 'ath-pengurus-ws2'
        ? { ...a, fullName: 'Yurika Febriani Angelia' }
        : a
    ),
  };
  const migratedRenamed = migratePortalData(renamedSeedIdData);
  const ws2Count = migratedRenamed.athletes.filter((a) => a.id === 'ath-pengurus-ws2').length;
  assert.equal(ws2Count, 1);
  assert.equal(
    migratedRenamed.athletes.find((a) => a.id === 'ath-pengurus-ws2')?.federationStatus,
    'Pengurus'
  );
});

test('Changing Pengurus (e.g. Yurika) to Atlet persists across savePortalData and migratePortalData even from v3.1 cloud/local state', () => {
  // Start from legacy v3.1 cloud/local snapshot where Yurika (ath-pengurus-ws2) is Pengurus and Suhandri (ath-04) is Atlet
  const cloudV31: PortalData = {
    ...SEED_PORTAL_DATA,
    version: '3.1',
    athletes: SEED_ATHLETES.map((a) => ({ ...a })),
  };

  // Admin edits Yurika -> Atlet and Suhandri -> Pengurus and saves while base was v3.1
  const editedAthletes = cloudV31.athletes.map((a) => {
    if (a.id === 'ath-pengurus-ws2') {
      return { ...a, federationStatus: 'Atlet' as const, category: 'Senior' as const };
    }
    if (a.id === 'ath-04') {
      return { ...a, federationStatus: 'Pengurus' as const };
    }
    return a;
  });

  const saved = savePortalData({ ...cloudV31, athletes: editedAthletes }, true);
  assert.equal(saved.version, SEED_PORTAL_DATA.version);

  // Subsequent cloud/local migration must keep Yurika as Atlet and Suhandri as Pengurus
  const rehydrated = migratePortalData(saved);
  assert.equal(rehydrated.version, SEED_PORTAL_DATA.version);
  assert.equal(
    rehydrated.athletes.find((a) => a.id === 'ath-pengurus-ws2')?.federationStatus,
    'Atlet'
  );
  assert.equal(
    rehydrated.athletes.find((a) => a.id === 'ath-04')?.federationStatus,
    'Pengurus'
  );
});

test('validatePortalBackup and migratePortalData preserve and sort homePhotos', () => {
  const backupPayload = JSON.stringify({
    ...SEED_PORTAL_DATA,
    homePhotos: [
      {
        id: 'photo-second',
        imageUrl: 'data:image/jpeg;base64,abc',
        caption: 'Foto Kedua',
        order: 1,
        createdAt: '2026-11-29T10:00:00.000Z',
      },
      {
        id: 'hero-main',
        imageUrl: 'data:image/jpeg;base64,xyz',
        caption: 'Foto Utama',
        order: 0,
        createdAt: '2026-11-29T09:00:00.000Z',
      },
      {
        id: 'broken-photo',
        imageUrl: '',
        caption: 'Invalid',
        order: 2,
        createdAt: '2026-11-29T11:00:00.000Z',
      },
    ],
  });

  const validation = validatePortalBackup(backupPayload);
  assert.equal(validation.valid, true);
  assert.equal(validation.data?.homePhotos?.length, 2);

  const migrated = migratePortalData(validation.data!);
  assert.equal(migrated.homePhotos?.length, 2);
  assert.deepEqual(
    migrated.homePhotos?.map((p) => p.id),
    ['hero-main', 'photo-second']
  );
});

test('Deleted seeded and tournament-synced members stay deleted across validatePortalBackup, savePortalData, and migratePortalData', () => {
  const firdausTournament = SEED_TOURNAMENTS.find((t) => t.id === 'trn-kejurkot-2026')!;
  const tournamentWithGuest = {
    ...firdausTournament,
    standings: [
      ...firdausTournament.standings,
      {
        rank: firdausTournament.standings.length + 1,
        title: '',
        name: 'Peserta Turnamen Uji Hapus',
        club: 'Batam Kota',
        points: 1.5,
        buchholz: 10,
        ratingChange: 0,
      },
    ],
  };
  const syncedSeed = syncAthletesFromTournaments(SEED_ATHLETES, [tournamentWithGuest]);
  const participant = syncedSeed.find(
    (a) => normalizeAthleteName(a.fullName) === 'peserta turnamen uji hapus'
  );
  assert.ok(participant, 'Expected synced participant to be generated');

  const seededTarget = SEED_ATHLETES.find((a) => a.id === 'ath-05')!;
  const remainingAthletes = syncedSeed.filter(
    (a) => a.id !== seededTarget.id && a.id !== participant.id
  );
  const deletedPortal: PortalData = {
    ...SEED_PORTAL_DATA,
    tournaments: SEED_TOURNAMENTS.map((t) =>
      t.id === 'trn-kejurkot-2026' ? tournamentWithGuest : t
    ),
    athletes: remainingAthletes,
    deletedAthleteIds: [seededTarget.id, participant.id],
    deletedAthleteNames: [
      normalizeAthleteName(seededTarget.fullName),
      normalizeAthleteName(participant.fullName),
    ],
  };

  const backupJson = JSON.stringify(deletedPortal);
  const validation = validatePortalBackup(backupJson);
  assert.equal(validation.valid, true);
  assert.deepEqual(validation.data?.deletedAthleteIds, [seededTarget.id, participant.id]);

  const saved = savePortalData(validation.data!, true);
  const migrated = migratePortalData(saved);
  assert.equal(
    migrated.athletes.some((a) => a.id === seededTarget.id),
    false,
    'Deleted seeded athlete must not be resurrected by SEED_ATHLETES fallback'
  );
  assert.equal(
    migrated.athletes.some((a) => normalizeAthleteName(a.fullName) === normalizeAthleteName(participant.fullName)),
    false,
    'Deleted tournament participant must not be resurrected by syncAthletesFromTournaments'
  );
});

test('Muhammad Baihaqi and Yurika Fauzia Angelia seed metadata, legacy upgrade, and slug aliases resolve accurately', () => {
  const sekSeed = SEED_ATHLETES.find((a) => a.id === 'ath-pengurus-sek');
  const ws2Seed = SEED_ATHLETES.find((a) => a.id === 'ath-pengurus-ws2');
  assert.equal(sekSeed?.fullName, 'Muhammad Baihaqi');
  assert.equal(ws2Seed?.fullName, 'Yurika Fauzia Angelia');
  assert.equal(ws2Seed?.committeeRole, 'Wakil Sekretaris 2 PERCASI Kota Batam');

  assert.equal(resolveAthleteIdentifierFromSlug('muh-baihaqi', SEED_ATHLETES), 'ath-pengurus-sek');
  assert.equal(resolveAthleteIdentifierFromSlug('muhammad-baihaqi', SEED_ATHLETES), 'ath-pengurus-sek');
  assert.equal(resolveAthleteIdentifierFromSlug('yurika-fauzia-angelia', SEED_ATHLETES), 'ath-pengurus-ws2');
  assert.equal(resolveAthleteIdentifierFromSlug('yurika-f-angelia', SEED_ATHLETES), 'ath-pengurus-ws2');

  const legacyCloudSnapshot: PortalData = {
    ...SEED_PORTAL_DATA,
    athletes: SEED_ATHLETES.map((a) => {
      if (a.id === 'ath-pengurus-sek') return { ...a, fullName: 'Muh Baihaqi' };
      if (a.id === 'ath-pengurus-ws2') {
        return {
          ...a,
          fullName: 'Yurika F. Angelia',
          committeeRole: 'Wakil Sekretaris PERCASI Kota Batam',
        };
      }
      return a;
    }),
  };
  const upgraded = migratePortalData(legacyCloudSnapshot);
  assert.equal(
    upgraded.athletes.find((a) => a.id === 'ath-pengurus-sek')?.fullName,
    'Muhammad Baihaqi'
  );
  assert.equal(
    upgraded.athletes.find((a) => a.id === 'ath-pengurus-ws2')?.fullName,
    'Yurika Fauzia Angelia'
  );
  assert.equal(
    upgraded.athletes.find((a) => a.id === 'ath-pengurus-ws2')?.committeeRole,
    'Wakil Sekretaris 2 PERCASI Kota Batam'
  );
});

test('Tournament export generators produce valid .xlsx, .doc, and .pdf files for standings, single round, and full report', () => {
  const firdaus = SEED_TOURNAMENTS.find((t) => t.id === 'trn-kejurkot-2026')!;
  assert.equal(
    buildTournamentExportFilename(firdaus.name, 'round:1', 'pdf'),
    'firdaus-cup-2026-babak-1.pdf'
  );
  assert.equal(
    buildTournamentExportFilename(firdaus.name, 'standings', 'doc'),
    'firdaus-cup-2026-klasemen-akhir.doc'
  );
  assert.equal(
    buildTournamentExportFilename(firdaus.name, 'full', 'xlsx'),
    'firdaus-cup-2026-laporan-lengkap.xlsx'
  );

  // Excel round 1 & full
  const round1Xlsx = generateTournamentExcelBytes(firdaus, 'round:1', SEED_ATHLETES);
  const wbRound = XLSX.read(round1Xlsx, { type: 'array' });
  assert.deepEqual(wbRound.SheetNames, ['Babak 1']);

  const fullXlsx = generateTournamentExcelBytes(firdaus, 'full', SEED_ATHLETES);
  const wbFull = XLSX.read(fullXlsx, { type: 'array' });
  assert.equal(wbFull.SheetNames[0], 'Peringkat Awal');
  assert.ok(wbFull.SheetNames.includes('Babak 1'));
  assert.equal(wbFull.SheetNames[wbFull.SheetNames.length - 1], 'Klasemen Akhir');

  // Word HTML (.doc)
  const standingsDoc = generateTournamentDocHtml(firdaus, 'standings', SEED_ATHLETES);
  assert.match(standingsDoc, /Klasemen Akhir/);
  assert.match(standingsDoc, /<table[\s>]/);

  const roundDoc = generateTournamentDocHtml(firdaus, 'round:2', SEED_ATHLETES);
  assert.match(roundDoc, /Babak 2/);

  // PDF (%PDF header)
  const pdfStandings = generateTournamentPdfBytes(firdaus, 'standings', SEED_ATHLETES);
  assert.ok(pdfStandings.byteLength > 500);
  const pdfSignature = String.fromCharCode(...pdfStandings.slice(0, 4));
  assert.equal(pdfSignature, '%PDF');

  const pdfRound1 = generateTournamentPdfBytes(firdaus, 'round:1', SEED_ATHLETES);
  assert.equal(String.fromCharCode(...pdfRound1.slice(0, 4)), '%PDF');
});

test('applyParticipantRenamesToPortalData propagates name edits across rounds, standings, initial rankings, and athlete profiles without duplicates', () => {
  const baseData: PortalData = {
    ...SEED_PORTAL_DATA,
    athletes: SEED_ATHLETES.map((a) => ({ ...a })),
    tournaments: SEED_TOURNAMENTS.map((t) => ({
      ...t,
      standings: t.standings.map((s) => ({ ...s })),
      initialRankings: t.initialRankings?.map((r) => ({ ...r })),
      pairings: t.pairings.map((p) => ({ ...p })),
    })),
  };

  const suhandriId = baseData.athletes.find(
    (a) => normalizeAthleteName(a.fullName) === 'suhandri'
  )?.id;
  assert.ok(suhandriId);

  // 1) Rename from Klasemen Akhir -> updates all rounds (1..7), initialRankings, and Athlete record in-place
  const afterStandingsEdit = applyParticipantRenamesToPortalData(baseData, [
    { fromName: 'Suhandri', toName: 'Suhandri M.' },
  ]);
  const firdausAfter1 = afterStandingsEdit.tournaments.find(
    (t) => t.id === 'trn-kejurkot-2026'
  )!;
  assert.equal(
    firdausAfter1.pairings.filter((p) => p.round === 1 && p.whiteName === 'Suhandri M.').length,
    1
  );
  assert.equal(
    firdausAfter1.pairings.filter((p) => p.round === 2 && p.blackName === 'Suhandri M.').length,
    1
  );
  assert.equal(
    firdausAfter1.pairings.some(
      (p) => normalizeAthleteName(p.whiteName) === 'suhandri' || normalizeAthleteName(p.blackName) === 'suhandri'
    ),
    false
  );
  assert.equal(
    firdausAfter1.initialRankings?.find((r) => r.sNo === 4)?.name,
    'Suhandri M.'
  );
  assert.equal(
    afterStandingsEdit.athletes.find((a) => a.id === suhandriId)?.fullName,
    'Suhandri M.'
  );
  // Darwin Cup initialRankings also updated
  const darwinAfter1 = afterStandingsEdit.tournaments.find(
    (t) => t.id === 'trn-darwin-cup-2026'
  )!;
  assert.equal(
    darwinAfter1.initialRankings?.find((r) => r.sNo === 4)?.name,
    'Suhandri M.'
  );

  // 2) Rename from Round 1 -> updates Klasemen Akhir, Round 2..7, initialRankings, and Athlete profile
  const afterRoundEdit = applyParticipantRenamesToPortalData(afterStandingsEdit, [
    { fromName: 'Suhandri M.', toName: 'Suhandri S.Pd.' },
  ]);
  const firdausAfter2 = afterRoundEdit.tournaments.find(
    (t) => t.id === 'trn-kejurkot-2026'
  )!;
  assert.equal(firdausAfter2.standings[0]?.name, 'Suhandri S.Pd.');
  assert.equal(
    firdausAfter2.pairings.some((p) => p.round === 7 && p.whiteName === 'Suhandri S.Pd.'),
    true
  );
  assert.equal(
    afterRoundEdit.athletes.find((a) => a.id === suhandriId)?.fullName,
    'Suhandri S.Pd.'
  );
  const syncedAthletes = syncAthletesFromTournaments(
    afterRoundEdit.athletes,
    afterRoundEdit.tournaments
  );
  assert.equal(
    syncedAthletes.filter((a) => normalizeAthleteName(a.fullName).startsWith('suhandri')).length,
    1
  );

  // 3) Rename onto another existing athlete merges duplicate ath-trn-* profile cleanly
  const withGuest: PortalData = {
    ...afterRoundEdit,
    athletes: [
      ...afterRoundEdit.athletes,
      {
        id: 'ath-trn-pemain-tamu',
        fullName: 'Pemain Tamu',
        title: 'Non-Gelar',
        category: 'Senior',
        gender: 'Putra',
        club: 'Batam',
        district: 'Batam Kota',
        ratings: { standard: 1500, rapid: 1500, blitz: 1500 },
        bio: 'Auto',
        federationStatus: 'Atlet',
        tournamentHistory: [],
      },
    ],
  };
  const mergedResult = applyParticipantRenamesToPortalData(withGuest, [
    { fromName: 'Suhandri S.Pd.', toName: 'Pemain Tamu' },
  ]);
  assert.equal(
    mergedResult.athletes.filter((a) => normalizeAthleteName(a.fullName) === 'pemain tamu').length,
    1
  );
  const surviving = mergedResult.athletes.find(
    (a) => normalizeAthleteName(a.fullName) === 'pemain tamu'
  )!;
  assert.equal(surviving.id, suhandriId);
  assert.equal(surviving.ratings.rapid, 1992);
});

test('Henny Refelita Ginting, Paraden Pakpahan, Isma Yudi, and Fahrizal Tasrifin profiles and legacy migrations resolve accurately', () => {
  // 1) Henny Refelita Ginting
  const hennySeed = SEED_ATHLETES.find((a) => a.id === 'ath-pengurus-wasit3');
  assert.equal(hennySeed?.fullName, 'Henny Refelita Ginting');
  assert.equal(hennySeed?.arbiterTitle, 'WNP');
  assert.equal(
    hennySeed?.committeeRole,
    'Koordinator Bidang Pertandingan dan Wasit PERCASI Kota Batam'
  );
  assert.equal(
    resolveAthleteIdentifierFromSlug('henny-refelita-ginting', SEED_ATHLETES),
    'ath-pengurus-wasit3'
  );
  assert.equal(
    resolveAthleteIdentifierFromSlug('henny-ginting', SEED_ATHLETES),
    'ath-pengurus-wasit3'
  );

  // 2) Paraden Pakpahan profile stays in Keanggotaan without Pertandingan & Wasit committee role
  const paradenSeed = SEED_ATHLETES.find(
    (a) => normalizeAthleteName(a.fullName) === 'paraden pakpahan'
  );
  assert.ok(paradenSeed);
  assert.equal(paradenSeed.arbiterTitle, 'WNM');
  assert.equal(paradenSeed.committeeRole, undefined);
  assert.equal(resolveAthleteCommitteeRole('Paraden Pakpahan'), undefined);

  // 3) Isma Yudi canonical name & committee role
  const ismaSeed = SEED_ATHLETES.find((a) => a.id === 'ath-fc-046');
  assert.equal(ismaSeed?.fullName, 'Isma Yudi');
  assert.equal(
    ismaSeed?.committeeRole,
    'Koordinator Bidang Kajian Pengembangan PERCASI Kota Batam'
  );
  assert.equal(
    resolveAthleteIdentifierFromSlug('isma-yudi', SEED_ATHLETES),
    'ath-fc-046'
  );
  assert.equal(
    resolveAthleteIdentifierFromSlug('ismail-yudi', SEED_ATHLETES),
    'ath-fc-046'
  );

  // 4) Fahrizal Tasrifin unified profile & committee role
  const fahrizalMatches = SEED_ATHLETES.filter((a) =>
    /fahrizal/i.test(a.fullName)
  );
  assert.equal(fahrizalMatches.length, 1);
  assert.equal(fahrizalMatches[0]?.fullName, 'Fahrizal Tasrifin');
  assert.equal(
    fahrizalMatches[0]?.committeeRole,
    'Koordinator Bidang Hubungan Masyarakat & Atlet Disabilitas PERCASI Kota Batam'
  );
  assert.equal(
    resolveAthleteIdentifierFromSlug('fahrizal-tasrifin', SEED_ATHLETES),
    fahrizalMatches[0]?.id
  );
  assert.equal(
    resolveAthleteIdentifierFromSlug('fahrizal', SEED_ATHLETES),
    fahrizalMatches[0]?.id
  );

  // 5) Legacy cloud/local migration upgrades stale names and clears Paraden's removed role
  const legacySnapshot: PortalData = {
    ...SEED_PORTAL_DATA,
    athletes: [
      ...SEED_ATHLETES.map((a) => {
        if (a.id === 'ath-pengurus-wasit3') return { ...a, fullName: 'Henny Ginting' };
        if (a.id === 'ath-fc-046') return { ...a, fullName: 'Ismail Yudi' };
        if (a.id === paradenSeed.id) {
          return {
            ...a,
            committeeRole: 'Koordinator Bidang Pertandingan dan Wasit PERCASI Kota Batam',
          };
        }
        return a;
      }),
      {
        id: 'ath-pengurus-humas',
        fullName: 'Fahrizal',
        title: 'Non-Gelar',
        category: 'Senior Putra',
        gender: 'Putra',
        club: '-',
        city: 'Kota Batam',
        district: 'Batam Kota',
        ratings: { standard: 0, rapid: 0, blitz: 0 },
        bio: 'Legacy',
        federationStatus: 'Pengurus',
        committeeRole: 'Koordinator Bidang Hubungan Masyarakat & Atlet Disabilitas PERCASI Kota Batam',
        tournamentHistory: [],
      },
    ],
    tournaments: SEED_TOURNAMENTS.map((t) =>
      t.id === 'trn-kejurkot-2026'
        ? {
            ...t,
            standings: t.standings.map((s) =>
              s.sNo === 46 ? { ...s, name: 'Ismail Yudi' } : s
            ),
            pairings: t.pairings.map((p) =>
              p.round === 1 && p.board === 46
                ? { ...p, whiteName: 'Ismail Yudi' }
                : p
            ),
          }
        : t
    ),
  };

  const migrated = migratePortalData(legacySnapshot);
  assert.equal(
    migrated.athletes.find((a) => a.id === 'ath-pengurus-wasit3')?.fullName,
    'Henny Refelita Ginting'
  );
  assert.equal(
    migrated.athletes.find((a) => a.id === 'ath-fc-046')?.fullName,
    'Isma Yudi'
  );
  assert.equal(
    migrated.athletes.find((a) => a.id === paradenSeed.id)?.committeeRole,
    undefined
  );
  assert.equal(
    migrated.athletes.some((a) => a.id === 'ath-pengurus-humas'),
    false
  );
  const migratedFahrizal = migrated.athletes.find(
    (a) => a.fullName === 'Fahrizal Tasrifin'
  );
  assert.ok(migratedFahrizal);
  assert.equal(migratedFahrizal.federationStatus, 'Atlet');
  assert.equal(
    migratedFahrizal.committeeRole,
    'Koordinator Bidang Hubungan Masyarakat & Atlet Disabilitas PERCASI Kota Batam'
  );
  const migratedFirdaus = migrated.tournaments.find(
    (t) => t.id === 'trn-kejurkot-2026'
  )!;
  assert.equal(
    migratedFirdaus.standings.find((s) => s.sNo === 46)?.name,
    'Isma Yudi'
  );
  assert.equal(
    migratedFirdaus.pairings.find((p) => p.round === 1 && p.board === 46)?.whiteName,
    'Isma Yudi'
  );
});

test('buildAthleteDetailProfile attaches opponentFinalResult and round/tournament filter helpers work cleanly', () => {
  const suhandri = buildAthleteDetailProfile('Suhandri', SEED_ATHLETES, SEED_TOURNAMENTS);
  const firdausR7 = suhandri.matches.find(
    (m) => m.tournamentId === 'trn-kejurkot-2026' && m.round === 7
  );
  assert.ok(firdausR7);
  assert.equal(normalizeAthleteName(firdausR7.opponentName), 'sahat sitanggang');
  assert.deepEqual(firdausR7.opponentFinalResult, {
    rank: 9,
    totalParticipants: 92,
    pointsDisplay: '5',
    bhDisplay: '32',
  });

  // Charisma Mahadoa Doloksaribu (Firdaus Cup) has WO games in Rounds 3 & 7 and faces Pictor in Round 3
  const charisma = buildAthleteDetailProfile(
    'Charisma Mahadoa Doloksaribu',
    SEED_ATHLETES,
    SEED_TOURNAMENTS
  );
  const firdausR3 = charisma.matches.find((m) => m.round === 3);
  assert.ok(firdausR3);
  assert.equal(normalizeAthleteName(firdausR3.opponentName), 'pictor saut hasiholan');
  assert.ok(firdausR3.opponentFinalResult);
  assert.equal(firdausR3.opponentFinalResult.totalParticipants, 92);

  // Filter options & multi-criteria filtering for Suhandri (Firdaus Cup rounds 1..7)
  const scopedFirdausOptions = getAthleteMatchFilterOptions(
    suhandri.matches,
    'trn-kejurkot-2026'
  );
  assert.deepEqual(scopedFirdausOptions.rounds, [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(scopedFirdausOptions.tournaments.length, 1);

  const r4Firdaus = filterAthleteMatchRecords(suhandri.matches, {
    tournamentId: 'trn-kejurkot-2026',
    round: 4,
    category: 'Hitam',
  });
  assert.equal(r4Firdaus.length, 1);
  assert.equal(r4Firdaus[0]?.round, 4);
  assert.equal(normalizeAthleteName(r4Firdaus[0]!.opponentName), 'rico yuliansyah');
  assert.equal(r4Firdaus[0]?.opponentFinalResult?.rank, 8);

  const woOnly = filterAthleteMatchRecords(charisma.matches, {
    category: 'WO',
    round: 'all',
  });
  assert.deepEqual(
    woOnly.map((m) => m.round),
    [3, 7]
  );

  // Multi-tournament scoping with distinct round counts (e.g. 7 rounds vs 2 rounds)
  const synthMultiMatches = [
    ...suhandri.matches,
    {
      ...suhandri.matches[0]!,
      tournamentId: 'trn-second',
      tournamentName: 'Turnamen Kedua',
      round: 9,
      board: 2,
    },
  ];
  const allOptions = getAthleteMatchFilterOptions(synthMultiMatches, 'all');
  assert.equal(allOptions.tournaments.length, 2);
  assert.deepEqual(allOptions.rounds, [1, 2, 3, 4, 5, 6, 7, 9]);
  assert.equal(
    filterAthleteMatchRecords(synthMultiMatches, {
      tournamentId: 'trn-second',
      round: 9,
    }).length,
    1
  );

  // Unknown/BYE opponent safely yields undefined opponentFinalResult
  const byedAthlete = buildAthleteDetailProfile('Pemain BYE', [], [
    {
      ...SEED_TOURNAMENTS[0]!,
      id: 'trn-synth',
      name: 'Turnamen Uji',
      standings: [],
      pairings: [
        {
          round: 1,
          board: 1,
          whiteName: 'Pemain BYE',
          blackName: 'BYE',
          result: '1F - 0F',
        },
      ],
    },
  ]);
  assert.equal(byedAthlete.matches.length, 1);
  assert.equal(byedAthlete.matches[0]?.opponentFinalResult, undefined);
});

test('Unicode en-dash/em-dash pairing results sum existing & newly uploaded tournament games for matching DB athletes', () => {
  // 1) Result strings with Unicode en-dash ("1 – 0", "0 – 1", "½ – ½", "1F – 0F", "0F – 1F")
  assert.deepEqual(evaluatePairingOutcome('1 – 0', 'Putih'), { outcome: 'Menang', isForfeit: false });
  assert.deepEqual(evaluatePairingOutcome('0 – 1', 'Hitam'), { outcome: 'Menang', isForfeit: false });
  assert.deepEqual(evaluatePairingOutcome('½ – ½', 'Putih'), { outcome: 'Remis', isForfeit: false });
  assert.deepEqual(evaluatePairingOutcome('1F – 0F', 'Putih'), { outcome: 'Menang', isForfeit: true });
  assert.deepEqual(evaluatePairingOutcome('0F – 1F', 'Hitam'), { outcome: 'Menang', isForfeit: true });
  assert.deepEqual(evaluatePairingOutcome('1:0', 'Putih'), { outcome: 'Menang', isForfeit: false });
  assert.equal(normalizePairingResult('0 – 1'), '0 - 1');
  assert.equal(normalizePairingResult('½ – ½'), '½ - ½');

  // 2) Simulate already-uploaded tournament like Junior Chess Tournament - Kategori SMP
  // containing existing DB athlete Adriel Bagasatya Pradana (who played Firdaus Cup 2026 + Darwin Cup 2026)
  // AND William Tristan Christian (with Round 1 vs Bye "1 – 0")
  const adrielBefore = buildAthleteDetailProfile(
    'Adriel Bagasatya Pradana',
    SEED_ATHLETES,
    SEED_TOURNAMENTS
  );
  const smpTournament: Tournament = {
    id: 'trn-smp-test',
    name: 'Junior Chess Tournament - Kategori SMP',
    status: 'Selesai',
    startDate: '29 Nov 2026',
    endDate: '29 Nov 2026',
    venue: 'Batam Center',
    timeControlCategory: 'Catur Cepat',
    timeControlDetail: '15 menit',
    rounds: 2,
    chiefArbiter: 'Wasit Utama',
    organizer: 'PERCASI Kota Batam',
    participantsCount: 4,
    description: '',
    initialRankings: [
      { sNo: 1, name: 'Adriel Bagasatya Pradana', gender: 'Putra', rating: '-', fed: 'INA', clubCity: 'Batam Kota' },
      { sNo: 2, name: 'William Tristan Christian', gender: 'Putra', rating: '-', fed: 'INA', clubCity: 'Batam Kota' },
      { sNo: 3, name: 'Rafa Cendekia Haribawa', gender: 'Putra', rating: '-', fed: 'INA', clubCity: 'Batam Kota' },
    ],
    standings: [
      { rank: 1, sNo: 2, title: 'Non-Gelar', name: 'William Tristan Christian', rating: 0, fed: 'INA', club: '-', points: 2, pointsDisplay: '2', buchholz: 1, bhDisplay: '1', ratingChange: 0 },
      { rank: 2, sNo: 1, title: 'Non-Gelar', name: 'Adriel Bagasatya Pradana', rating: 0, fed: 'INA', club: '-', points: 1, pointsDisplay: '1', buchholz: 2, bhDisplay: '2', ratingChange: 0 },
      { rank: 3, sNo: 3, title: 'Non-Gelar', name: 'Rafa Cendekia Haribawa', rating: 0, fed: 'INA', club: '-', points: 0, pointsDisplay: '0', buchholz: 2, bhDisplay: '2', ratingChange: 0 },
    ],
    pairings: [
      { round: 1, board: 1, whiteSeed: 1, whiteName: 'Adriel Bagasatya Pradana', result: '1 – 0', blackSeed: 3, blackName: 'Rafa Cendekia Haribawa' },
      { round: 1, board: 2, whiteSeed: 2, whiteName: 'William Tristan Christian', result: '1 – 0', blackName: 'Bye' },
      { round: 2, board: 1, whiteSeed: 2, whiteName: 'William Tristan Christian', result: '1 – 0', blackSeed: 1, blackName: 'Adriel Bagasatya Pradana' },
    ],
  };

  const withSmp = [smpTournament, ...SEED_TOURNAMENTS];
  const adrielAfter = buildAthleteDetailProfile('Adriel Bagasatya Pradana', SEED_ATHLETES, withSmp);
  assert.equal(adrielAfter.totalStats.games, adrielBefore.totalStats.games + 2);
  assert.equal(
    adrielAfter.matches.filter((m) => m.tournamentId === 'trn-smp-test').length,
    2,
    'Riwayat Pertandingan per Babak must include newly uploaded tournament matches'
  );

  // William Tristan Christian had 1 Bye (tanpa lawan) and 1 played match in SMP
  const williamBefore = buildAthleteDetailProfile('William Tristan Christian', SEED_ATHLETES, SEED_TOURNAMENTS);
  const williamAfter = buildAthleteDetailProfile('William Tristan Christian', SEED_ATHLETES, withSmp);
  assert.equal(williamAfter.totalStats.games, williamBefore.totalStats.games + 1);
  assert.equal(williamAfter.walkoverStats.wins, williamBefore.walkoverStats.wins);
  assert.equal(williamAfter.walkoverStats.total, williamBefore.walkoverStats.total);
  assert.equal(williamAfter.byeStats.wins, williamBefore.byeStats.wins + 1);
  assert.equal(williamAfter.byeStats.total, williamBefore.byeStats.total + 1);
  assert.equal(
    williamAfter.scheduledGames,
    williamAfter.totalStats.games + williamAfter.walkoverStats.total + williamAfter.byeStats.total
  );
  assert.equal(
    williamAfter.matches.filter((m) => m.tournamentId === 'trn-smp-test').length,
    2
  );
  assert.equal(
    filterAthleteMatchRecords(williamAfter.matches, { tournamentId: 'trn-smp-test', category: 'BYE' }).length,
    1
  );
  assert.equal(
    filterAthleteMatchRecords(williamAfter.matches, { tournamentId: 'trn-smp-test', category: 'WO' }).length,
    0
  );

  // 3) 3-sheet Excel upload with en-dash results & City/Subdistrict initial rankings parses and syncs without duplicating existing athletes
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ['Babak', 'Meja', 'S.No. Putih', 'Putih', 'Poin Putih', 'Hasil', 'Poin Hitam', 'Hitam', 'S.No. Hitam'],
      [1, 1, 1, 'Adriel Bagasatya Pradana', '0', '*', '0', 'Rafa Cendekia Haribawa', 2],
    ]),
    'Pairing Babak'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ['Babak', 'Meja', 'S.No. Putih', 'Putih', 'Poin Putih', 'Hasil', 'Poin Hitam', 'Hitam', 'S.No. Hitam'],
      [1, 1, 1, 'Adriel Bagasatya Pradana', '1', '1 – 0', '0', 'Rafa Cendekia Haribawa', 2],
    ]),
    'Hasil Babak'
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([
      ['Rank', 'S. No.', 'Name', 'Rating', 'FED', 'Club', 'Pts.', 'Res', 'BH', 'SB', 'PS', 'Rating +/-'],
      [1, 1, 'Adriel Bagasatya Pradana', 0, 'INA', '-', '1', 0, 0, '0', '1', 0],
      [2, 2, 'Rafa Cendekia Haribawa', 0, 'INA', '-', '0', 0, 1, '0', '0', 0],
    ]),
    'Klasemen Akhir'
  );
  const uploadBytes = new Uint8Array(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer);
  const parsedUpload = parseThreeSheetTournamentExcelBuffer(uploadBytes);
  assert.equal(parsedUpload.errors.length, 0);
  assert.equal(parsedUpload.pairings[0]?.result, '1 - 0');

  const uploadedTrn: Tournament = {
    ...smpTournament,
    id: 'trn-upload-new',
    name: 'Turnamen Upload Baru',
    standings: parsedUpload.standings,
    pairings: parsedUpload.pairings,
  };
  const synced = syncAthletesFromTournaments(SEED_ATHLETES, [uploadedTrn]);
  assert.equal(synced.length, SEED_ATHLETES.length);
  const adrielUploaded = buildAthleteDetailProfile('Adriel Bagasatya Pradana', synced, [uploadedTrn, ...SEED_TOURNAMENTS]);
  assert.equal(adrielUploaded.totalStats.games, adrielBefore.totalStats.games + 1);
  assert.ok(adrielUploaded.matches.some((m) => m.tournamentId === 'trn-upload-new'));

  // 4) City/Subdistrict column in Peringkat Awal Excel parses cleanly
  const initRes = parseInitialRankingsExcelBuffer(
    new Uint8Array(
      XLSX.write(
        {
          SheetNames: ['Peringkat Awal'],
          Sheets: {
            'Peringkat Awal': XLSX.utils.aoa_to_sheet([
              ['S. No.', 'Name', 'Gender', 'Rating', 'FED', 'City/Subdistrict'],
              [1, 'Adriel Bagasatya Pradana', 'Putra', 1800, 'INA', 'Batam Kota'],
            ]),
          },
        },
        { bookType: 'xlsx', type: 'array' }
      ) as ArrayBuffer
    )
  );
  assert.equal(initRes.errors.length, 0);
  assert.equal(initRes.entries[0]?.clubCity, 'Batam Kota');
});

test('buildAthleteDetailProfile prevents cross-player seed collision and includes participated tournaments without final standings in standingsRecords', () => {
  // 1) Azka Abqori Sofendra is #32 in FIRDAUS_CUP_INITIAL_RANKINGS while Dendra Sitohang is #32 in Firdaus Cup pairings/standings.
  //    Azka must NOT falsely receive Dendra Sitohang's Firdaus Cup matches, AND Firdaus Cup 2026 must still appear in Azka's standingsRecords.
  const azka = buildAthleteDetailProfile('Azka Abqori Sofendra', SEED_ATHLETES, SEED_TOURNAMENTS);
  assert.equal(
    azka.matches.some((m) => m.tournamentId === 'trn-kejurkot-2026'),
    false,
    'Azka must not inherit Dendra Sitohang Firdaus Cup pairings via sNo 32 collision'
  );
  const azkaFirdausArchive = azka.standingsRecords.find(
    (r) => r.tournamentId === 'trn-kejurkot-2026'
  );
  assert.ok(azkaFirdausArchive, 'Firdaus Cup 2026 must appear in Azka standingsRecords');
  assert.equal(azkaFirdausArchive.rank, undefined);
  assert.equal(azkaFirdausArchive.statusLabel, 'No. Awal #32');
  assert.equal(azkaFirdausArchive.pointsDisplay, '-');

  const azkaDarwinArchive = azka.standingsRecords.find(
    (r) => r.tournamentId === 'trn-darwin-cup-2026'
  );
  assert.ok(azkaDarwinArchive);
  assert.equal(azkaDarwinArchive.rank, 49);

  // 2) Participant who played pairings without a standings row appears in standingsRecords with computed points
  const ongoingTourney: Tournament = {
    ...SEED_TOURNAMENTS[0]!,
    id: 'trn-ongoing-sync',
    name: 'Turnamen Berlangsung Test',
    status: 'Sedang Berlangsung',
    participantsCount: 24,
    standings: [],
    initialRankings: [
      { sNo: 4, name: 'Suhandri', rating: 1992, fed: 'INA', clubCity: 'Sagulung' },
      { sNo: 10, name: 'Dedi Saputra', rating: '-', fed: 'INA', clubCity: 'Batu Aji' },
    ],
    pairings: [
      {
        round: 1,
        board: 4,
        whiteSeed: 4,
        whiteName: 'Suhandri',
        whitePoints: 1,
        result: '1 - 0',
        blackPoints: 0,
        blackName: 'Lawan Satu',
        blackSeed: 12,
      },
      {
        round: 2,
        board: 3,
        whiteSeed: 8,
        whiteName: 'Lawan Dua',
        whitePoints: 1.5,
        result: '½ - ½',
        blackPoints: 1.5,
        blackName: 'Suhandri',
        blackSeed: 4,
      },
    ],
  };

  const suhandriOngoing = buildAthleteDetailProfile('Suhandri', SEED_ATHLETES, [ongoingTourney]);
  assert.equal(suhandriOngoing.standingsRecords.length, 1);
  assert.equal(suhandriOngoing.standingsRecords[0]?.tournamentId, 'trn-ongoing-sync');
  assert.equal(suhandriOngoing.standingsRecords[0]?.statusLabel, 'Berlangsung');
  assert.equal(suhandriOngoing.standingsRecords[0]?.pointsDisplay, '1½');
  assert.equal(suhandriOngoing.standingsRecords[0]?.totalParticipants, 24);
});

test('Club/Subdistrict headers are supported by standings/initial parsers and used in exports', () => {
  const standingsCsv = [
    'Rank,S. No.,Name,Rating,FED,Club/Subdistrict,Pts.,Res,BH,SB,PS,Rating +/-',
    '1,1,Suhandri,1992,INA,Sagulung,5,0,24,"18,5",20,+5',
  ].join('\n');
  const parsedStandings = parseStandingsCsv(standingsCsv);
  assert.equal(parsedStandings.errors.length, 0);
  assert.equal(parsedStandings.standings[0]?.club, 'Sagulung');

  const initExcel = XLSX.write(
    {
      SheetNames: ['Peringkat Awal'],
      Sheets: {
        'Peringkat Awal': XLSX.utils.aoa_to_sheet([
          ['S. No.', 'Name', 'Gender', 'Rating', 'FED', 'Club/Subdistrict'],
          [1, 'Suhandri', 'Putra', 1992, 'INA', 'SSC'],
        ]),
      },
    },
    { bookType: 'xlsx', type: 'array' }
  ) as ArrayBuffer;
  const parsedInit = parseInitialRankingsExcelBuffer(initExcel);
  assert.equal(parsedInit.errors.length, 0);
  assert.equal(parsedInit.entries[0]?.clubCity, 'SSC');

  const firdaus = SEED_TOURNAMENTS.find((t) => t.id === 'trn-kejurkot-2026')!;
  const darwin = SEED_TOURNAMENTS.find((t) => t.id === 'trn-darwin-cup-2026')!;
  const firdausInitExport = buildInitialRankExportSection(firdaus, SEED_ATHLETES);
  assert.equal(
    firdausInitExport.headers[firdausInitExport.headers.length - 1],
    'Club/Subdistrict'
  );
  const darwinStandingsExport = buildStandingsExportSection(darwin, SEED_ATHLETES);
  assert.ok(darwinStandingsExport.headers.includes('Club/Subdistrict'));
  const firdausStandingsExport = buildStandingsExportSection(firdaus, SEED_ATHLETES);
  assert.equal(
    firdausStandingsExport.headers[firdausStandingsExport.headers.indexOf('FED') + 1],
    'Club/Subdistrict'
  );
  const noClubStandingsTrn: Tournament = {
    ...darwin,
    id: 'trn-smp-cols',
    name: 'Junior Chess Tournament - Kategori SMP',
    standings: [
      {
        rank: 1,
        sNo: 37,
        title: 'Non-Gelar',
        name: 'William Tristan Christian',
        club: '-',
        rating: 0,
        fed: 'INA',
        points: 6.5,
        pointsDisplay: '6½',
        res: 0,
        buchholz: 28,
        bhDisplay: '28',
        sb: '22.25',
        ps: '25',
        ratingChange: 0,
      },
    ],
  };
  const smpExport = buildStandingsExportSection(noClubStandingsTrn, SEED_ATHLETES);
  const fedIdx = smpExport.headers.indexOf('FED');
  assert.equal(smpExport.headers[fedIdx + 1], 'Club/Subdistrict');
  assert.equal(smpExport.headers[fedIdx + 2], 'Pts.');
});

test('sortTournamentsByDateDesc and filterTournaments automatically sort tournaments newest first', () => {
  assert.ok(
    parseTournamentDateTimestamp('28 November 2026') >
      parseTournamentDateTimestamp('18 September 2026')
  );
  assert.ok(
    parseTournamentDateTimestamp('18 September 2026') >
      parseTournamentDateTimestamp('5 Juli 2026')
  );
  assert.ok(
    parseTournamentDateTimestamp('10/01/2027') >
      parseTournamentDateTimestamp('2026-12-15')
  );

  const firdaus = SEED_TOURNAMENTS.find((t) => t.id === 'trn-kejurkot-2026')!;
  const darwin = SEED_TOURNAMENTS.find((t) => t.id === 'trn-darwin-cup-2026')!;
  const unordered: Tournament[] = [
    { ...firdaus, startDate: '5 Juli 2026', endDate: '5 Juli 2026' },
    {
      ...firdaus,
      id: 'trn-smp',
      name: 'Junior Chess Tournament - Kategori SMP',
      startDate: '18 September 2026',
      endDate: '18 September 2026',
    },
    { ...darwin, startDate: '28 November 2026', endDate: '29 November 2026' },
    {
      ...firdaus,
      id: 'trn-jan-2027',
      name: 'Open Turnamen Januari 2027',
      startDate: '12 Januari 2027',
      endDate: '12 Januari 2027',
    },
  ];

  const sorted = sortTournamentsByDateDesc(unordered);
  assert.deepEqual(
    sorted.map((t) => t.id),
    ['trn-jan-2027', 'trn-darwin-cup-2026', 'trn-smp', 'trn-kejurkot-2026']
  );

  const filtered = filterTournaments(unordered, '', 'Semua');
  assert.deepEqual(
    filtered.map((t) => t.id),
    ['trn-jan-2027', 'trn-darwin-cup-2026', 'trn-smp', 'trn-kejurkot-2026']
  );
});

test('isFirestoreQuotaError identifies resource-exhausted codes and daily read unit quota messages accurately', () => {
  assert.equal(isFirestoreQuotaError({ code: 'resource-exhausted' }), true);
  assert.equal(
    isFirestoreQuotaError(
      new Error(
        'Quota limit exceeded. Cause - Quota exceeded for quota metric Free daily read units per project (free tier database).'
      )
    ),
    true
  );
  assert.equal(isFirestoreQuotaError(new Error('resource-exhausted: too many reads')), true);
  assert.equal(isFirestoreQuotaError({ code: 'permission-denied', message: 'Missing permissions' }), false);
  assert.equal(isFirestoreQuotaError(new Error('network offline')), false);
});

test('Cloud-synced snapshots (including legacy localEdited=false metadata) survive older published portal-data.json fallback during Firestore quota exhaustion', () => {
  const store = new Map<string, string>();
  const prevWindow = (globalThis as { window?: unknown }).window;

  (globalThis as { window?: unknown }).window = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
    },
  };

  try {
    const olderPublished: PortalData = {
      ...SEED_PORTAL_DATA,
      updatedAt: '2026-12-01T13:26:26.109Z',
      homePhotos: [
        {
          id: 'old-photo',
          imageUrl: 'data:image/jpeg;base64,old',
          caption: 'Old Photo',
          order: 0,
          createdAt: '2026-12-01T12:45:00.000Z',
        },
      ],
    };

    const newerCloudSnapshot: PortalData = {
      ...SEED_PORTAL_DATA,
      updatedAt: '2026-12-03T07:30:00.000Z',
      tournaments: [
        ...SEED_PORTAL_DATA.tournaments,
        {
          ...SEED_PORTAL_DATA.tournaments[0]!,
          id: 'trn-smp-2026',
          name: 'Junior Chess Tournament - Kategori SMP',
          startDate: '2 Desember 2026',
          endDate: '2 Desember 2026',
        },
      ],
      homePhotos: [
        {
          id: 'darwin-photo-new',
          imageUrl: 'data:image/jpeg;base64,darwinnew',
          caption: 'Darwin Cup 2026 Terbaru',
          order: 0,
          createdAt: '2026-12-03T07:25:00.000Z',
        },
      ],
    };

    // Simulate cloud snapshot saved via savePortalData(..., false)
    savePortalData(newerCloudSnapshot, false);
    const snap = readLocalPortalSnapshot();
    assert.equal(snap.cloudSynced, true);
    assert.equal(snap.localEdited, false);

    const authoritative = pickAuthoritativePortalData({
      seedData: SEED_PORTAL_DATA,
      publishedData: olderPublished,
      localData: snap.data,
      localEdited: snap.localEdited,
      cloudSynced: snap.cloudSynced,
      migrate: migratePortalData,
    });
    assert.ok(
      authoritative.tournaments.some(
        (t) => t.name === 'Junior Chess Tournament - Kategori SMP'
      )
    );
    assert.equal(authoritative.homePhotos?.[0]?.id, 'darwin-photo-new');

    // Simulate legacy browser STORAGE_META_KEY written BEFORE cloudSynced field existed
    store.set(
      'percasi_batam_portal_meta_v3',
      JSON.stringify({
        localEdited: false,
        updatedAt: '2026-12-03T07:30:00.000Z',
      })
    );
    const legacyRecovered = readLocalPortalSnapshot();
    assert.equal(legacyRecovered.cloudSynced, true);
    const reloaded = loadPortalData();
    assert.ok(
      reloaded.tournaments.some(
        (t) => t.name === 'Junior Chess Tournament - Kategori SMP'
      )
    );
    assert.equal(reloaded.homePhotos?.[0]?.caption, 'Darwin Cup 2026 Terbaru');
  } finally {
    if (prevWindow === undefined) {
      delete (globalThis as { window?: unknown }).window;
    } else {
      (globalThis as { window?: unknown }).window = prevWindow;
    }
  }
});

test('migratePortalData merges Denis/Dennis Liu and all cross-tournament spelling variants while buildAthleteDetailProfile aggregates games and round history across tournaments', () => {
  const firdausSeed = SEED_TOURNAMENTS.find((t) => t.id === 'trn-kejurkot-2026')!;
  const darwinSeed = SEED_TOURNAMENTS.find((t) => t.id === 'trn-darwin-cup-2026')!;

  const liveCloudDarwinWithPairings: Tournament = {
    ...darwinSeed,
    pairings: [
      { round: 1, board: 42, whiteSeed: 42, whiteName: 'Dennis Liu', whitePoints: 0, result: '1 - 0', blackPoints: 0, blackName: 'Lawan DC 1', blackSeed: 120 },
      { round: 2, board: 10, whiteSeed: 5, whiteName: 'Tony Chandra', whitePoints: 1, result: '0 - 1', blackPoints: 1, blackName: 'Dennis Liu', blackSeed: 42 },
      { round: 3, board: 8, whiteSeed: 42, whiteName: 'Dennis Liu', whitePoints: 2, result: '½ - ½', blackPoints: 2, blackName: 'Michael Yohannes', blackSeed: 92 },
      { round: 4, board: 12, whiteSeed: 72, whiteName: 'Iryandi', whitePoints: 2, result: '0 - 1', blackPoints: 2.5, blackName: 'Dennis Liu', blackSeed: 42 },
      { round: 5, board: 9, whiteSeed: 42, whiteName: 'Dennis Liu', whitePoints: 3.5, result: '1 - 0', blackPoints: 3, blackName: 'Ridho Kurniawan', blackSeed: 117 },
      { round: 6, board: 7, whiteSeed: 42, whiteName: 'Dennis Liu', whitePoints: 4.5, result: '1 - 0', blackPoints: 4.5, blackName: 'Rizky Ritonga', blackSeed: 118 },
      { round: 7, board: 5, whiteSeed: 76, whiteName: 'Jepriansyah', whitePoints: 5, result: '0 - 1', blackPoints: 5.5, blackName: 'Dennis Liu', blackSeed: 42 },
      { round: 8, board: 6, whiteSeed: 42, whiteName: 'Dennis Liu', whitePoints: 6.5, result: '1 - 0', blackPoints: 6, blackName: 'Muhammad Fatih Alkautsar Hamonan', blackSeed: 97 },
      { round: 9, board: 7, whiteSeed: 144, whiteName: 'Yan Vitra', whitePoints: 6.5, result: '1 - 0', blackPoints: 7.5, blackName: 'Dennis Liu', blackSeed: 42 },
      { round: 9, board: 20, whiteSeed: 39, whiteName: 'Tony Chandra', whitePoints: 5, result: '1 - 0', blackPoints: 5, blackName: 'Dr. Zamila Asrul', blackSeed: 43 },
    ],
    standings: darwinSeed.standings.map((s) => {
      if (s.sNo === 42) return { ...s, rank: 8, name: 'Dennis Liu', club: 'Pokemonster' };
      if (s.name === 'Toni Candra') return { ...s, sNo: 39, name: 'Tony Chandra' };
      return s;
    }),
  };

  // Simulate legacy live Cloud Firestore portal data containing duplicate athlete records for variant spellings
  const dirtyAthletes: Athlete[] = [
    ...SEED_ATHLETES,
    {
      id: 'ath-darwin-cup-202-p1-42b-42',
      fullName: 'Dennis Liu',
      title: 'Non-Gelar',
      category: 'Senior Putra',
      gender: 'Putra',
      club: '-',
      city: 'Kota Batam',
      district: 'Batam Kota',
      ratings: { standard: 0, rapid: 0, blitz: 0 },
      bio: 'Peserta Darwin Cup 2026',
      federationStatus: 'Atlet',
      tournamentHistory: [],
    },
    {
      id: 'ath-darwin-cup-202-p6-7w-377',
      fullName: 'Denis Liu',
      title: 'Non-Gelar',
      category: 'Junior U-18',
      gender: 'Putra',
      club: 'Pokemonster Chess Club',
      city: 'Kota Batam',
      district: 'Batam Kota',
      ratings: { standard: 0, rapid: 0, blitz: 0 },
      bio: 'Peserta Darwin Cup 2026',
      federationStatus: 'Atlet',
      tournamentHistory: [],
    },
    {
      id: 'ath-fc-013',
      fullName: 'Maetimbul',
      title: 'Non-Gelar',
      category: 'Senior Putra',
      gender: 'Putra',
      club: '-',
      city: 'Kota Batam',
      district: 'Batam Kota',
      ratings: { standard: 1750, rapid: 1750, blitz: 1750 },
      bio: 'Peserta Firdaus Cup 2026',
      federationStatus: 'Atlet',
      tournamentHistory: [],
    },
    {
      id: 'ath-darwin-cup-202-ir-043',
      fullName: 'Dr. Zamila Asrul',
      title: 'Non-Gelar',
      category: 'Senior Putra',
      gender: 'Putra',
      club: '-',
      city: 'Kota Batam',
      district: 'Batam Kota',
      ratings: { standard: 0, rapid: 0, blitz: 0 },
      bio: 'Peserta Darwin Cup 2026',
      federationStatus: 'Atlet',
      tournamentHistory: [],
    },
  ];

  const migrated = migratePortalData({
    ...SEED_PORTAL_DATA,
    athletes: dirtyAthletes,
    tournaments: [liveCloudDarwinWithPairings, firdausSeed],
  });

  // 1) Denis Liu & Dennis Liu merged into ONE canonical record preserving richest club metadata
  const denisMatches = migrated.athletes.filter((a) =>
    areAthleteNamesEquivalent(a.fullName, 'Denis Liu')
  );
  assert.equal(denisMatches.length, 1);
  assert.equal(denisMatches[0]?.fullName, 'Denis Liu');
  assert.equal(denisMatches[0]?.club, 'Pokemonster Chess Club');

  // 2) Mae Timbul (Pengurus) & Maetimbul (1750 rating) merged preserving ath-pengurus-sar3 + rating 1750
  const maeMatches = migrated.athletes.filter((a) =>
    areAthleteNamesEquivalent(a.fullName, 'Mae Timbul')
  );
  assert.equal(maeMatches.length, 1);
  assert.equal(maeMatches[0]?.id, 'ath-pengurus-sar3');
  assert.equal(maeMatches[0]?.federationStatus, 'Pengurus');
  assert.equal(maeMatches[0]?.ratings.standard, 1750);

  // 3) Dr. Zamila Asrul & Zamila Asrul merged cleanly into ONE record
  const zamilaMatches = migrated.athletes.filter((a) =>
    areAthleteNamesEquivalent(a.fullName, 'Zamila Asrul')
  );
  assert.equal(zamilaMatches.length, 1);

  // 4) Denis Liu profile (via id, 'Denis Liu', OR 'Dennis Liu') aggregates Firdaus (7) + Darwin (9) = 16 games
  const denisProfile = buildAthleteDetailProfile(
    'Denis Liu',
    migrated.athletes,
    migrated.tournaments
  );
  const dennisAliasProfile = buildAthleteDetailProfile(
    'Dennis Liu',
    migrated.athletes,
    migrated.tournaments
  );
  assert.equal(denisProfile.fullName, 'Denis Liu');
  assert.equal(dennisAliasProfile.fullName, 'Denis Liu');
  assert.equal(denisProfile.scheduledGames, 16);
  assert.equal(
    denisProfile.matches.filter((m) => m.tournamentId === 'trn-kejurkot-2026').length,
    7
  );
  assert.equal(
    denisProfile.matches.filter((m) => m.tournamentId === 'trn-darwin-cup-2026').length,
    9
  );
  assert.equal(
    resolveAthleteIdentifierFromSlug('dennis-liu', migrated.athletes),
    denisProfile.registeredAthlete?.id
  );
  assert.equal(
    resolveAthleteIdentifierFromSlug('denis-liu', migrated.athletes),
    denisProfile.registeredAthlete?.id
  );

  // 5) Other cross-tournament variant pairs aggregate games from BOTH Firdaus Cup & Darwin Cup
  const pairChecks: [string, string, number][] = [
    ['Toni Candra', 'Tony Chandra', 2],
    ['Iryandi', 'Iriandi', 8],
    ['Michael Yohannes', 'Michael Yohanes', 8],
    ['Ridho Kurniawan', 'Rido Kurniawan', 8],
    ['Rizky Ritonga', 'Rizki Ritonga', 8],
    ['Jepriansyah', 'Jepriasyah', 8],
    ['Muhammad Fatih Alkautsar Hamonangan', 'Muhammad Fatih Alkautsar Hamonan', 8],
    ['Yan Vitra', 'Yan Fitra', 8],
  ];
  pairChecks.forEach(([canonical, variant, expectedMatches]) => {
    const profileA = buildAthleteDetailProfile(canonical, migrated.athletes, migrated.tournaments);
    const profileB = buildAthleteDetailProfile(variant, migrated.athletes, migrated.tournaments);
    assert.equal(
      profileA.matches.length,
      expectedMatches,
      `Expected ${expectedMatches} combined matches for ${canonical} / ${variant}, got ${profileA.matches.length}`
    );
    assert.equal(profileB.matches.length, profileA.matches.length);
    assert.ok(
      profileA.matches.some((m) => m.tournamentId === 'trn-darwin-cup-2026'),
      `Expected Darwin Cup match history for ${canonical}`
    );
  });

  // Mae Timbul includes all 7 Firdaus Cup matches played under 'Maetimbul'
  const maeProfile = buildAthleteDetailProfile(
    'ath-pengurus-sar3',
    migrated.athletes,
    migrated.tournaments
  );
  assert.equal(maeProfile.scheduledGames, 7);
  assert.equal(maeProfile.matches.length, 7);
});

test('General phonetic folding and fuzzy equivalence handle unseen future tournament uploads while blocking false-positive merges', () => {
  assert.equal(foldAthleteNamePhonetic('Dennis Liu'), 'denis liu');
  assert.equal(foldAthleteNamePhonetic('Dr. Ahmad Taufiq Hidayyat'), 'ahmad taufik hidaiat');
  assert.equal(
    areAthleteNamesEquivalent('Ahmad Taufiq Hidayat', 'Ahmad Taufik Hidayyat'),
    true
  );
  assert.equal(
    areAthleteNamesEquivalent('Ahmad Taufiq Hidayat', 'Dr. Ahmad Taufiq Hidayat'),
    true
  );

  // Unseen existing DB athlete with future Excel tournament spelling variant
  const existingDbAthlete: Athlete = {
    id: 'ath-custom-taufiq',
    fullName: 'Ahmad Taufiq Hidayat',
    title: 'Non-Gelar',
    category: 'Senior Putra',
    gender: 'Putra',
    club: 'KOCAK',
    city: 'Kota Batam',
    district: 'Batam Kota',
    ratings: { standard: 1850, rapid: 1850, blitz: 1850 },
    bio: 'Atlet',
    federationStatus: 'Atlet',
    tournamentHistory: [],
  };

  const futureUploadedTournament: Tournament = {
    id: 'trn-walikota-future',
    name: 'Turnamen Masa Depan 2027',
    status: 'Selesai',
    startDate: '10 Jan 2027',
    endDate: '11 Jan 2027',
    venue: 'Batam Center',
    timeControlCategory: 'Catur Cepat',
    timeControlDetail: '15 menit',
    rounds: 2,
    chiefArbiter: 'Wasit',
    organizer: 'PERCASI Kota Batam',
    participantsCount: 2,
    description: '',
    initialRankings: [
      { sNo: 1, name: 'Dr. Ahmad Taufik Hidayyat', gender: 'Putra', rating: 1850, fed: 'INA', clubCity: 'KOCAK' },
    ],
    standings: [
      { rank: 1, sNo: 1, title: 'Non-Gelar', name: 'Ahmad Taufik Hidayyat', rating: 1850, fed: 'INA', club: 'KOCAK', points: 2, buchholz: 1, ratingChange: 0 },
    ],
    pairings: [
      { round: 1, board: 1, whiteSeed: 1, whiteName: 'Ahmad Taufik Hidayyat', result: '1 - 0', blackSeed: 2, blackName: 'Lawan Masa Depan' },
      { round: 2, board: 1, whiteSeed: 2, whiteName: 'Lawan Masa Depan', result: '0 - 1', blackSeed: 1, blackName: 'Dr. Ahmad Taufiq Hidayat' },
    ],
  };

  const synced = syncAthletesFromTournaments([existingDbAthlete], [futureUploadedTournament]);
  assert.equal(
    synced.filter((a) => /taufi[qk]/i.test(a.fullName)).length,
    1,
    'Future upload spelling variation must not duplicate existing DB athlete'
  );
  assert.equal(synced.length, 2, 'Only new opponent Lawan Masa Depan should be added');

  const profile = buildAthleteDetailProfile(
    'Ahmad Taufiq Hidayat',
    synced,
    [futureUploadedTournament]
  );
  assert.equal(profile.scheduledGames, 2);
  assert.equal(profile.matches.length, 2);
  assert.equal(profile.standingsRecords.length, 1);

  // Strict negative guards against false positives
  const falsePositivePairs: [string, string][] = [
    ['Hakimi', 'Zaimi'],
    ['Muchrizal', 'Fachrizal'],
    ['Afizal', 'Aprizal'],
    ['Efendi Harahap', 'Ahmad Effendi Harahap'],
    ['Franki S.', 'Franky Simanjuntak'],
    ['Jack', 'Jack Mamba'],
    ['Azka Abqori Sofendra', 'Dendra Sitohang'],
    ['David Simamora', 'Tony Chandra'],
    ['Andi Putra', 'Andi Putri'],
    ['Muhammad Abdullah', 'Muhammad Abdullah Hakim'],
  ];
  falsePositivePairs.forEach(([a, b]) => {
    assert.equal(
      areAthleteNamesEquivalent(a, b),
      false,
      `Distinct players "${a}" and "${b}" must NOT be merged`
    );
    assert.equal(
      areNamesSimilarForSameTournamentSeed(a, b),
      false,
      `Distinct players "${a}" and "${b}" must NOT match by same-tournament seed fallback`
    );
  });
});

test('Renaming seeded or alias-mapped athletes (e.g. Bharata Dharma Surya -> Bharata Surya Dharma, Denis Liu -> Dennis Liu) persists across savePortalData and migratePortalData', () => {
  const bharataSeed = SEED_ATHLETES.find(
    (a) => normalizeAthleteName(a.fullName) === 'bharata surya dharma'
  );
  assert.ok(bharataSeed);
  assert.equal(bharataSeed.fullName, 'Bharata Dharma Surya');

  const denisSeed = SEED_ATHLETES.find(
    (a) => normalizeAthleteName(a.fullName) === 'denis liu'
  );
  assert.ok(denisSeed);

  const hasanSeed = SEED_ATHLETES.find(
    (a) => normalizeAthleteName(a.fullName) === 'ahmad hasan'
  );
  assert.ok(hasanSeed);

  const editedBase: PortalData = {
    ...SEED_PORTAL_DATA,
    athletes: SEED_ATHLETES.map((a) => {
      if (a.id === bharataSeed.id) return { ...a, fullName: 'Bharata Surya Dharma' };
      if (a.id === denisSeed.id) return { ...a, fullName: 'Dennis Liu' };
      if (a.id === hasanSeed.id) return { ...a, fullName: 'Ahmad Hasanuddin' };
      return a;
    }),
  };

  const propagated = applyParticipantRenamesToPortalData(editedBase, [
    { fromName: 'Bharata Dharma Surya', toName: 'Bharata Surya Dharma' },
    { fromName: 'Denis Liu', toName: 'Dennis Liu' },
    { fromName: 'Ahmad Hasan', toName: 'Ahmad Hasanuddin' },
  ]);
  const saved = savePortalData(propagated, true);
  const rehydrated = migratePortalData(saved);

  // 1) Bharata Surya Dharma persists (no revert, no duplicate)
  const bharataMatches = rehydrated.athletes.filter((a) =>
    areAthleteNamesEquivalent(a.fullName, 'Bharata Surya Dharma')
  );
  assert.equal(bharataMatches.length, 1);
  assert.equal(bharataMatches[0]?.id, bharataSeed.id);
  assert.equal(bharataMatches[0]?.fullName, 'Bharata Surya Dharma');

  const bharataProfile = buildAthleteDetailProfile(
    bharataSeed.id,
    rehydrated.athletes,
    rehydrated.tournaments
  );
  assert.equal(bharataProfile.fullName, 'Bharata Surya Dharma');
  assert.equal(bharataProfile.matches.length, 7);
  assert.equal(bharataProfile.standingsRecords.length, 2);
  assert.equal(
    resolveAthleteIdentifierFromSlug('bharata-surya-dharma', rehydrated.athletes),
    bharataSeed.id
  );
  assert.equal(
    resolveAthleteIdentifierFromSlug('bharata-dharma-surya', rehydrated.athletes),
    bharataSeed.id
  );

  // 2) Denis Liu -> Dennis Liu & Ahmad Hasan -> Ahmad Hasanuddin also persist cleanly
  const denisMatches = rehydrated.athletes.filter((a) => a.id === denisSeed.id);
  assert.equal(denisMatches.length, 1);
  assert.equal(denisMatches[0]?.fullName, 'Dennis Liu');

  const hasanMatches = rehydrated.athletes.filter((a) =>
    a.id === hasanSeed.id || normalizeAthleteName(a.fullName) === 'ahmad hasan'
  );
  assert.equal(hasanMatches.length, 1);
  assert.equal(hasanMatches[0]?.fullName, 'Ahmad Hasanuddin');

  // 3) Even if a legacy duplicate record merges with renamed Bharata, primary fullName stays Bharata Surya Dharma
  const withDirtyDuplicate = migratePortalData({
    ...rehydrated,
    athletes: [
      ...rehydrated.athletes,
      {
        ...bharataSeed,
        id: 'ath-darwin-cup-202-ir-036',
        fullName: 'Bharata Dharma Surya',
      },
    ],
  });
  const mergedBharata = withDirtyDuplicate.athletes.filter((a) =>
    areAthleteNamesEquivalent(a.fullName, 'Bharata Surya Dharma')
  );
  assert.equal(mergedBharata.length, 1);
  assert.equal(mergedBharata[0]?.fullName, 'Bharata Surya Dharma');
});

test('Junior Chess Cup SD participants receive exact birth dates, Junior category, and age-matched KU across migration without overwriting future custom edits', () => {
  const refDate = new Date(2026, 11, 5); // 2026-12-05

  assert.equal(JUNIOR_SD_BIRTH_DATE_RECORDS.length, 36);
  assert.equal(resolveJuniorKuFromAge('2022-09-06', 2022, refDate), 'KU-7');
  assert.equal(resolveJuniorKuFromAge('2021-05-10', 2021, refDate), 'KU-7');
  assert.equal(resolveJuniorKuFromAge('2019-03-09', 2019, refDate), 'KU-7');
  assert.equal(resolveJuniorKuFromAge('2018-02-10', 2018, refDate), 'KU-8');
  assert.equal(resolveJuniorKuFromAge('2017-02-23', 2017, refDate), 'KU-9');
  assert.equal(resolveJuniorKuFromAge('2015-12-30', 2015, refDate), 'KU-10');
  assert.equal(resolveJuniorKuFromAge('2015-12-19', 2015, refDate), 'KU-10');
  assert.equal(resolveJuniorKuFromAge('2014-12-05', 2014, refDate), 'KU-12');
  assert.equal(resolveJuniorKuFromAge('2015-07-21', 2015, refDate), 'KU-11');

  const rawCloudAthletes: Athlete[] = JUNIOR_SD_BIRTH_DATE_RECORDS.map((spec, idx) => ({
    id: `ath-sd-${idx + 1}`,
    fullName: spec.fullName,
    title: 'Non-Gelar',
    category: 'Senior Putra',
    gender: 'Putra',
    club: '-',
    city: 'Kota Batam',
    district: 'Batam Kota',
    ratings: { standard: 0, rapid: 0, blitz: 0 },
    bio: 'Peserta Junior Chess Cup SD',
    federationStatus: 'Atlet',
    tournamentHistory: [],
  }));

  const directUpdated = applyKnownJuniorSdProfiles(rawCloudAthletes, refDate);
  const byName = new Map(directUpdated.map((a) => [a.fullName, a]));

  const expectedSamples: Array<[string, string, number, string]> = [
    ['Abqari Fattah Alfian', '2017-02-23', 2017, 'KU-9'],
    ['Adinath T.', '2016-05-21', 2016, 'KU-10'],
    ['Alexander Putra Sihaloho', '2015-09-05', 2015, 'KU-11'],
    ['Ardian Dhimas Satria', '2015-07-21', 2015, 'KU-11'],
    ['Aslam Attaya Bilal', '2015-12-30', 2015, 'KU-10'],
    ['Charisma Mahadoa Doloksaribu', '2016-05-17', 2016, 'KU-10'],
    ['Fayyadh Aldan Khairi', '2014-12-05', 2014, 'KU-12'],
    ['Gibran Alkahfi Hidayat', '2018-02-10', 2018, 'KU-8'],
    ['Jayvel Maxmikkel The', '2022-09-06', 2022, 'KU-7'],
    ['Jonas Maxmikkel The', '2021-05-10', 2021, 'KU-7'],
    ['Kevin Franska Hidayat', '2019-03-09', 2019, 'KU-7'],
    ['Muhammad Fatih Alkautsar Hamonangan', '2014-07-19', 2014, 'KU-12'],
    ['Nabil Achmad Attaya', '2016-10-27', 2016, 'KU-10'],
    ['Rafaell Reagan Chiang', '2015-12-19', 2015, 'KU-10'],
    ['Rayyan Al-Fatih Ishak', '2019-07-04', 2019, 'KU-7'],
    ['Therry Wisely Rynn', '2015-01-21', 2015, 'KU-11'],
  ];

  for (const [name, expectedBirthDate, expectedYear, expectedKu] of expectedSamples) {
    const ath = byName.get(name);
    assert.ok(ath, `Missing ${name}`);
    assert.equal(ath.category, 'Junior');
    assert.equal(ath.birthDate, expectedBirthDate);
    assert.equal(ath.birthYear, expectedYear);
    assert.equal(ath.subCategory, expectedKu);
  }

  // Migrating an un-updated local/cloud snapshot populates all 36 participants automatically
  const migrated = migratePortalData({
    ...SEED_PORTAL_DATA,
    version: '3.2',
    athletes: rawCloudAthletes,
  });
  for (const spec of JUNIOR_SD_BIRTH_DATE_RECORDS) {
    const ath = migrated.athletes.find(
      (a) => normalizeAthleteName(a.fullName) === normalizeAthleteName(spec.fullName)
    );
    assert.ok(ath, `Missing migrated ${spec.fullName}`);
    assert.equal(ath.category, 'Junior');
    assert.equal(ath.birthDate, spec.birthDate);
    assert.equal(ath.birthYear, spec.birthYear);
    assert.equal(ath.subCategory, resolveJuniorKuFromAge(spec.birthDate, spec.birthYear));
  }

  // Future manual edit by admin to a different birthDate is preserved across migratePortalData
  const customEdited = migrated.athletes.map((a) =>
    a.fullName === 'David Ranof'
      ? { ...a, birthDate: '2014-11-20', birthYear: 2014, subCategory: 'KU-13' as const }
      : a
  );
  const reMigrated = migratePortalData({
    ...migrated,
    athletes: customEdited,
  });
  const david = reMigrated.athletes.find((a) => a.fullName === 'David Ranof');
  assert.equal(david?.birthDate, '2014-11-20');
  assert.equal(david?.subCategory, 'KU-13');
});

test('filterAthletes supports Pelatih/Wasit directory tabs and Putra/Putri gender filters', () => {
  assert.deepEqual(MEMBER_DIRECTORY_TABS, ['Atlet', 'Pengurus', 'Pelatih', 'Wasit']);
  assert.deepEqual(GENDER_OPTIONS, ['Putra', 'Putri']);

  const mixed: Athlete[] = [
    {
      ...SAMPLE_ATHLETES[0]!,
      id: 'm1',
      fullName: 'Atlet Putra Junior Coach',
      gender: 'Putra',
      category: 'Junior',
      subCategory: 'KU-12',
      federationStatus: 'Atlet',
      coachTitle: 'PNP',
      arbiterTitle: undefined,
    },
    {
      ...SAMPLE_ATHLETES[0]!,
      id: 'm2',
      fullName: 'Atlet Putri Senior Arbiter',
      gender: 'Putri',
      category: 'Senior',
      subCategory: undefined,
      federationStatus: 'Atlet',
      coachTitle: undefined,
      arbiterTitle: 'WNM',
    },
    {
      ...SAMPLE_ATHLETES[0]!,
      id: 'm3',
      fullName: 'Pengurus Dual Coach Arbiter',
      gender: 'Putra',
      category: 'Senior',
      subCategory: undefined,
      federationStatus: 'Pengurus',
      coachTitle: 'FI',
      arbiterTitle: 'FA',
    },
    {
      ...SAMPLE_ATHLETES[0]!,
      id: 'm4',
      fullName: 'Atlet Putri Junior Biasa',
      gender: 'Putri',
      category: 'Junior',
      subCategory: 'KU-12',
      federationStatus: 'Atlet',
      coachTitle: undefined,
      arbiterTitle: undefined,
    },
  ];

  // Pelatih tab includes both Atlet and Pengurus with coachTitle
  assert.deepEqual(
    filterAthletes(mixed, { membershipType: 'Pelatih' }).map((a) => a.id),
    ['m1', 'm3']
  );

  // Wasit tab includes both Atlet and Pengurus with arbiterTitle
  assert.deepEqual(
    filterAthletes(mixed, { membershipType: 'Wasit' }).map((a) => a.id),
    ['m2', 'm3']
  );

  // Putra/Putri combined with Atlet and Junior KU-12
  assert.deepEqual(
    filterAthletes(mixed, { membershipType: 'Atlet', gender: 'Putra' }).map((a) => a.id),
    ['m1']
  );
  assert.deepEqual(
    filterAthletes(mixed, { membershipType: 'Atlet', gender: 'Putri' }).map((a) => a.id),
    ['m2', 'm4']
  );
  assert.deepEqual(
    filterAthletes(mixed, {
      membershipType: 'Atlet',
      categoryGroup: 'Junior',
      subCategory: 'KU-12',
      gender: 'Putri',
    }).map((a) => a.id),
    ['m4']
  );
  assert.deepEqual(
    filterAthletes(mixed, { membershipType: 'Atlet', gender: 'Semua' }).map((a) => a.id),
    ['m1', 'm2', 'm4']
  );
});

test('WO and BYE results are separated in pairing metadata, athlete profile stats, and match filters', () => {
  // 1) isByeParticipantName helper
  assert.equal(isByeParticipantName('Bye'), true);
  assert.equal(isByeParticipantName('BYE'), true);
  assert.equal(isByeParticipantName('bye (unpaired)'), true);
  assert.equal(isByeParticipantName('Not paired'), true);
  assert.equal(isByeParticipantName('unpaired'), true);
  assert.equal(isByeParticipantName('Free win'), true);
  assert.equal(isByeParticipantName('Budi Santoso'), false);
  assert.equal(isByeParticipantName(''), false);

  // 2) getPairingResultMeta helper
  assert.equal(
    getPairingResultMeta({ whiteName: 'Andi', blackName: 'Budi', result: '1 - 0' }).kind,
    'played'
  );
  assert.deepEqual(
    getPairingResultMeta({ whiteName: 'Andi', blackName: 'Budi', result: '1F - 0F' }),
    {
      kind: 'wo',
      shortLabel: 'Menang WO',
      detailLabel: 'Putih Menang WO · Hitam Kalah WO',
      winnerSide: 'Putih',
    }
  );
  assert.deepEqual(
    getPairingResultMeta({ whiteName: 'Andi', blackName: 'Budi', result: '0F - 1F' }),
    {
      kind: 'wo',
      shortLabel: 'Menang WO',
      detailLabel: 'Hitam Menang WO · Putih Kalah WO',
      winnerSide: 'Hitam',
    }
  );
  assert.deepEqual(
    getPairingResultMeta({ whiteName: 'Andi', blackName: 'Budi', result: '0F - 0F' }),
    {
      kind: 'wo',
      shortLabel: 'Kalah WO (Ganda)',
      detailLabel: 'Kedua Pemain Kalah WO',
      winnerSide: 'DoubleForfeit',
    }
  );
  assert.equal(
    getPairingResultMeta({ whiteName: 'Andi', blackName: 'Budi', result: '+ - -' }).winnerSide,
    'Putih'
  );
  assert.deepEqual(
    getPairingResultMeta({ whiteName: 'Andi', blackName: 'Bye', result: '1 - 0' }),
    {
      kind: 'bye',
      shortLabel: 'Menang BYE',
      detailLabel: 'BYE · Tanpa Lawan',
      winnerSide: 'Putih',
    }
  );
  assert.deepEqual(
    getPairingResultMeta({ whiteName: 'BYE', blackName: 'Andi', result: '0 - 1' }),
    {
      kind: 'bye',
      shortLabel: 'Menang BYE',
      detailLabel: 'BYE · Tanpa Lawan',
      winnerSide: 'Hitam',
    }
  );
  assert.equal(
    getPairingResultMeta({ whiteName: 'Andi', blackName: 'Not paired', result: '½ - ½' }).kind,
    'bye'
  );
  assert.equal(
    getPairingResultMeta({ whiteName: 'Andi', blackName: 'Budi', result: '*' }).kind,
    'ongoing'
  );

  // 3) buildAthleteDetailProfile & filterAthleteMatchRecords separate played, WO, and BYE
  const syntheticAthlete: Athlete = {
    ...SAMPLE_ATHLETES[0]!,
    id: 'ath-wo-bye-test',
    fullName: 'Atlet Uji WO BYE',
  };
  const syntheticTournament: Tournament = {
    id: 'trn-wo-bye-test',
    name: 'Turnamen Uji WO BYE',
    status: 'Selesai',
    startDate: '10 Des 2026',
    endDate: '10 Des 2026',
    venue: 'Batam',
    timeControlCategory: 'Catur Cepat',
    timeControlDetail: '15 menit',
    rounds: 6,
    chiefArbiter: 'Wasit',
    organizer: 'PERCASI',
    participantsCount: 4,
    description: '',
    standings: [],
    pairings: [
      // Round 1: played win (White)
      { round: 1, board: 1, whiteName: 'Atlet Uji WO BYE', blackName: 'Lawan Satu', result: '1 - 0' },
      // Round 2: played loss (Black)
      { round: 2, board: 1, whiteName: 'Lawan Dua', blackName: 'Atlet Uji WO BYE', result: '1 - 0' },
      // Round 3: WO win (White)
      { round: 3, board: 1, whiteName: 'Atlet Uji WO BYE', blackName: 'Lawan Tiga', result: '1F - 0F' },
      // Round 4: WO loss (Black)
      { round: 4, board: 1, whiteName: 'Lawan Empat', blackName: 'Atlet Uji WO BYE', result: '1F - 0F' },
      // Round 5: BYE win (White)
      { round: 5, board: 2, whiteName: 'Atlet Uji WO BYE', blackName: 'Bye', result: '1 - 0' },
      // Round 6: BYE other / half-point bye (Black)
      { round: 6, board: 2, whiteName: 'Not paired', blackName: 'Atlet Uji WO BYE', result: '½ - ½' },
    ],
  };

  const profile = buildAthleteDetailProfile('Atlet Uji WO BYE', [syntheticAthlete], [syntheticTournament]);
  assert.equal(profile.totalStats.games, 2);
  assert.equal(profile.totalStats.wins, 1);
  assert.equal(profile.totalStats.losses, 1);

  assert.deepEqual(profile.walkoverStats, {
    total: 2,
    wins: 1,
    losses: 1,
    whiteWins: 1,
    blackWins: 0,
    whiteLosses: 0,
    blackLosses: 1,
  });

  assert.deepEqual(profile.byeStats, {
    total: 2,
    wins: 1,
    whiteWins: 1,
    blackWins: 0,
    other: 1,
  });

  assert.equal(profile.scheduledGames, 6);

  assert.deepEqual(
    filterAthleteMatchRecords(profile.matches, { category: 'Dimainkan' }).map((m) => m.round).sort(),
    [1, 2]
  );
  assert.deepEqual(
    filterAthleteMatchRecords(profile.matches, { category: 'WO' }).map((m) => m.round).sort(),
    [3, 4]
  );
  assert.deepEqual(
    filterAthleteMatchRecords(profile.matches, { category: 'BYE' }).map((m) => m.round).sort(),
    [5, 6]
  );
});

test('Security hardening: sanitizeSafeUrl, prototype-pollution stripping, backup validation, and Excel size limits', () => {
  // 1) Safe URL validation blocks script-capable schemes and keeps valid image/web URLs
  assert.equal(sanitizeSafeUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeSafeUrl('JAVASCRIPT:void(0)'), '');
  assert.equal(sanitizeSafeUrl('vbscript:msgbox(1)'), '');
  assert.equal(sanitizeSafeUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeSafeUrl('data:image/svg+xml;base64,PHN2Zy8+'), '');
  assert.equal(sanitizeSafeUrl('//evil.example/a.png'), '');
  assert.equal(sanitizeSafeUrl('https://example.com/photo.jpg'), 'https://example.com/photo.jpg');
  assert.equal(sanitizeSafeUrl('http://example.com/photo.png'), 'http://example.com/photo.png');
  assert.equal(sanitizeSafeUrl('/assets/photo.jpg'), '/assets/photo.jpg');
  assert.equal(sanitizeSafeUrl('__default_hero__'), '__default_hero__');
  const validBase64 = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/';
  assert.equal(sanitizeSafeUrl(validBase64), validBase64);

  // 2) Prototype-pollution keys are stripped from parsed JSON objects
  const polluted = JSON.parse('{"ok":1,"__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"bad":1}},"safe":"yes"}}');
  const cleaned = stripDangerousObjectKeys(polluted) as Record<string, unknown>;
  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.equal(Object.prototype.hasOwnProperty.call(cleaned, '__proto__'), false);
  const nested = cleaned.nested as Record<string, unknown>;
  assert.equal(nested.safe, 'yes');
  assert.equal(Object.prototype.hasOwnProperty.call(nested, 'constructor'), false);

  // 3) validatePortalBackup rejects arrays, strips malicious imageUrl/photoUrl and dangerous keys
  assert.equal(validatePortalBackup('[]').valid, false);
  assert.equal(validatePortalBackup('').valid, false);
  const trickyBackup = validatePortalBackup(
    JSON.stringify({
      version: '1.0',
      athletes: [
        { id: 'a1', fullName: 'Aman', photoUrl: 'javascript:alert(1)' },
        { id: 'a2', fullName: 'Gambar Valid', photoUrl: validBase64 },
      ],
      tournaments: [{ id: 't1', name: 'Turnamen Aman' }],
      news: [{ id: 'n1', title: 'Berita', imageUrl: 'data:image/svg+xml;base64,PHN2Zz4=' }],
      homePhotos: [
        { id: 'h1', imageUrl: 'javascript:evil()' },
        { id: 'h2', imageUrl: 'https://example.com/hero.jpg' },
      ],
    })
  );
  assert.equal(trickyBackup.valid, true);
  assert.equal(trickyBackup.data?.athletes[0]?.photoUrl, undefined);
  assert.equal(trickyBackup.data?.athletes[1]?.photoUrl, validBase64);
  assert.equal(trickyBackup.data?.news[0]?.imageUrl, '');
  assert.deepEqual(
    trickyBackup.data?.homePhotos?.map((p) => p.id),
    ['h2']
  );

  // 4) Excel parsers reject oversized files (>10 MB) cleanly before calling XLSX.read
  const oversized = new Uint8Array(MAX_EXCEL_FILE_BYTES + 1);
  const standingsRes = parseStandingsExcelBuffer(oversized);
  assert.equal(standingsRes.standings.length, 0);
  assert.ok(standingsRes.errors.some((e) => e.includes('10 MB')));
  const pairingsRes = parsePairingsExcelBuffer(oversized);
  assert.equal(pairingsRes.pairings.length, 0);
  assert.ok(pairingsRes.errors.some((e) => e.includes('10 MB')));
  const threeSheetRes = parseThreeSheetTournamentExcelBuffer(oversized);
  assert.ok(threeSheetRes.errors.some((e) => e.includes('10 MB')));
  const initRes = parseInitialRankingsExcelBuffer(oversized);
  assert.ok(initRes.errors.some((e) => e.includes('10 MB')));
});

