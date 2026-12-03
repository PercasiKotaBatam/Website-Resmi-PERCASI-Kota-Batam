import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { Athlete, Tournament } from '../types/chess';
import {
  buildInitialRankings,
  createAthleteSlug,
  formatRatingDelta,
  getPlayerDisplayParts,
} from './portalLogic';

export type TournamentExportScope =
  | 'standings'
  | 'initialRank'
  | 'round:all'
  | `round:${number}`
  | 'full';

export type TournamentExportFormat = 'pdf' | 'doc' | 'xlsx';

export interface ExportTableSection {
  id: string;
  sheetName: string;
  heading: string;
  headers: string[];
  rows: (string | number)[][];
  emptyMessage?: string;
}

export interface TournamentExportDataset {
  tournamentName: string;
  subtitle: string;
  metaLines: string[];
  sections: ExportTableSection[];
}

function formatPlayerLabel(
  rawName: string,
  athletes: Athlete[],
  explicitTitle?: string
): string {
  const { displayName, masterTitle } = getPlayerDisplayParts(
    rawName,
    athletes,
    explicitTitle
  );
  if (!displayName) return '-';
  if (displayName.toUpperCase() === 'BYE') return 'BYE';
  return masterTitle ? `${displayName}, ${masterTitle}` : displayName;
}

export function buildStandingsExportSection(
  tournament: Tournament,
  athletes: Athlete[] = []
): ExportTableSection {
  const standings = tournament.standings ?? [];
  if (standings.length === 0) {
    return {
      id: 'standings',
      sheetName: 'Klasemen Akhir',
      heading: 'Klasemen Akhir',
      headers: ['Keterangan'],
      rows: [],
      emptyMessage: 'Data klasemen akhir belum dipublikasikan untuk turnamen ini.',
    };
  }

  const usesSwissCols = standings.some((row) => row.sNo !== undefined);
  if (!usesSwissCols) {
    return {
      id: 'standings',
      sheetName: 'Klasemen Akhir',
      heading: `Klasemen Akhir (${standings.length} Peserta)`,
      headers: ['Peringkat', 'Gelar', 'Nama Pemain', 'Club/Subdistrict', 'Poin', 'Buchholz', 'Rating +/-'],
      rows: standings.map((row) => {
        const { displayName, masterTitle } = getPlayerDisplayParts(
          row.name,
          athletes,
          row.title
        );
        return [
          row.rank,
          masterTitle ?? (row.title || 'Non-Gelar'),
          displayName,
          row.club || '-',
          row.pointsDisplay ?? row.points.toFixed(1),
          row.bhDisplay ?? row.buchholz.toFixed(1),
          formatRatingDelta(row.ratingChange),
        ];
      }),
    };
  }

  const hasCategoryCol = standings.some((row) => Boolean(row.category));
  const hasNonEmptyClub =
    !hasCategoryCol &&
    standings.some((row) => Boolean(row.club) && row.club !== '-');
  const hasClubCol = true;
  const hasResCol = standings.some((row) => row.res !== undefined);
  const hasRatingDeltaCol =
    hasResCol || hasNonEmptyClub || standings.some((row) => row.ratingChange !== 0);

  const headers: string[] = ['Rank', 'S. No.', 'Name', 'Rating', 'FED'];
  if (hasClubCol) headers.push('Club/Subdistrict');
  if (hasCategoryCol) headers.push('Category');
  headers.push('Pts.', hasResCol ? 'Res' : 'DE', 'BH', 'SB', 'PS');
  if (hasRatingDeltaCol) headers.push('Rating +/-');

  const rows: (string | number)[][] = standings.map((row) => {
    const line: (string | number)[] = [
      row.rank,
      row.sNo ?? '-',
      formatPlayerLabel(row.name, athletes, row.title),
      row.rating ?? '-',
      row.fed ?? '-',
    ];
    if (hasClubCol) line.push(row.club || '-');
    if (hasCategoryCol) line.push(row.category ?? '-');
    line.push(
      row.pointsDisplay ?? row.points.toFixed(1),
      hasResCol ? (row.res ?? 0) : (row.de ?? 0),
      row.bhDisplay ?? row.buchholz.toFixed(1),
      row.sb ?? '-',
      row.ps ?? '-'
    );
    if (hasRatingDeltaCol) {
      line.push(formatRatingDelta(row.ratingChange));
    }
    return line;
  });

  return {
    id: 'standings',
    sheetName: 'Klasemen Akhir',
    heading: `Klasemen Akhir (${standings.length} Peserta)`,
    headers,
    rows,
  };
}

export function buildInitialRankExportSection(
  tournament: Tournament,
  athletes: Athlete[] = []
): ExportTableSection {
  const initialRankings = buildInitialRankings(
    tournament.standings,
    tournament.initialRankings
  );

  if (initialRankings.length === 0) {
    return {
      id: 'initialRank',
      sheetName: 'Peringkat Awal',
      heading: 'Peringkat Awal',
      headers: ['Keterangan'],
      rows: [],
      emptyMessage: 'Daftar peringkat awal belum tersedia untuk turnamen ini.',
    };
  }

  const hasDualRating = initialRankings.some(
    (row) =>
      row.nationalRating !== undefined || row.internationalRating !== undefined
  );
  const hasExtended =
    !hasDualRating &&
    initialRankings.some(
      (row) => row.gender !== undefined || row.clubCity !== undefined
    );

  if (hasDualRating) {
    return {
      id: 'initialRank',
      sheetName: 'Peringkat Awal',
      heading: `Peringkat Awal (${initialRankings.length} Peserta)`,
      headers: ['No.', 'Nama', 'Gender', 'N. Rtg', 'I. Rtg', 'FED', 'Club/Subdistrict'],
      rows: initialRankings.map((row) => [
        row.sNo,
        formatPlayerLabel(row.name, athletes, row.title),
        row.gender ?? '-',
        row.nationalRating ?? '-',
        row.internationalRating ?? '-',
        row.fed ?? 'INA',
        row.clubCity ?? row.club ?? '-',
      ]),
    };
  }

  if (hasExtended) {
    return {
      id: 'initialRank',
      sheetName: 'Peringkat Awal',
      heading: `Peringkat Awal (${initialRankings.length} Peserta)`,
      headers: ['No.', 'Nama', 'Gender', 'Rating', 'FED', 'Club/Subdistrict'],
      rows: initialRankings.map((row) => [
        row.sNo,
        formatPlayerLabel(row.name, athletes, row.title),
        row.gender ?? '-',
        row.rating ?? '-',
        row.fed ?? 'INA',
        row.clubCity ?? row.club ?? '-',
      ]),
    };
  }

  return {
    id: 'initialRank',
    sheetName: 'Peringkat Awal',
    heading: `Peringkat Awal (${initialRankings.length} Peserta)`,
    headers: ['S. No.', 'Nama', 'Rating', 'FED', 'Kategori / Klub'],
    rows: initialRankings.map((row) => [
      row.sNo,
      formatPlayerLabel(row.name, athletes, row.title),
      row.rating ?? '-',
      row.fed ?? 'INA',
      row.category ?? row.clubCity ?? row.club ?? '-',
    ]),
  };
}

export function buildRoundExportSections(
  tournament: Tournament,
  targetRound: number | 'all',
  athletes: Athlete[] = []
): ExportTableSection[] {
  const pairings = tournament.pairings ?? [];
  const allRounds = Array.from(new Set(pairings.map((p) => p.round))).sort(
    (a, b) => a - b
  );
  const selectedRounds =
    targetRound === 'all'
      ? allRounds
      : allRounds.filter((rnd) => rnd === targetRound);

  if (selectedRounds.length === 0) {
    const label =
      targetRound === 'all' ? 'Pairing & Hasil Babak' : `Babak ${targetRound}`;
    return [
      {
        id: targetRound === 'all' ? 'pairings' : `round-${targetRound}`,
        sheetName: label,
        heading: label,
        headers: ['Keterangan'],
        rows: [],
        emptyMessage: `Data pairing untuk ${label} belum tersedia.`,
      },
    ];
  }

  return selectedRounds.map((rnd) => {
    const matches = pairings
      .filter((p) => p.round === rnd)
      .sort((a, b) => a.board - b.board);
    const hasDetailedCols = matches.some(
      (m) =>
        m.whiteSeed !== undefined ||
        m.blackSeed !== undefined ||
        m.whitePoints !== undefined ||
        m.blackPoints !== undefined
    );

    if (hasDetailedCols) {
      return {
        id: `round-${rnd}`,
        sheetName: `Babak ${rnd}`,
        heading: `Pairing & Hasil Babak ${rnd} (${matches.length} Meja)`,
        headers: ['Bo.', 'S. No.', 'Putih', 'Pts', 'Res.', 'Pts', 'Hitam', 'S. No.'],
        rows: matches.map((m) => [
          m.board,
          m.whiteSeed ?? '-',
          formatPlayerLabel(m.whiteName, athletes, m.whiteTitle),
          m.whitePoints ?? '-',
          m.result === '*' ? 'Berlangsung' : m.result,
          m.blackPoints ?? '-',
          formatPlayerLabel(m.blackName, athletes, m.blackTitle),
          m.blackSeed ?? '-',
        ]),
      };
    }

    return {
      id: `round-${rnd}`,
      sheetName: `Babak ${rnd}`,
      heading: `Pairing & Hasil Babak ${rnd} (${matches.length} Meja)`,
      headers: ['Meja', 'Buah Putih', 'Hasil', 'Buah Hitam'],
      rows: matches.map((m) => [
        m.board,
        formatPlayerLabel(m.whiteName, athletes, m.whiteTitle),
        m.result === '*' ? 'Berlangsung' : m.result,
        formatPlayerLabel(m.blackName, athletes, m.blackTitle),
      ]),
    };
  });
}

export function buildTournamentExportDataset(
  tournament: Tournament,
  scope: TournamentExportScope,
  athletes: Athlete[] = []
): TournamentExportDataset {
  const dateLabel =
    tournament.startDate === tournament.endDate
      ? tournament.startDate
      : `${tournament.startDate} - ${tournament.endDate}`;
  const metaLines = [
    `Tanggal: ${dateLabel}`,
    `Tempat: ${tournament.venue}`,
    `Wasit Utama: ${tournament.chiefArbiter}`,
    `Kontrol Waktu: ${tournament.timeControlCategory} (${tournament.timeControlDetail}) · ${tournament.rounds} Babak`,
  ];

  let subtitle = 'Laporan Resmi Turnamen';
  let sections: ExportTableSection[] = [];

  if (scope === 'standings') {
    subtitle = 'Hasil Turnamen — Klasemen Akhir';
    sections = [buildStandingsExportSection(tournament, athletes)];
  } else if (scope === 'initialRank') {
    subtitle = 'Daftar Peringkat Awal Peserta';
    sections = [buildInitialRankExportSection(tournament, athletes)];
  } else if (scope === 'round:all') {
    subtitle = 'Pairing & Hasil Pertandingan Semua Babak';
    sections = buildRoundExportSections(tournament, 'all', athletes);
  } else if (scope === 'full') {
    subtitle = 'Dokumen Lengkap Turnamen (Peringkat Awal, Babak & Klasemen Akhir)';
    const initialSection = buildInitialRankExportSection(tournament, athletes);
    sections = [
      ...(initialSection.rows.length > 0 ? [initialSection] : []),
      ...buildRoundExportSections(tournament, 'all', athletes),
      buildStandingsExportSection(tournament, athletes),
    ];
  } else if (scope.startsWith('round:')) {
    const roundNumber = Number.parseInt(scope.slice('round:'.length), 10);
    subtitle = `Pairing & Hasil Babak ${Number.isFinite(roundNumber) ? roundNumber : 1}`;
    sections = buildRoundExportSections(
      tournament,
      Number.isFinite(roundNumber) ? roundNumber : 1,
      athletes
    );
  }

  return {
    tournamentName: tournament.name,
    subtitle,
    metaLines,
    sections,
  };
}

export function buildTournamentExportFilename(
  tournamentName: string,
  scope: TournamentExportScope,
  format: TournamentExportFormat
): string {
  const baseSlug = createAthleteSlug(tournamentName) || 'turnamen-percasi-batam';
  let scopeSlug = 'hasil';
  if (scope === 'standings') scopeSlug = 'klasemen-akhir';
  else if (scope === 'initialRank') scopeSlug = 'peringkat-awal';
  else if (scope === 'round:all') scopeSlug = 'semua-babak';
  else if (scope === 'full') scopeSlug = 'laporan-lengkap';
  else if (scope.startsWith('round:')) {
    const roundNum = Number.parseInt(scope.slice('round:'.length), 10);
    scopeSlug = `babak-${Number.isFinite(roundNum) ? roundNum : 1}`;
  }
  return `${baseSlug}-${scopeSlug}.${format}`;
}

function sanitizeSheetName(raw: string, usedNames: Set<string>): string {
  const stripped = raw.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Sheet';
  let candidate = stripped;
  let counter = 2;
  while (usedNames.has(candidate)) {
    const suffix = ` (${counter})`;
    candidate = `${stripped.slice(0, Math.max(1, 31 - suffix.length))}${suffix}`;
    counter += 1;
  }
  usedNames.add(candidate);
  return candidate;
}

export function generateTournamentExcelBytes(
  tournament: Tournament,
  scope: TournamentExportScope,
  athletes: Athlete[] = []
): Uint8Array {
  const dataset = buildTournamentExportDataset(tournament, scope, athletes);
  const workbook = XLSX.utils.book_new();
  const usedNames = new Set<string>();

  dataset.sections.forEach((section) => {
    const aoa: (string | number)[][] = [
      [dataset.tournamentName],
      [section.heading],
      ...dataset.metaLines.map((line) => [line]),
      [],
      section.headers,
      ...(section.rows.length > 0
        ? section.rows
        : [[section.emptyMessage ?? 'Data belum tersedia.']]),
    ];
    const sheet = XLSX.utils.aoa_to_sheet(aoa);
    const sheetName = sanitizeSheetName(section.sheetName, usedNames);
    XLSX.utils.book_append_sheet(workbook, sheet, sheetName);
  });

  const out = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' }) as ArrayBuffer;
  return new Uint8Array(out);
}

function escapeHtml(raw: string | number): string {
  return String(raw)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function generateTournamentDocHtml(
  tournament: Tournament,
  scope: TournamentExportScope,
  athletes: Athlete[] = []
): string {
  const dataset = buildTournamentExportDataset(tournament, scope, athletes);
  const sectionsHtml = dataset.sections
    .map((section) => {
      const thead = `<tr>${section.headers
        .map((h) => `<th>${escapeHtml(h)}</th>`)
        .join('')}</tr>`;
      const tbody =
        section.rows.length > 0
          ? section.rows
              .map(
                (row) =>
                  `<tr>${row
                    .map((cell) => `<td>${escapeHtml(cell)}</td>`)
                    .join('')}</tr>`
              )
              .join('\n')
          : `<tr><td colspan="${Math.max(1, section.headers.length)}">${escapeHtml(
              section.emptyMessage ?? 'Data belum tersedia.'
            )}</td></tr>`;

      return `
        <section class="doc-section">
          <h2>${escapeHtml(section.heading)}</h2>
          <table>
            <thead>${thead}</thead>
            <tbody>${tbody}</tbody>
          </table>
        </section>
      `;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="id">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(dataset.tournamentName)} - ${escapeHtml(dataset.subtitle)}</title>
  <style>
    @page { size: A4 landscape; margin: 1.5cm; }
    body { font-family: Calibri, Arial, sans-serif; color: #0f172a; font-size: 10pt; margin: 0; padding: 16px; }
    .header { border-bottom: 2px solid #0F2342; padding-bottom: 10px; margin-bottom: 14px; }
    .org { font-size: 9pt; font-weight: bold; color: #B91C1C; text-transform: uppercase; letter-spacing: 0.6px; margin: 0 0 4px 0; }
    h1 { font-size: 16pt; color: #0F2342; margin: 0 0 4px 0; }
    .subtitle { font-size: 11pt; font-weight: bold; color: #334155; margin: 0 0 6px 0; }
    .meta { font-size: 9pt; color: #475569; margin: 2px 0; }
    .doc-section { margin-top: 16px; page-break-inside: avoid; }
    h2 { font-size: 11.5pt; color: #0F2342; margin: 0 0 6px 0; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 12px; }
    th, td { border: 1px solid #cbd5e1; padding: 5px 7px; font-size: 9pt; text-align: left; }
    th { background-color: #0F2342; color: #ffffff; font-weight: bold; }
    tbody tr:nth-child(even) td { background-color: #f8fafc; }
  </style>
</head>
<body>
  <div class="header">
    <p class="org">Pengkot PERCASI Kota Batam · Portal Resmi Federasi</p>
    <h1>${escapeHtml(dataset.tournamentName)}</h1>
    <p class="subtitle">${escapeHtml(dataset.subtitle)}</p>
    ${dataset.metaLines.map((line) => `<p class="meta">${escapeHtml(line)}</p>`).join('\n')}
  </div>
  ${sectionsHtml}
</body>
</html>`;
}

function toPdfSafeText(raw: string | number): string {
  return String(raw)
    .replace(/½/g, '1/2')
    .replace(/[–—]/g, '-')
    .replace(/·/g, '|')
    .replace(/[^\x20-\x7E\n]/g, ' ')
    .trim();
}

export function generateTournamentPdfBytes(
  tournament: Tournament,
  scope: TournamentExportScope,
  athletes: Athlete[] = []
): Uint8Array {
  const dataset = buildTournamentExportDataset(tournament, scope, athletes);
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'pt',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  let cursorY = 40;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(185, 28, 28);
  doc.text('PENGKOT PERCASI KOTA BATAM - DOKUMEN RESMI TURNAMEN', 40, cursorY);
  cursorY += 18;

  doc.setFontSize(15);
  doc.setTextColor(15, 35, 66);
  doc.text(toPdfSafeText(dataset.tournamentName), 40, cursorY, {
    maxWidth: pageWidth - 80,
  });
  cursorY += 16;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(51, 65, 85);
  doc.text(toPdfSafeText(dataset.subtitle), 40, cursorY);
  cursorY += 14;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  dataset.metaLines.forEach((line) => {
    doc.text(toPdfSafeText(line), 40, cursorY);
    cursorY += 12;
  });

  cursorY += 6;

  dataset.sections.forEach((section, idx) => {
    if (idx > 0 && cursorY > doc.internal.pageSize.getHeight() - 120) {
      doc.addPage();
      cursorY = 40;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(15, 35, 66);
    doc.text(toPdfSafeText(section.heading), 40, cursorY);
    cursorY += 8;

    const bodyRows =
      section.rows.length > 0
        ? section.rows.map((row) => row.map((cell) => toPdfSafeText(cell)))
        : [[toPdfSafeText(section.emptyMessage ?? 'Data belum tersedia.')]];

    autoTable(doc, {
      startY: cursorY,
      head: [section.headers.map((h) => toPdfSafeText(h))],
      body: bodyRows,
      margin: { left: 40, right: 40 },
      styles: {
        font: 'helvetica',
        fontSize: 8.5,
        cellPadding: 4,
        textColor: [15, 23, 42],
        lineColor: [203, 213, 225],
        lineWidth: 0.5,
      },
      headStyles: {
        fillColor: [15, 35, 66],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
    });

    const lastAutoTable = (doc as unknown as { lastAutoTable?: { finalY?: number } })
      .lastAutoTable;
    cursorY = (lastAutoTable?.finalY ?? cursorY + 40) + 22;
  });

  const arrayBuffer = doc.output('arraybuffer');
  return new Uint8Array(arrayBuffer);
}
