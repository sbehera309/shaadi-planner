import ExcelJS from 'exceljs';
import {
  WeddingProfile,
  WeddingEvent,
  BudgetItem,
  Guest,
  Vendor,
  ShagunRecord,
  RoomAllocation,
  VenueOption,
  SangeetVenueOption,
  ReceptionFloorPlan,
  ContractDocument,
} from './types';
import { getVendorCategorySpec } from './vendorCategorySpecs';
import { computeTimelineSchedule, parseTimeToMinutes } from './timelinePresets';
import { formatFileSize } from './contractVault';

export interface ExportWeddingData {
  wedding: WeddingProfile | null;
  events: WeddingEvent[];
  budgetItems: BudgetItem[];
  guests: Guest[];
  vendors: Vendor[];
  shagunRecords: ShagunRecord[];
  rooms: RoomAllocation[];
  venues?: VenueOption[];
  officialSangeetVenue?: SangeetVenueOption | null;
  seatingPlan?: ReceptionFloorPlan | null;
  contracts?: ContractDocument[];
  isReadOnly?: boolean;
}

// ============================================================================
// VIVAAH ROYAL PALETTE (100% Excel + Google Sheets Compatible ARGB Hex)
// ============================================================================
const COLORS = {
  maroonDark: 'FF4C0519',
  maroonHeader: 'FF881337',
  charcoalHeader: 'FF292524',
  goldAccent: 'FFD97706',
  goldSoft: 'FFFEF3C7',
  ivoryBg: 'FFFFFBEB',
  zebraBg: 'FFFAFAF9',
  white: 'FFFFFFFF',
  borderLight: 'FFE7E5E4',
  borderMedium: 'FFD6D3D1',
  textDark: 'FF1C1917',
  textMuted: 'FF57534E',
  // Status / Tier Semantic Fills & Text
  emeraldBg: 'FFDCFCE7',
  emeraldText: 'FF166534',
  amberBg: 'FFFEF3C7',
  amberText: 'FF92400E',
  roseBg: 'FFFFE4E6',
  roseText: 'FF9F1239',
  skyBg: 'FFE0F2FE',
  skyText: 'FF075985',
  purpleBg: 'FFF3E8FF',
  purpleText: 'FF6B21A8',
  slateBg: 'FFF1F5F9',
  slateText: 'FF334155',
};

const FONT_FAMILY = 'Calibri';

const CURRENCY_FORMATS: Record<string, string> = {
  USD: '$#,##0',
  INR: '₹#,##0',
  CAD: 'CA$#,##0',
  GBP: '£#,##0',
};

const HAIRLINE_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: COLORS.borderLight } },
  left: { style: 'thin', color: { argb: COLORS.borderLight } },
  bottom: { style: 'thin', color: { argb: COLORS.borderLight } },
  right: { style: 'thin', color: { argb: COLORS.borderLight } },
};

const TOTAL_ROW_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'medium', color: { argb: COLORS.goldAccent } },
  bottom: { style: 'double', color: { argb: COLORS.charcoalHeader } },
  left: { style: 'thin', color: { argb: COLORS.borderLight } },
  right: { style: 'thin', color: { argb: COLORS.borderLight } },
};

function colLetter(colIdx1Based: number): string {
  let letter = '';
  let n = colIdx1Based;
  while (n > 0) {
    const rem = (n - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    n = Math.floor((n - 1) / 26);
  }
  return letter;
}

function applyStatusPill(cell: ExcelJS.Cell, rawValue: string) {
  const v = rawValue.toLowerCase().trim();
  let bg: string | null = null;
  let fg: string | null = null;

  if (
    v === 'paid' ||
    v === 'confirmed' ||
    v === 'completed' ||
    v === 'attending' ||
    v === 'selected' ||
    v === 'yes' ||
    v === 'sent' ||
    v === 'tier a'
  ) {
    bg = COLORS.emeraldBg;
    fg = COLORS.emeraldText;
  } else if (
    v === 'partial' ||
    v === 'tentative' ||
    v === 'shortlisted' ||
    v === 'scheduled' ||
    v === 'upcoming' ||
    v === 'tier b' ||
    v === '50-50 split'
  ) {
    bg = COLORS.amberBg;
    fg = COLORS.amberText;
  } else if (
    v === 'pending' ||
    v === 'declined' ||
    v === 'overdue' ||
    v === 'no' ||
    v === "bride's family" ||
    v === 'bride'
  ) {
    bg = COLORS.roseBg;
    fg = COLORS.roseText;
  } else if (
    v === 'negotiating' ||
    v === 'contacted' ||
    v === 'invited' ||
    v === "groom's family" ||
    v === 'groom'
  ) {
    bg = COLORS.skyBg;
    fg = COLORS.skyText;
  } else if (v === 'tier c' || v === 'couple' || v === 'parallel') {
    bg = COLORS.purpleBg;
    fg = COLORS.purpleText;
  }

  if (bg && fg) {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
    cell.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: fg } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
  }
}

interface TableSheetOptions {
  tabColor: string;
  headers: string[];
  rows: any[][];
  currencyCols?: number[]; // 1-based column indices
  percentCols?: number[]; // 1-based column indices
  centerCols?: number[]; // 1-based column indices
  statusCols?: number[]; // 1-based column indices to style as semantic pills
  currencyFormat: string;
  totalsRow?: any[]; // Optional totals row appended at bottom with accounting double-underline
  minColWidth?: number;
  maxColWidth?: number;
}

function buildStyledTableSheet(
  wb: ExcelJS.Workbook,
  sheetName: string,
  opts: TableSheetOptions
): ExcelJS.Worksheet {
  const safeName = sheetName.replace(/[:\\/?*[\]]/g, '').slice(0, 31);
  const ws = wb.addWorksheet(safeName, {
    properties: { tabColor: { argb: opts.tabColor } },
    views: [{ state: 'frozen', ySplit: 1, showGridLines: true }],
    pageSetup: {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  // 1. Header Row
  const headerRow = ws.addRow(opts.headers);
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: COLORS.charcoalHeader },
    };
    cell.font = {
      name: FONT_FAMILY,
      size: 11,
      bold: true,
      color: { argb: COLORS.white },
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: COLORS.charcoalHeader } },
      bottom: { style: 'medium', color: { argb: COLORS.goldAccent } },
      left: { style: 'thin', color: { argb: 'FF44403C' } },
      right: { style: 'thin', color: { argb: 'FF44403C' } },
    };
  });

  // 2. Data Rows
  const currencySet = new Set(opts.currencyCols || []);
  const percentSet = new Set(opts.percentCols || []);
  const centerSet = new Set(opts.centerCols || []);
  const statusSet = new Set(opts.statusCols || []);

  opts.rows.forEach((rowData, idx) => {
    const row = ws.addRow(rowData);
    const isEven = idx % 2 === 1;
    let maxLines = 1;

    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.font = {
        name: FONT_FAMILY,
        size: 10,
        color: { argb: COLORS.textDark },
      };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isEven ? COLORS.zebraBg : COLORS.white },
      };
      cell.border = HAIRLINE_BORDER;

      if (currencySet.has(colNumber)) {
        cell.numFmt = opts.currencyFormat;
        cell.alignment = { vertical: 'middle', horizontal: 'right', wrapText: true };
      } else if (percentSet.has(colNumber)) {
        cell.numFmt = '0.0%';
        cell.alignment = { vertical: 'middle', horizontal: 'right', wrapText: true };
      } else if (centerSet.has(colNumber)) {
        cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
      }

      if (statusSet.has(colNumber) && typeof cell.value === 'string' && cell.value.trim()) {
        applyStatusPill(cell, cell.value);
      }

      const textVal =
        cell.value && typeof cell.value === 'object' && 'result' in cell.value
          ? String((cell.value as any).result ?? '')
          : String(cell.value ?? '');
      const lineCount = textVal.split('\n').length;
      if (lineCount > maxLines) maxLines = lineCount;
    });

    row.height = Math.min(96, Math.max(22, maxLines * 15 + 6));
  });

  // 3. Optional Totals Row
  if (opts.totalsRow && opts.totalsRow.length > 0) {
    const tRow = ws.addRow(opts.totalsRow);
    tRow.height = 26;
    tRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: COLORS.goldSoft },
      };
      cell.font = {
        name: FONT_FAMILY,
        size: 11,
        bold: true,
        color: { argb: COLORS.textDark },
      };
      cell.border = TOTAL_ROW_BORDER;
      if (currencySet.has(colNumber)) {
        cell.numFmt = opts.currencyFormat;
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else if (percentSet.has(colNumber)) {
        cell.numFmt = '0.0%';
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else if (centerSet.has(colNumber)) {
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
      }
    });
  }

  // 4. AutoFilter on Row 1 (covers all data rows, excludes totals row so sorting works cleanly in Excel & Sheets!)
  const dataLastRow = Math.max(1, 1 + opts.rows.length);
  if (opts.headers.length > 0) {
    ws.autoFilter = {
      from: { row: 1, column: 1 },
      to: { row: dataLastRow, column: opts.headers.length },
    };
  }

  // 5. Smart Column Auto-Sizing
  const minW = opts.minColWidth ?? 13;
  const maxW = opts.maxColWidth ?? 44;
  for (let c = 1; c <= opts.headers.length; c++) {
    let maxLen = Math.max(minW, (opts.headers[c - 1] || '').length + 4);
    for (let r = 0; r < opts.rows.length; r++) {
      const val = opts.rows[r]?.[c - 1];
      if (val === null || val === undefined) continue;
      const str =
        typeof val === 'object' && 'result' in val
          ? String(val.result ?? '$100,000')
          : String(val);
      const longest = str.split('\n').reduce((m, l) => Math.max(m, l.length), 0);
      maxLen = Math.max(maxLen, longest + 3);
    }
    ws.getColumn(c).width = Math.min(maxW, maxLen);
  }

  return ws;
}

function formatPayerLabel(paidBy?: string): string {
  switch (paidBy) {
    case 'bride_side':
      return "Bride's Family";
    case 'groom_side':
      return "Groom's Family";
    case 'couple':
      return 'Couple';
    case 'split_50_50':
    default:
      return '50-50 Split';
  }
}

export async function buildWeddingWorkbook({
  wedding,
  events,
  budgetItems,
  guests,
  vendors,
  shagunRecords,
  rooms,
  venues = [],
  officialSangeetVenue = null,
  seatingPlan = null,
  contracts = [],
  isReadOnly = false,
}: ExportWeddingData): Promise<ExcelJS.Workbook> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Vivaah Desi-American Wedding Planner';
  wb.created = new Date();
  wb.modified = new Date();

  const currencyCode = wedding?.currency || 'USD';
  const currFmt = CURRENCY_FORMATS[currencyCode] || CURRENCY_FORMATS.USD;
  const coupleTitle =
    wedding?.brideName && wedding?.groomName
      ? `${wedding.brideName} & ${wedding.groomName}`
      : 'Our Wedding';

  const officialVenue =
    venues.find((v) => v.isSelectedOfficialVenue) ||
    venues.find((v) => v.tourStatus === 'selected') ||
    null;
  const primaryVenueLabel = officialVenue?.name || wedding?.venueName || 'Venue TBD';
  const sangeetVenueLabel = officialSangeetVenue
    ? `${officialSangeetVenue.name} (${officialSangeetVenue.city}, ${officialSangeetVenue.state})`
    : 'Not selected yet';

  // Compute summary metrics for cached formula results (essential for Google Sheets & mobile previews!)
  const totalGuestsAdults = guests.reduce((s, g) => s + (g.adultsCount || 0), 0);
  const totalGuestsKids = guests.reduce((s, g) => s + (g.kidsCount || 0), 0);
  const totalGuestsHeadcount = totalGuestsAdults + totalGuestsKids;
  const tierACount = guests.filter((g) => (g.tier || 'A') === 'A').reduce((s, g) => s + (g.adultsCount || 0) + (g.kidsCount || 0), 0);
  const tierBCount = guests.filter((g) => g.tier === 'B').reduce((s, g) => s + (g.adultsCount || 0) + (g.kidsCount || 0), 0);
  const tierCCount = guests.filter((g) => g.tier === 'C').reduce((s, g) => s + (g.adultsCount || 0) + (g.kidsCount || 0), 0);

  const totalEstimated = budgetItems.reduce((s, b) => s + (b.estimatedCost || 0), 0);
  const totalActual = budgetItems.reduce((s, b) => s + (b.actualCost || 0), 0);
  const totalPaid = budgetItems.reduce((s, b) => s + (b.paidAmount || 0), 0);
  const totalRemaining = totalActual - totalPaid;
  const targetBudget = wedding?.targetBudget || 0;
  const budgetBuffer = targetBudget - totalActual;

  const budgetDataEndRow = Math.max(2, 1 + budgetItems.length);
  const guestDataEndRow = Math.max(2, 1 + guests.length);
  const vendorDataEndRow = Math.max(2, 1 + vendors.length);

  // ==========================================================================
  // 1. OVERVIEW & SUMMARY (EXECUTIVE DASHBOARD)
  // ==========================================================================
  const ov = wb.addWorksheet('Overview & Summary', {
    properties: { tabColor: { argb: COLORS.maroonHeader } },
    views: [{ showGridLines: true }],
    pageSetup: { orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
  });

  ov.getColumn(1).width = 30;
  ov.getColumn(2).width = 36;
  ov.getColumn(3).width = 4;
  ov.getColumn(4).width = 30;
  ov.getColumn(5).width = 24;

  // Title Banner
  ov.mergeCells('A1:E1');
  const titleCell = ov.getCell('A1');
  titleCell.value = `✨ ${coupleTitle.toUpperCase()} — WEDDING MASTER PLANNER`;
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.maroonDark } };
  titleCell.font = { name: FONT_FAMILY, size: 16, bold: true, color: { argb: COLORS.goldSoft } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  ov.getRow(1).height = 38;

  ov.mergeCells('A2:E2');
  const subCell = ov.getCell('A2');
  subCell.value = `Exported from Vivaah on ${new Date().toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })}  •  Excel & Google Sheets Compatible (Live Formulas Included)`;
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.ivoryBg } };
  subCell.font = { name: FONT_FAMILY, size: 10, italic: true, color: { argb: COLORS.textMuted } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  subCell.border = { bottom: { style: 'medium', color: { argb: COLORS.goldAccent } } };
  ov.getRow(2).height = 22;

  ov.addRow([]);

  // Section Headers (Row 4)
  ov.mergeCells('A4:B4');
  const secLeft = ov.getCell('A4');
  secLeft.value = 'WEDDING PROFILE & VENUES';
  secLeft.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.charcoalHeader } };
  secLeft.font = { name: FONT_FAMILY, size: 11, bold: true, color: { argb: COLORS.white } };
  secLeft.alignment = { vertical: 'middle', indent: 1 };

  ov.mergeCells('D4:E4');
  const secRight = ov.getCell('D4');
  secRight.value = isReadOnly ? 'GUEST & PLANNING SNAPSHOT' : 'LIVE FINANCIAL SNAPSHOT';
  secRight.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.maroonHeader } };
  secRight.font = { name: FONT_FAMILY, size: 11, bold: true, color: { argb: COLORS.white } };
  secRight.alignment = { vertical: 'middle', indent: 1 };
  ov.getRow(4).height = 25;

  const profilePairs: Array<[string, string | number]> = [
    ['Couple:', coupleTitle],
    ['Cultural Tradition:', wedding?.tradition === 'south_indian' ? 'South Indian' : wedding?.tradition === 'fusion_mixed' ? 'Cross-Cultural / Fusion' : 'Traditional Desi'],
    ['Start Date:', wedding?.startDate || 'TBD'],
    ['End Date:', wedding?.endDate || 'TBD'],
    ['City / Metro:', wedding?.city || 'TBD'],
    ['Official Wedding Venue:', primaryVenueLabel],
    ['Official Sangeet Venue:', sangeetVenueLabel],
    ['Wedding Hashtag:', wedding?.hashtag || '—'],
    ['Currency:', currencyCode],
  ];

  const kpiPairs: Array<{ label: string; value: any; isCurrency?: boolean; isPercent?: boolean; highlight?: 'green' | 'rose' | 'gold' }> = isReadOnly
    ? [
        { label: 'Total Ceremonies / Events', value: events.length },
        { label: 'Total Guest Cards', value: guests.length },
        { label: 'Total Headcount (Adults + Kids)', value: guests.length > 0 ? { formula: `SUM('Guest List'!H2:H${guestDataEndRow})`, result: totalGuestsHeadcount } : 0 },
        { label: 'Tier A (Must Invite) People', value: tierACount, highlight: 'green' },
        { label: 'Tier B (If Space Allows) People', value: tierBCount, highlight: 'gold' },
        { label: 'Tier C (Backup) People', value: tierCCount },
        { label: 'Vendors Tracked', value: vendors.length },
        { label: 'Hotel Rooms Tracked', value: rooms.length },
        { label: 'Financial Privacy', value: 'Hidden (View-Only)' },
      ]
    : [
        { label: 'Target Budget Cap', value: targetBudget, isCurrency: true },
        {
          label: 'Total Estimated Cost',
          value: budgetItems.length > 0 ? { formula: `SUM('Budget & Payments'!C2:C${budgetDataEndRow})`, result: totalEstimated } : 0,
          isCurrency: true,
        },
        {
          label: 'Total Actual / Committed',
          value: budgetItems.length > 0 ? { formula: `SUM('Budget & Payments'!D2:D${budgetDataEndRow})`, result: totalActual } : 0,
          isCurrency: true,
          highlight: 'gold',
        },
        {
          label: 'Total Paid to Date',
          value: budgetItems.length > 0 ? { formula: `SUM('Budget & Payments'!E2:E${budgetDataEndRow})`, result: totalPaid } : 0,
          isCurrency: true,
          highlight: 'green',
        },
        {
          label: 'Remaining Balance Due',
          value: budgetItems.length > 0 ? { formula: `SUM('Budget & Payments'!F2:F${budgetDataEndRow})`, result: totalRemaining } : 0,
          isCurrency: true,
          highlight: totalRemaining > 0 ? 'rose' : 'green',
        },
        {
          label: 'Budget Buffer Remaining',
          value: { formula: 'E5-E7', result: budgetBuffer },
          isCurrency: true,
          highlight: budgetBuffer >= 0 ? 'green' : 'rose',
        },
        {
          label: '% of Committed Paid',
          value: { formula: 'IFERROR(E8/E7,0)', result: totalActual > 0 ? totalPaid / totalActual : 0 },
          isPercent: true,
        },
        {
          label: 'Total Headcount (Guests)',
          value: guests.length > 0 ? { formula: `SUM('Guest List'!H2:H${guestDataEndRow})`, result: totalGuestsHeadcount } : 0,
        },
        { label: 'Stored Contracts in Vault', value: contracts.length },
      ];

  for (let i = 0; i < Math.max(profilePairs.length, kpiPairs.length); i++) {
    const rIdx = 5 + i;
    const row = ov.getRow(rIdx);
    row.height = 22;

    if (profilePairs[i]) {
      const kCell = row.getCell(1);
      const vCell = row.getCell(2);
      kCell.value = profilePairs[i][0];
      vCell.value = profilePairs[i][1];
      kCell.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: COLORS.textMuted } };
      vCell.font = { name: FONT_FAMILY, size: 10, bold: i === 0, color: { argb: COLORS.textDark } };
      kCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.zebraBg } };
      vCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.white } };
      kCell.border = HAIRLINE_BORDER;
      vCell.border = HAIRLINE_BORDER;
      kCell.alignment = { vertical: 'middle', indent: 1 };
      vCell.alignment = { vertical: 'middle' };
    }

    if (kpiPairs[i]) {
      const kpi = kpiPairs[i];
      const lkCell = row.getCell(4);
      const lvCell = row.getCell(5);
      lkCell.value = kpi.label;
      lvCell.value = kpi.value;
      lkCell.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: COLORS.textMuted } };
      lkCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.zebraBg } };
      lkCell.border = HAIRLINE_BORDER;
      lkCell.alignment = { vertical: 'middle', indent: 1 };

      const hlBg =
        kpi.highlight === 'green'
          ? COLORS.emeraldBg
          : kpi.highlight === 'rose'
          ? COLORS.roseBg
          : kpi.highlight === 'gold'
          ? COLORS.goldSoft
          : COLORS.white;
      const hlFg =
        kpi.highlight === 'green'
          ? COLORS.emeraldText
          : kpi.highlight === 'rose'
          ? COLORS.roseText
          : kpi.highlight === 'gold'
          ? COLORS.amberText
          : COLORS.textDark;

      lvCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: hlBg } };
      lvCell.font = { name: FONT_FAMILY, size: 11, bold: true, color: { argb: hlFg } };
      lvCell.border = HAIRLINE_BORDER;
      lvCell.alignment = { vertical: 'middle', horizontal: 'right' };
      if (kpi.isCurrency) lvCell.numFmt = currFmt;
      if (kpi.isPercent) lvCell.numFmt = '0.0%';
    }
  }

  // Guest Tier Summary Block on Overview (Rows 16-20)
  ov.mergeCells('A16:B16');
  const tierHdr = ov.getCell('A16');
  tierHdr.value = 'GUEST INVITE TIERS SUMMARY';
  tierHdr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0369A1' } };
  tierHdr.font = { name: FONT_FAMILY, size: 10, bold: true, color: { argb: COLORS.white } };
  tierHdr.alignment = { vertical: 'middle', indent: 1 };
  ov.getRow(16).height = 24;

  const tierSummaryRows: Array<[string, any, string]> = [
    ['Tier A — Must Invite (People)', guests.length > 0 ? { formula: `SUMIF('Guest List'!D2:D${guestDataEndRow},"Tier A",'Guest List'!H2:H${guestDataEndRow})`, result: tierACount } : 0, 'Tier A'],
    ['Tier B — If Space Allows (People)', guests.length > 0 ? { formula: `SUMIF('Guest List'!D2:D${guestDataEndRow},"Tier B",'Guest List'!H2:H${guestDataEndRow})`, result: tierBCount } : 0, 'Tier B'],
    ['Tier C — Backup / Waitlist (People)', guests.length > 0 ? { formula: `SUMIF('Guest List'!D2:D${guestDataEndRow},"Tier C",'Guest List'!H2:H${guestDataEndRow})`, result: tierCCount } : 0, 'Tier C'],
  ];

  tierSummaryRows.forEach(([label, formulaVal, pill], i) => {
    const r = ov.getRow(17 + i);
    r.height = 22;
    const c1 = r.getCell(1);
    const c2 = r.getCell(2);
    c1.value = label;
    c2.value = formulaVal;
    applyStatusPill(c1, pill);
    c1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    c1.border = HAIRLINE_BORDER;
    c2.font = { name: FONT_FAMILY, size: 11, bold: true, color: { argb: COLORS.textDark } };
    c2.alignment = { vertical: 'middle', horizontal: 'right' };
    c2.border = HAIRLINE_BORDER;
  });

  // ==========================================================================
  // 2. EVENTS & ITINERARY
  // ==========================================================================
  const eventRows = events.map((ev) => {
    const totalTasks = ev.checklist?.length || 0;
    const doneTasks = (ev.checklist || []).filter((c) => c.isArranged).length;
    return [
      ev.name,
      ev.type,
      ev.date || 'TBD',
      ev.startTime || '',
      ev.endTime || '',
      ev.venueName || 'TBD',
      ev.venueAddress || '',
      ev.dressCode || '',
      ev.coordinatorName || '',
      ev.coordinatorPhone || '',
      totalTasks > 0 ? `${doneTasks}/${totalTasks} Done` : '—',
      ev.description || '',
    ];
  });

  buildStyledTableSheet(wb, 'Events & Itinerary', {
    tabColor: 'FF6D28D9',
    headers: [
      'Event Name',
      'Type',
      'Date',
      'Start Time',
      'End Time',
      'Venue',
      'Address',
      'Dress Code',
      'Coordinator',
      'Phone',
      'Checklist',
      'Notes / Description',
    ],
    rows: eventRows,
    centerCols: [2, 3, 4, 5, 11],
    currencyFormat: currFmt,
  });

  // ==========================================================================
  // 3. EVENT TIMELINES (RUN-OF-SHOW)
  // ==========================================================================
  const timelineRows: any[][] = [];
  events.forEach((ev) => {
    const segs = ev.runOfShow || [];
    if (segs.length === 0) return;
    const startMins = parseTimeToMinutes(ev.startTime || '09:00');
    const schedule = computeTimelineSchedule(segs, startMins);
    schedule.items.forEach((item, idx) => {
      timelineRows.push([
        ev.name,
        ev.date || 'TBD',
        idx + 1,
        item.startLabel,
        item.endLabel,
        item.durationMinutes,
        item.isParallelActive ? 'Parallel' : 'Sequential',
        item.title,
        item.category,
        item.location || ev.venueName || '',
        item.participants || '',
        item.leadPerson || '',
        item.songOrCue || '',
        item.notes || '',
      ]);
    });
  });

  buildStyledTableSheet(wb, 'Event Timelines', {
    tabColor: 'FF4338CA',
    headers: [
      'Event',
      'Date',
      '#',
      'Start',
      'End',
      'Duration (Min)',
      'Timing Mode',
      'Segment / Activity',
      'Category',
      'Location',
      'Participants',
      'Lead / Vendor',
      'Song / DJ Cue',
      'Notes',
    ],
    rows: timelineRows,
    centerCols: [2, 3, 4, 5, 6, 7, 9],
    statusCols: [7],
    currencyFormat: currFmt,
  });

  // ==========================================================================
  // 4. BUDGET & PAYMENTS (OWNER & EDITORS ONLY)
  // ==========================================================================
  if (!isReadOnly) {
    const budgetRows = budgetItems.map((b, idx) => {
      const excelRow = idx + 2;
      const actual = Number(b.actualCost) || 0;
      const paid = Number(b.paidAmount) || 0;
      const rem = actual - paid;
      const pct = actual > 0 ? paid / actual : 0;
      const statusLabel =
        b.status === 'paid' ? 'Paid' : b.status === 'partial' ? 'Partial' : 'Pending';
      return [
        b.title,
        b.category,
        Number(b.estimatedCost) || 0,
        actual,
        paid,
        { formula: `D${excelRow}-E${excelRow}`, result: rem },
        { formula: `IFERROR(E${excelRow}/D${excelRow},0)`, result: pct },
        formatPayerLabel(b.paidBy),
        statusLabel,
        b.dueDate || '',
        b.notes || '',
      ];
    });

    const bLast = budgetItems.length + 1;
    const budgetTotals =
      budgetItems.length > 0
        ? [
            'TOTAL BUDGET',
            `${budgetItems.length} Line Items`,
            { formula: `SUM(C2:C${bLast})`, result: totalEstimated },
            { formula: `SUM(D2:D${bLast})`, result: totalActual },
            { formula: `SUM(E2:E${bLast})`, result: totalPaid },
            { formula: `SUM(F2:F${bLast})`, result: totalRemaining },
            { formula: `IFERROR(E${bLast + 1}/D${bLast + 1},0)`, result: totalActual > 0 ? totalPaid / totalActual : 0 },
            '',
            '',
            '',
            '',
          ]
        : undefined;

    buildStyledTableSheet(wb, 'Budget & Payments', {
      tabColor: 'FF047857',
      headers: [
        'Expense / Vendor Item',
        'Category',
        'Estimated Cost',
        'Actual / Agreed',
        'Paid to Date',
        'Remaining Due',
        '% Paid',
        'Paid By',
        'Status',
        'Next Due Date',
        'Notes',
      ],
      rows: budgetRows,
      currencyCols: [3, 4, 5, 6],
      percentCols: [7],
      centerCols: [8, 9, 10],
      statusCols: [8, 9],
      totalsRow: budgetTotals,
      currencyFormat: currFmt,
    });

    // ========================================================================
    // 5. PAYMENT SCHEDULE & INSTALLMENT LEDGER
    // ========================================================================
    const scheduleRows: any[][] = [];
    const seenMsIds = new Set<string>();
    const pushSchedule = (sourceType: string, sourceTitle: string, list?: BudgetItem['paymentSchedule']) => {
      (list || []).forEach((m) => {
        if (seenMsIds.has(m.id)) return;
        seenMsIds.add(m.id);
        scheduleRows.push([
          sourceTitle,
          sourceType,
          m.label,
          m.dueDate || '',
          Number(m.amount) || 0,
          m.status === 'paid' ? 'Paid' : 'Scheduled',
          formatPayerLabel(m.paidBy),
          m.paymentMethod || '',
          m.paidDate || '',
          m.notes || '',
        ]);
      });
    };
    venues.forEach((v) => pushSchedule('Venue', v.name, v.paymentSchedule));
    budgetItems.forEach((b) => pushSchedule('Budget', b.title, b.paymentSchedule));
    vendors.forEach((v) => pushSchedule('Vendor', v.name, v.paymentSchedule));

    // Also include logged installments if not already represented
    budgetItems.forEach((b) => {
      (b.installments || []).forEach((inst) => {
        scheduleRows.push([
          b.title,
          'Installment Log',
          inst.referenceNote || 'Payment Installment',
          inst.date || '',
          Number(inst.amount) || 0,
          'Paid',
          formatPayerLabel(inst.paidBy),
          inst.paymentMethod || '',
          inst.date || '',
          '',
        ]);
      });
    });

    scheduleRows.sort((a, b) => String(a[3]).localeCompare(String(b[3])));
    const schedTotalAmt = scheduleRows.reduce((s, r) => s + (Number(r[4]) || 0), 0);
    const sLast = scheduleRows.length + 1;

    buildStyledTableSheet(wb, 'Payment Schedule', {
      tabColor: 'FFB45309',
      headers: [
        'Vendor / Venue',
        'Source',
        'Milestone / Reference',
        'Due / Payment Date',
        'Amount',
        'Status',
        'Paid By',
        'Method',
        'Paid Date',
        'Notes',
      ],
      rows: scheduleRows,
      currencyCols: [5],
      centerCols: [2, 4, 6, 7, 8, 9],
      statusCols: [6, 7],
      totalsRow:
        scheduleRows.length > 0
          ? ['TOTAL SCHEDULED & LOGGED', '', `${scheduleRows.length} entries`, '', { formula: `SUM(E2:E${sLast})`, result: schedTotalAmt }, '', '', '', '', '']
          : undefined,
      currencyFormat: currFmt,
    });
  }

  // ==========================================================================
  // 6. VENDORS DIRECTORY
  // ==========================================================================
  const vendorHeaders = isReadOnly
    ? ['Vendor Name', 'Category', 'Status', 'Contact Person', 'Phone', 'Email', 'Deliverables', 'Key Package Specs', 'Notes']
    : [
        'Vendor Name',
        'Category',
        'Status',
        'Agreed Contract',
        'Deposit Paid',
        'Balance Due',
        'Contact Person',
        'Phone',
        'Email',
        'Deliverables',
        'Key Package Specs',
        'Notes',
      ];

  const vendorRows = vendors.map((v, idx) => {
    const excelRow = idx + 2;
    const spec = getVendorCategorySpec(v.category);
    const specsSummary = spec.fields
      .map((f) => {
        const val = v.categoryDetails?.[f.key];
        if (val === undefined || val === '' || val === false) return null;
        return f.type === 'boolean' ? `✓ ${f.shortLabel || f.label}` : `${f.shortLabel || f.label}: ${val}`;
      })
      .filter(Boolean)
      .join(' | ');

    const statusLabel = v.status.charAt(0).toUpperCase() + v.status.slice(1);
    if (isReadOnly) {
      return [
        v.name,
        v.category,
        statusLabel,
        v.contactPerson || '',
        v.phone || '',
        v.email || '',
        (v.deliverables || []).join(', '),
        specsSummary,
        v.notes || '',
      ];
    }
    const agreed = Number(v.agreedAmount) || 0;
    const dep = Number(v.depositPaid) || 0;
    return [
      v.name,
      v.category,
      statusLabel,
      agreed,
      dep,
      { formula: `D${excelRow}-E${excelRow}`, result: Math.max(0, agreed - dep) },
      v.contactPerson || '',
      v.phone || '',
      v.email || '',
      (v.deliverables || []).join(', '),
      specsSummary,
      v.notes || '',
    ];
  });

  const vTotalAgreed = vendors.reduce((s, v) => s + (Number(v.agreedAmount) || 0), 0);
  const vTotalDep = vendors.reduce((s, v) => s + (Number(v.depositPaid) || 0), 0);

  buildStyledTableSheet(wb, 'Vendors Directory', {
    tabColor: 'FFBE123C',
    headers: vendorHeaders,
    rows: vendorRows,
    currencyCols: isReadOnly ? [] : [4, 5, 6],
    centerCols: [3],
    statusCols: [3],
    totalsRow:
      !isReadOnly && vendors.length > 0
        ? [
            'TOTAL VENDORS',
            `${vendors.length} Vendors`,
            '',
            { formula: `SUM(D2:D${vendorDataEndRow})`, result: vTotalAgreed },
            { formula: `SUM(E2:E${vendorDataEndRow})`, result: vTotalDep },
            { formula: `SUM(F2:F${vendorDataEndRow})`, result: Math.max(0, vTotalAgreed - vTotalDep) },
            '',
            '',
            '',
            '',
            '',
            '',
          ]
        : undefined,
    currencyFormat: currFmt,
  });

  // ==========================================================================
  // 7. VENUES
  // ==========================================================================
  const venueHeaders = isReadOnly
    ? ['Venue Name', 'City & State', 'Status', 'Max Ceremony', 'Max Reception', 'Outside Catering', 'Open Flame Havan', 'Baraat Allowed', 'Sound Curfew', 'Notes']
    : ['Venue Name', 'City & State', 'Status', 'Estimated / Contract Total', 'Max Ceremony', 'Max Reception', 'Outside Catering', 'Open Flame Havan', 'Baraat Allowed', 'Sound Curfew', 'Notes'];

  const venueRows = venues.map((v) => {
    const statusLabel = v.isSelectedOfficialVenue ? 'Selected' : v.tourStatus;
    const cost = v.contractAgreedAmount || v.pricing?.estimatedTotalCost || 0;
    const base = [
      v.name,
      `${v.city}, ${v.state}`,
      statusLabel,
      ...(isReadOnly ? [] : [cost]),
      v.desiFeatures?.maxCeremonyCapacity || 0,
      v.desiFeatures?.maxReceptionCapacity || 0,
      v.desiFeatures?.allowsOutsideIndianCatering ? 'Yes' : 'No',
      v.desiFeatures?.allowsOpenFlameHavan ? 'Yes' : 'No',
      v.desiFeatures?.allowsBaraatProcession ? 'Yes' : 'No',
      v.desiFeatures?.soundCurfewTime || '',
      v.contractNotes || v.notes || '',
    ];
    return base;
  });

  if (officialSangeetVenue) {
    venueRows.push([
      `${officialSangeetVenue.name} (Sangeet)`,
      `${officialSangeetVenue.city}, ${officialSangeetVenue.state}`,
      'Selected',
      ...(isReadOnly ? [] : [officialSangeetVenue.estimatedTotalCost || 0]),
      officialSangeetVenue.maxCapacity || 0,
      officialSangeetVenue.maxCapacity || 0,
      officialSangeetVenue.desiFeatures?.cateringPolicy !== 'in_house_indian' ? 'Yes' : 'No',
      'No',
      officialSangeetVenue.desiFeatures?.allowsBhangraDhol ? 'Yes' : 'No',
      officialSangeetVenue.desiFeatures?.soundCurfew || '',
      officialSangeetVenue.tagline || '',
    ]);
  }

  buildStyledTableSheet(wb, 'Venues', {
    tabColor: 'FF0F766E',
    headers: venueHeaders,
    rows: venueRows,
    currencyCols: isReadOnly ? [] : [4],
    centerCols: isReadOnly ? [3, 4, 5, 6, 7, 8, 9] : [3, 5, 6, 7, 8, 9, 10],
    statusCols: isReadOnly ? [3, 6, 7, 8] : [3, 7, 8, 9],
    currencyFormat: currFmt,
  });

  // ==========================================================================
  // 8. GUEST LIST (WITH LIVE HEADCOUNT FORMULAS & EVENT RSVP COLUMNS)
  // ==========================================================================
  const guestHeaders = [
    'Guest / Family Name',
    'Group',
    'Side',
    'Invite Tier',
    'Dietary',
    'Adults',
    'Kids',
    'Total People',
    'City',
    'Phone',
    'Email',
    ...events.map((ev) => `RSVP: ${ev.name}`),
    'Notes',
  ];

  const guestRows = guests.map((g, idx) => {
    const excelRow = idx + 2;
    const adults = Number(g.adultsCount) || 0;
    const kids = Number(g.kidsCount) || 0;
    const tierLabel = `Tier ${g.tier || 'A'}`;
    const sideLabel = g.side === 'bride' ? 'Bride' : g.side === 'groom' ? 'Groom' : 'Mutual';
    return [
      g.name,
      g.familyGroup || 'General',
      sideLabel,
      tierLabel,
      g.dietaryPreference || 'Strict Veg',
      adults,
      kids,
      { formula: `F${excelRow}+G${excelRow}`, result: adults + kids },
      g.city || '',
      g.phone || '',
      g.email || '',
      ...events.map((ev) => g.eventRsvps?.[ev.id] || 'invited'),
      g.notes || '',
    ];
  });

  const rsvpColIndices = events.map((_, i) => 12 + i);
  buildStyledTableSheet(wb, 'Guest List', {
    tabColor: 'FF0369A1',
    headers: guestHeaders,
    rows: guestRows,
    centerCols: [3, 4, 5, 6, 7, 8, ...rsvpColIndices],
    statusCols: [3, 4, ...rsvpColIndices],
    totalsRow:
      guests.length > 0
        ? [
            'TOTAL GUESTS',
            `${guests.length} Cards`,
            '',
            '',
            '',
            { formula: `SUM(F2:F${guestDataEndRow})`, result: totalGuestsAdults },
            { formula: `SUM(G2:G${guestDataEndRow})`, result: totalGuestsKids },
            { formula: `SUM(H2:H${guestDataEndRow})`, result: totalGuestsHeadcount },
            '',
            '',
            '',
            ...events.map((ev, i) => {
              const col = colLetter(12 + i);
              const attendingCount = guests.filter((g) => g.eventRsvps?.[ev.id] === 'attending').length;
              return { formula: `COUNTIF(${col}2:${col}${guestDataEndRow},"attending")`, result: attendingCount };
            }),
            '',
          ]
        : undefined,
    currencyFormat: currFmt,
  });

  // ==========================================================================
  // 9. SEATING CHART (RECEPTION FLOOR PLAN)
  // ==========================================================================
  if (seatingPlan && seatingPlan.tables && seatingPlan.tables.length > 0) {
    const guestMap = new Map(guests.map((g) => [g.id, g]));
    const seatingRows = seatingPlan.tables.map((t, idx) => {
      const excelRow = idx + 2;
      const seatedGuests = (t.assignedGuestIds || [])
        .map((id) => guestMap.get(id))
        .filter((g): g is Guest => Boolean(g));
      const seatsUsed = seatedGuests.reduce((s, g) => s + (g.adultsCount || 1) + (g.kidsCount || 0), 0);
      const cap = t.capacity || seatingPlan.defaultSeatsPerTable || 10;
      return [
        t.label,
        t.zone || 'left',
        cap,
        seatsUsed,
        { formula: `C${excelRow}-D${excelRow}`, result: cap - seatsUsed },
        seatedGuests.map((g) => `${g.name} (${(g.adultsCount || 1) + (g.kidsCount || 0)})`).join(', ') || 'Unassigned',
      ];
    });

    const stLast = seatingRows.length + 1;
    const totCap = seatingPlan.tables.reduce((s, t) => s + (t.capacity || seatingPlan.defaultSeatsPerTable || 10), 0);
    const totUsed = seatingRows.reduce((s, r) => s + (Number(r[3]) || 0), 0);

    buildStyledTableSheet(wb, 'Seating Chart', {
      tabColor: 'FF7C3AED',
      headers: ['Table Name', 'Floor Zone', 'Seat Capacity', 'Seats Assigned', 'Open Seats', 'Assigned Guests'],
      rows: seatingRows,
      centerCols: [2, 3, 4, 5],
      totalsRow: [
        'TOTAL RECEPTION SEATING',
        `${seatingPlan.tables.length} Tables`,
        { formula: `SUM(C2:C${stLast})`, result: totCap },
        { formula: `SUM(D2:D${stLast})`, result: totUsed },
        { formula: `SUM(E2:E${stLast})`, result: totCap - totUsed },
        '',
      ],
      currencyFormat: currFmt,
    });
  }

  // ==========================================================================
  // 10. ROOMS & LOGISTICS
  // ==========================================================================
  const guestById = new Map(guests.map((g) => [g.id, g.name]));
  const roomRows = rooms.map((r) => [
    r.hotelName,
    r.roomNumber,
    r.roomType,
    r.capacity,
    r.checkInDate,
    r.checkOutDate,
    (r.assignedGuestIds || []).map((id) => guestById.get(id) || id).join(', '),
    r.notes || '',
  ]);

  buildStyledTableSheet(wb, 'Rooms & Logistics', {
    tabColor: 'FF334155',
    headers: ['Hotel Name', 'Room #', 'Room Type', 'Capacity', 'Check-In', 'Check-Out', 'Assigned Guests', 'Notes'],
    rows: roomRows,
    centerCols: [2, 3, 4, 5, 6],
    currencyFormat: currFmt,
  });

  // ==========================================================================
  // 11. CONTRACTS VAULT & 12. GIFTS & SHAGUN (OWNER & EDITORS ONLY)
  // ==========================================================================
  if (!isReadOnly) {
    const contractRows = contracts.map((c) => [
      c.title,
      c.category,
      c.linkedName || 'Standalone',
      c.fileName,
      formatFileSize(c.sizeBytes),
      c.uploadedAt ? new Date(c.uploadedAt).toLocaleDateString('en-US') : '',
      c.notes || '',
    ]);

    buildStyledTableSheet(wb, 'Contracts Vault', {
      tabColor: 'FF92400E',
      headers: ['Contract Title', 'Category', 'Linked Vendor / Venue', 'File Name', 'File Size', 'Uploaded On', 'Key Notes'],
      rows: contractRows,
      centerCols: [2, 5, 6],
      currencyFormat: currFmt,
    });

    const shagunRows = shagunRecords.map((s) => [
      s.giverName,
      s.relationship || '',
      s.side === 'bride' ? 'Bride' : s.side === 'groom' ? 'Groom' : 'Mutual',
      s.city || '',
      s.receivedAtEvent || '',
      Number(s.amount) || 0,
      s.giftDescription || '',
      s.thankYouSent ? 'Sent' : 'Pending',
    ]);
    const shTotal = shagunRecords.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
    const shLast = shagunRecords.length + 1;

    buildStyledTableSheet(wb, 'Gifts & Shagun', {
      tabColor: 'FFDB2777',
      headers: ['Giver Name', 'Relationship', 'Side', 'City', 'Event', 'Cash Amount', 'Gift Description', 'Thank-You Note'],
      rows: shagunRows,
      currencyCols: [6],
      centerCols: [3, 8],
      statusCols: [3, 8],
      totalsRow:
        shagunRecords.length > 0
          ? ['TOTAL SHAGUN', `${shagunRecords.length} Records`, '', '', '', { formula: `SUM(F2:F${shLast})`, result: shTotal }, '', '']
          : undefined,
      currencyFormat: currFmt,
    });
  }

  return wb;
}

export async function exportWeddingToExcel(data: ExportWeddingData): Promise<void> {
  const wb = await buildWeddingWorkbook(data);
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });

  const slug =
    data.wedding?.brideName && data.wedding?.groomName
      ? `${data.wedding.brideName}_${data.wedding.groomName}`
          .replace(/[^a-zA-Z0-9_]+/g, '_')
          .replace(/_+/g, '_')
      : 'Vivaah_Wedding_Plan';

  const dateStamp = new Date().toISOString().split('T')[0];
  const fileName = `${slug}_Master_Plan_${dateStamp}.xlsx`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
