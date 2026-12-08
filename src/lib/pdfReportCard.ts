import type {
  ReportCard,
  School,
  SchoolClass,
  SchoolReportTemplate,
  Student,
} from '../shared/types';
import { REPORT_ACCENT_PALETTES, resolveReportTemplate } from './reportTemplates';

export interface PrintableReportEntry {
  card: ReportCard;
  school: School;
  student?: Student;
  schoolClass?: SchoolClass;
  sessionName?: string;
  termName?: string;
}

const PAGE_W = 595.28; // A4 width in pt
const PAGE_H = 841.89; // A4 height in pt
const MARGIN_X = 36;
const MARGIN_TOP = 36;
const MARGIN_BOTTOM = 36;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

function toWinAnsiSafe(input: string): string {
  return String(input ?? '')
    .replace(/\u20A6/g, 'NGN ')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2014/g, '\u0097')
    .replace(/\u2013/g, '\u0096')
    .replace(/\u2022/g, '\u0095')
    .replace(/\u2026/g, '...')
    .replace(/\r?\n/g, ' ');
}

function escapePdfText(input: string): string {
  const safe = toWinAnsiSafe(input);
  let out = '';
  for (let i = 0; i < safe.length; i++) {
    const code = safe.charCodeAt(i);
    if (code === 0x5c) {
      out += '\\\\';
    } else if (code === 0x28) {
      out += '\\(';
    } else if (code === 0x29) {
      out += '\\)';
    } else if (code >= 0x20 && code <= 0x7e) {
      out += safe[i];
    } else if (code >= 0x80 && code <= 0xff) {
      out += '\\' + code.toString(8).padStart(3, '0');
    } else {
      out += '?';
    }
  }
  return out;
}

function approxCharWidth(ch: string, fontSize: number, bold: boolean): number {
  const scale = bold ? 1.05 : 1.0;
  if (ch === ' ' || ch === '.' || ch === ',' || ch === ':' || ch === ';' || ch === 'i' || ch === 'l' || ch === '!' || ch === '|') {
    return 0.28 * fontSize * scale;
  }
  if (ch === 'f' || ch === 'j' || ch === 'r' || ch === 't' || ch === '-' || ch === '(' || ch === ')') {
    return 0.34 * fontSize * scale;
  }
  if (ch === 'm' || ch === 'w' || ch === 'M' || ch === 'W' || ch === '@' || ch === '%') {
    return 0.82 * fontSize * scale;
  }
  if (ch >= 'A' && ch <= 'Z') {
    return 0.66 * fontSize * scale;
  }
  if (ch >= '0' && ch <= '9') {
    return 0.56 * fontSize * scale;
  }
  return 0.52 * fontSize * scale;
}

function measureTextWidth(text: string, fontSize: number, bold = false): number {
  const safe = toWinAnsiSafe(text);
  let w = 0;
  for (let i = 0; i < safe.length; i++) {
    w += approxCharWidth(safe[i], fontSize, bold);
  }
  return w;
}

function truncateToWidth(text: string, maxWidth: number, fontSize: number, bold = false): string {
  const clean = String(text ?? '').trim();
  if (measureTextWidth(clean, fontSize, bold) <= maxWidth) return clean;
  let result = '';
  for (let i = 0; i < clean.length; i++) {
    const candidate = result + clean[i];
    if (measureTextWidth(candidate + '...', fontSize, bold) > maxWidth) {
      return result.trimEnd() + '...';
    }
    result = candidate;
  }
  return result;
}

function wrapText(text: string, maxWidth: number, fontSize: number, bold = false, maxLines = 6): string[] {
  const words = String(text ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  if (words.length === 0) return ['—'];
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (measureTextWidth(candidate, fontSize, bold) <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = word;
      } else {
        lines.push(truncateToWidth(word, maxWidth, fontSize, bold));
        current = '';
      }
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  if (lines.length === maxLines && words.length > 0) {
    lines[lines.length - 1] = truncateToWidth(lines[lines.length - 1], maxWidth, fontSize, bold);
  }
  return lines;
}

function formatDateShort(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

class PdfPageCanvas {
  private ops: string[] = [];
  public y = PAGE_H - MARGIN_TOP;

  setFillRgb(r: number, g: number, b: number) {
    this.ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} rg`);
  }

  setStrokeRgb(r: number, g: number, b: number) {
    this.ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} RG`);
  }

  fillRect(x: number, bottomY: number, w: number, h: number, r: number, g: number, b: number) {
    this.setFillRgb(r, g, b);
    this.ops.push(`${x.toFixed(2)} ${bottomY.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  }

  strokeRect(x: number, bottomY: number, w: number, h: number, r: number, g: number, b: number, lw = 0.75) {
    this.setStrokeRgb(r, g, b);
    this.ops.push(`${lw.toFixed(2)} w ${x.toFixed(2)} ${bottomY.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re S`);
  }

  drawLine(x1: number, y1: number, x2: number, y2: number, r: number, g: number, b: number, lw = 0.75) {
    this.setStrokeRgb(r, g, b);
    this.ops.push(`${lw.toFixed(2)} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  }

  drawText(
    text: string,
    x: number,
    baselineY: number,
    options: {
      font?: 'F1' | 'F2' | 'F3' | 'F4';
      size?: number;
      color?: [number, number, number];
      align?: 'left' | 'right' | 'center';
      boxWidth?: number;
    } = {}
  ) {
    const font = options.font || 'F1';
    const size = options.size || 9;
    const [r, g, b] = options.color || [0.06, 0.09, 0.16];
    const bold = font === 'F2' || font === 'F4';
    const boxW = options.boxWidth ?? 0;

    let drawX = x;
    if (options.align === 'right') {
      const w = measureTextWidth(text, size, bold);
      drawX = boxW > 0 ? x + boxW - w : x - w;
    } else if (options.align === 'center') {
      const w = measureTextWidth(text, size, bold);
      drawX = boxW > 0 ? x + (boxW - w) / 2 : x - w / 2;
    }

    this.setFillRgb(r, g, b);
    this.ops.push(`BT /${font} ${size.toFixed(2)} Tf 1 0 0 1 ${drawX.toFixed(2)} ${baselineY.toFixed(2)} Tm (${escapePdfText(text)}) Tj ET`);
  }

  buildStream(): string {
    return this.ops.join('\n');
  }
}

export function buildReportCardsPdfBytes(
  entries: PrintableReportEntry[],
  templateOverride?: Partial<SchoolReportTemplate>
): Uint8Array {
  const pages: PdfPageCanvas[] = [];

  for (const entry of entries) {
    const { card, school, student, schoolClass, sessionName, termName } = entry;
    const tpl = resolveReportTemplate(templateOverride ?? school.reportTemplate);
    const accent = REPORT_ACCENT_PALETTES[tpl.accentColor];
    const activeScale = card.gradingScaleSnapshot ?? school.gradeScale;
    const activeComponents = card.assessmentConfigSnapshot ?? school.assessmentConfig;
    const layout = tpl.layout;

    const initPageCanvas = (): PdfPageCanvas => {
      const p = new PdfPageCanvas();
      if (layout === 'royal') {
        p.strokeRect(20, 20, PAGE_W - 40, PAGE_H - 40, accent.rgb[0], accent.rgb[1], accent.rgb[2], 1.2);
        p.strokeRect(24, 24, PAGE_W - 48, PAGE_H - 48, 0.78, 0.68, 0.42, 0.6);
      }
      return p;
    };

    let page = initPageCanvas();
    pages.push(page);

    const drawCardHeader = (p: PdfPageCanvas, continued = false) => {
      const headerH = continued ? 42 : layout === 'royal' ? 84 : 78;
      const bottomY = p.y - headerH;

      if (layout === 'modern') {
        p.fillRect(MARGIN_X, bottomY, CONTENT_W, headerH, 0.043, 0.075, 0.125);
        p.fillRect(MARGIN_X, bottomY, CONTENT_W, 3, accent.rgb[0], accent.rgb[1], accent.rgb[2]);
      } else if (layout === 'royal') {
        p.fillRect(MARGIN_X, bottomY, CONTENT_W, headerH, accent.tintRgb[0], accent.tintRgb[1], accent.tintRgb[2]);
        p.strokeRect(MARGIN_X, bottomY, CONTENT_W, headerH, accent.rgb[0], accent.rgb[1], accent.rgb[2], 1.0);
        p.fillRect(MARGIN_X, p.y - 4, CONTENT_W, 4, accent.rgb[0], accent.rgb[1], accent.rgb[2]);
      } else if (layout === 'minimal') {
        p.drawLine(MARGIN_X, p.y, MARGIN_X + CONTENT_W, p.y, accent.rgb[0], accent.rgb[1], accent.rgb[2], 2.0);
        p.drawLine(MARGIN_X, bottomY, MARGIN_X + CONTENT_W, bottomY, 0.85, 0.88, 0.92, 0.75);
      } else {
        // classic
        p.drawLine(MARGIN_X, bottomY + 3, MARGIN_X + CONTENT_W, bottomY + 3, accent.rgb[0], accent.rgb[1], accent.rgb[2], 1.8);
        p.drawLine(MARGIN_X, bottomY, MARGIN_X + CONTENT_W, bottomY, 0.75, 0.8, 0.86, 0.6);
      }

      const inset = layout === 'modern' || layout === 'royal' ? 12 : 0;
      const badgeSize = continued ? 26 : 38;
      const badgeX = MARGIN_X + inset;
      const badgeBottom = p.y - (continued ? 34 : 54);
      const isDarkHeader = layout === 'modern';

      p.fillRect(badgeX, badgeBottom, badgeSize, badgeSize, accent.rgb[0], accent.rgb[1], accent.rgb[2]);
      p.drawText(school.code.slice(0, 2).toUpperCase(), badgeX, badgeBottom + (continued ? 9 : 14), {
        font: 'F4',
        size: continued ? 10 : 12.5,
        color: [1, 1, 1],
        align: 'center',
        boxWidth: badgeSize,
      });

      const titleX = badgeX + badgeSize + 12;
      const rightColW = 178;
      const titleMaxW = CONTENT_W - (titleX - MARGIN_X) - rightColW - 10;

      p.drawText(
        truncateToWidth(school.name.toUpperCase(), titleMaxW, continued ? 11 : 13.5, true),
        titleX,
        p.y - (continued ? 18 : 24),
        {
          font: 'F2',
          size: continued ? 11 : 13.5,
          color: isDarkHeader ? [1, 1, 1] : [0.06, 0.09, 0.16],
        }
      );

      if (!continued) {
        const addr = `${school.address}, ${school.lga}, ${school.state} · ${school.phone}`;
        p.drawText(truncateToWidth(addr, titleMaxW, 8), titleX, p.y - 38, {
          font: 'F1',
          size: 8,
          color: isDarkHeader ? [0.8, 0.84, 0.88] : [0.35, 0.4, 0.48],
        });
        p.drawText(truncateToWidth(`"${school.motto}"`, titleMaxW, 8), titleX, p.y - 51, {
          font: 'F3',
          size: 8,
          color: isDarkHeader ? [0.6, 0.96, 0.89] : accent.rgb,
        });
      } else {
        p.drawText(
          truncateToWidth(`${student?.fullName || card.studentId} (Continued)`, titleMaxW, 8.5),
          titleX,
          p.y - 31,
          {
            font: 'F1',
            size: 8.5,
            color: isDarkHeader ? [0.6, 0.96, 0.89] : [0.35, 0.4, 0.48],
          }
        );
      }

      const rightX = MARGIN_X + CONTENT_W - rightColW - inset;
      p.drawText(`Transcript ID: ${card.id}`, rightX, p.y - (continued ? 18 : 24), {
        font: 'F4',
        size: 7.5,
        color: isDarkHeader ? [0.64, 0.7, 0.78] : [0.42, 0.47, 0.54],
        align: 'right',
        boxWidth: rightColW,
      });
      p.drawText('TERMINAL ACADEMIC REPORT CARD', rightX, p.y - (continued ? 31 : 38), {
        font: 'F2',
        size: 8.5,
        color: isDarkHeader ? [0.42, 0.94, 0.85] : accent.rgb,
        align: 'right',
        boxWidth: rightColW,
      });
      if (!continued) {
        p.drawText(`Version ${card.version} · ${card.status.toUpperCase()}`, rightX, p.y - 51, {
          font: 'F2',
          size: 7.5,
          color: isDarkHeader ? [0.85, 0.9, 0.94] : [0.32, 0.38, 0.46],
          align: 'right',
          boxWidth: rightColW,
        });
      }

      p.y = bottomY - 12;
    };

    drawCardHeader(page, false);

    // Performance KPI Banner Strip
    const attendancePct =
      card.attendanceTotalDays > 0
        ? Math.round((card.attendanceDaysPresent / card.attendanceTotalDays) * 100)
        : 0;
    const passedSubjects = card.subjects.filter((s) => Number(s.total) >= 40).length;
    const kpis: { label: string; value: string; accentHighlight?: boolean }[] = [
      { label: 'OVERALL AVERAGE', value: `${card.overallAverage}%`, accentHighlight: true },
      { label: 'TOTAL SCORE', value: `${card.overallTotal} pts` },
      {
        label: 'CLASS POSITION',
        value:
          school.showClassPosition && card.positionInClass
            ? `${card.positionInClass} of ${card.totalStudentsInClass}`
            : `${card.totalStudentsInClass} Students`,
      },
      {
        label: 'SUBJECTS PASSED',
        value: `${passedSubjects} / ${card.subjects.length}`,
      },
      ...(tpl.showAttendanceSummary
        ? [{ label: 'ATTENDANCE RATE', value: `${attendancePct}% (${card.attendanceDaysPresent}/${card.attendanceTotalDays}d)` }]
        : [{ label: 'RESULT STATUS', value: card.status }]),
    ];

    const kpiW = CONTENT_W / kpis.length;
    const kpiH = 34;
    const kpiBottom = page.y - kpiH;
    kpis.forEach((k, idx) => {
      const kx = MARGIN_X + idx * kpiW;
      const bg = k.accentHighlight ? accent.tintRgb : [0.973, 0.98, 0.988];
      page.fillRect(kx, kpiBottom, kpiW, kpiH, bg[0], bg[1], bg[2]);
      page.strokeRect(kx, kpiBottom, kpiW, kpiH, 0.84, 0.87, 0.91, 0.55);
      page.drawText(k.label, kx + 7, kpiBottom + 21, {
        font: 'F2',
        size: 6.5,
        color: [0.42, 0.47, 0.54],
      });
      page.drawText(truncateToWidth(k.value, kpiW - 14, 9.5, true), kx + 7, kpiBottom + 8, {
        font: 'F2',
        size: 9.5,
        color: k.accentHighlight ? accent.rgb : [0.06, 0.09, 0.16],
      });
    });
    page.y = kpiBottom - 10;

    // Student Bio Grid (3 columns x 2 rows)
    const metaCells: { label: string; value: string }[] = [
      { label: 'Student Name', value: student?.fullName || card.studentId },
      { label: 'Admission Number', value: student?.admissionNo || '—' },
      { label: 'Class & Arm', value: `${schoolClass?.name || card.classId} · Arm ${card.arm}` },
      { label: 'Academic Session', value: sessionName || '—' },
      { label: 'Academic Term', value: termName || '—' },
      { label: 'Gender / Student ID', value: `${student?.gender || '—'} · ${card.studentId}` },
    ];

    const colW = CONTENT_W / 3;
    const cellH = 30;
    for (let row = 0; row < 2; row++) {
      const rowBottom = page.y - cellH;
      for (let col = 0; col < 3; col++) {
        const cell = metaCells[row * 3 + col];
        const cellX = MARGIN_X + col * colW;
        if (layout !== 'minimal') {
          page.fillRect(cellX, rowBottom, colW, cellH, 1, 1, 1);
          page.strokeRect(cellX, rowBottom, colW, cellH, 0.86, 0.89, 0.92, 0.5);
        } else {
          page.drawLine(cellX, rowBottom, cellX + colW, rowBottom, 0.88, 0.9, 0.93, 0.5);
        }
        page.drawText(cell.label, cellX + 8, rowBottom + 19, {
          font: 'F1',
          size: 7.2,
          color: [0.45, 0.5, 0.57],
        });
        page.drawText(truncateToWidth(cell.value, colW - 16, 8.8, true), cellX + 8, rowBottom + 7, {
          font: 'F2',
          size: 8.8,
          color: [0.06, 0.09, 0.16],
        });
      }
      page.y = rowBottom;
    }

    page.y -= 12;

    // Subject Table Columns
    const compCount = activeComponents.length;
    const compW = Math.min(54, Math.max(38, Math.floor(175 / Math.max(1, compCount))));
    const totalW = 42;
    const classAvgW = tpl.showClassAverage ? 48 : 0;
    const gradeW = 36;
    const flexRemaining = CONTENT_W - compCount * compW - totalW - classAvgW - gradeW;
    const subjectW = Math.max(115, Math.round(flexRemaining * 0.56));
    const remarkW = Math.max(85, flexRemaining - subjectW);

    const columns: {
      key: string;
      label: string;
      width: number;
      align: 'left' | 'right' | 'center';
    }[] = [
      { key: 'subject', label: 'Subject', width: subjectW, align: 'left' },
      ...activeComponents.map((c) => ({
        key: `comp:${c.id}`,
        label: `${truncateToWidth(c.name, compW - 8, 7.2, true)} (${c.maxScore})`,
        width: compW,
        align: 'right' as const,
      })),
      { key: 'total', label: 'Total', width: totalW, align: 'right' },
      ...(tpl.showClassAverage
        ? [{ key: 'classAvg', label: 'Class Avg', width: classAvgW, align: 'right' as const }]
        : []),
      { key: 'grade', label: 'Grade', width: gradeW, align: 'center' },
      { key: 'remark', label: 'Remark', width: remarkW, align: 'left' },
    ];

    const drawTableHeader = (p: PdfPageCanvas) => {
      const headerH = 22;
      const bottomY = p.y - headerH;
      if (layout === 'modern' || layout === 'royal') {
        p.fillRect(MARGIN_X, bottomY, CONTENT_W, headerH, accent.rgb[0], accent.rgb[1], accent.rgb[2]);
      } else {
        p.fillRect(MARGIN_X, bottomY, CONTENT_W, headerH, 0.945, 0.961, 0.976);
        p.strokeRect(MARGIN_X, bottomY, CONTENT_W, headerH, 0.78, 0.82, 0.87, 0.75);
      }
      const headerColor: [number, number, number] =
        layout === 'modern' || layout === 'royal' ? [1, 1, 1] : [0.2, 0.25, 0.33];

      let cursorX = MARGIN_X;
      for (const col of columns) {
        const padX = col.align === 'left' ? 6 : 4;
        p.drawText(
          truncateToWidth(col.label, col.width - padX * 2, 7.4, true),
          cursorX + (col.align === 'left' ? padX : 0),
          bottomY + 7.5,
          {
            font: 'F2',
            size: 7.4,
            color: headerColor,
            align: col.align,
            boxWidth: col.align === 'left' ? col.width - padX : col.width - (col.align === 'right' ? padX : 0),
          }
        );
        cursorX += col.width;
      }
      p.y = bottomY;
    };

    drawTableHeader(page);

    const rowH = 19.5;
    card.subjects.forEach((subj, idx) => {
      if (page.y - rowH < MARGIN_BOTTOM + 44) {
        page = initPageCanvas();
        pages.push(page);
        drawCardHeader(page, true);
        drawTableHeader(page);
      }

      const bottomY = page.y - rowH;
      if (idx % 2 === 1) {
        page.fillRect(MARGIN_X, bottomY, CONTENT_W, rowH, 0.98, 0.984, 0.992);
      }
      if (layout === 'minimal') {
        page.drawLine(MARGIN_X, bottomY, MARGIN_X + CONTENT_W, bottomY, 0.88, 0.9, 0.93, 0.45);
      } else {
        page.strokeRect(MARGIN_X, bottomY, CONTENT_W, rowH, 0.87, 0.89, 0.92, 0.45);
      }

      let cursorX = MARGIN_X;
      for (const col of columns) {
        if (col.key === 'subject') {
          page.drawText(truncateToWidth(subj.subjectName, col.width - 12, 8.1, true), cursorX + 6, bottomY + 6.3, {
            font: 'F2',
            size: 8.1,
            color: [0.06, 0.09, 0.16],
          });
        } else if (col.key.startsWith('comp:')) {
          const compId = col.key.slice(5);
          page.drawText(String(subj.scores[compId] ?? 0), cursorX, bottomY + 6.3, {
            font: 'F1',
            size: 8.1,
            color: [0.15, 0.2, 0.28],
            align: 'right',
            boxWidth: col.width - 4,
          });
        } else if (col.key === 'total') {
          page.drawText(String(subj.total), cursorX, bottomY + 6.3, {
            font: 'F2',
            size: 8.3,
            color: [0.06, 0.09, 0.16],
            align: 'right',
            boxWidth: col.width - 4,
          });
        } else if (col.key === 'classAvg') {
          page.drawText(String(subj.classAverage), cursorX, bottomY + 6.3, {
            font: 'F1',
            size: 7.9,
            color: [0.42, 0.47, 0.54],
            align: 'right',
            boxWidth: col.width - 4,
          });
        } else if (col.key === 'grade') {
          page.drawText(subj.grade, cursorX, bottomY + 6.3, {
            font: 'F2',
            size: 8.3,
            color: accent.rgb,
            align: 'center',
            boxWidth: col.width,
          });
        } else if (col.key === 'remark') {
          page.drawText(truncateToWidth(subj.remark, col.width - 12, 7.9), cursorX + 6, bottomY + 6.3, {
            font: 'F1',
            size: 7.9,
            color: [0.28, 0.34, 0.42],
          });
        }
        cursorX += col.width;
      }

      page.y = bottomY;
    });

    page.y -= 10;

    // Grading Key
    if (tpl.showGradingKey && activeScale.length > 0) {
      const keyText =
        'Grading Key: ' +
        activeScale.map((g) => `${g.grade} (${g.minScore}-${g.maxScore})`).join('   ');
      const keyLines = wrapText(keyText, CONTENT_W - 18, 7.6, false, 3);
      const keyBoxH = 11 + keyLines.length * 10.5;
      if (page.y - keyBoxH < MARGIN_BOTTOM + 20) {
        page = initPageCanvas();
        pages.push(page);
        drawCardHeader(page, true);
      }
      const keyBottom = page.y - keyBoxH;
      page.fillRect(MARGIN_X, keyBottom, CONTENT_W, keyBoxH, 0.973, 0.98, 0.988);
      page.strokeRect(MARGIN_X, keyBottom, CONTENT_W, keyBoxH, 0.84, 0.87, 0.91, 0.55);
      keyLines.forEach((line, i) => {
        page.drawText(line, MARGIN_X + 9, page.y - 12.5 - i * 10.5, {
          font: i === 0 ? 'F2' : 'F1',
          size: 7.6,
          color: [0.3, 0.35, 0.44],
        });
      });
      page.y = keyBottom - 10;
    }

    // Teacher & Principal Remarks
    if (tpl.showTeacherComments) {
      const boxW = (CONTENT_W - 12) / 2;
      const teacherLines = wrapText(card.classTeacherComment || '—', boxW - 16, 8.1, false, 4);
      const principalLines = wrapText(card.principalComment || '—', boxW - 16, 8.1, false, 4);
      const maxLines = Math.max(teacherLines.length, principalLines.length);
      const remarkBoxH = 24 + maxLines * 11.2;

      if (page.y - remarkBoxH < MARGIN_BOTTOM + 56) {
        page = initPageCanvas();
        pages.push(page);
        drawCardHeader(page, true);
      }

      const boxBottom = page.y - remarkBoxH;
      const leftX = MARGIN_X;
      const rightX = MARGIN_X + boxW + 12;

      page.strokeRect(leftX, boxBottom, boxW, remarkBoxH, 0.84, 0.87, 0.91, 0.6);
      page.drawText('Class Teacher Remark', leftX + 8, page.y - 12.5, {
        font: 'F2',
        size: 7.6,
        color: accent.rgb,
      });
      teacherLines.forEach((line, i) => {
        page.drawText(line, leftX + 8, page.y - 25 - i * 11.2, {
          font: 'F1',
          size: 8.1,
          color: [0.06, 0.09, 0.16],
        });
      });

      page.strokeRect(rightX, boxBottom, boxW, remarkBoxH, 0.84, 0.87, 0.91, 0.6);
      page.drawText(`${tpl.principalTitle} Remark`, rightX + 8, page.y - 12.5, {
        font: 'F2',
        size: 7.6,
        color: accent.rgb,
      });
      principalLines.forEach((line, i) => {
        page.drawText(line, rightX + 8, page.y - 25 - i * 11.2, {
          font: 'F1',
          size: 8.1,
          color: [0.06, 0.09, 0.16],
        });
      });

      page.y = boxBottom - 14;
    }

    // Footer & Official Signature Block
    if (page.y - 52 < MARGIN_BOTTOM) {
      page = initPageCanvas();
      pages.push(page);
      drawCardHeader(page, true);
    }

    page.drawLine(MARGIN_X, page.y, MARGIN_X + CONTENT_W, page.y, 0.84, 0.87, 0.91, 0.75);
    const footerLines = wrapText(school.reportFooterNote || '', CONTENT_W - 175, 7.9, false, 2);
    footerLines.forEach((line, i) => {
      page.drawText(line, MARGIN_X, page.y - 13 - i * 10.5, {
        font: 'F1',
        size: 7.9,
        color: [0.35, 0.4, 0.48],
      });
    });

    if (card.publishedAt) {
      page.drawText(
        truncateToWidth(
          `Officially Approved by ${card.approvedBy || 'Management'} · Published by ${card.publishedBy || 'School'} on ${formatDateShort(card.publishedAt)}`,
          CONTENT_W - 175,
          7.6,
          true
        ),
        MARGIN_X,
        page.y - 13 - footerLines.length * 10.5 - 3,
        {
          font: 'F2',
          size: 7.6,
          color: accent.rgb,
        }
      );
    }

    const sigLineX1 = MARGIN_X + CONTENT_W - 150;
    const sigLineX2 = MARGIN_X + CONTENT_W;
    page.drawLine(sigLineX1, page.y - 26, sigLineX2, page.y - 26, 0.55, 0.6, 0.68, 0.75);
    page.drawText(`${tpl.principalTitle} Signature & Stamp`, sigLineX1, page.y - 38, {
      font: 'F2',
      size: 7.7,
      color: [0.28, 0.34, 0.42],
      align: 'right',
      boxWidth: 150,
    });
  }

  // Serialize PDF 1.4 with exact byte offsets
  const chunks: string[] = ['%PDF-1.4\n'];
  let byteOffset = chunks[0].length;
  const offsets: number[] = [0];

  const addObject = (id: number, body: string) => {
    offsets[id] = byteOffset;
    const objStr = `${id} 0 obj\n${body}\nendobj\n`;
    chunks.push(objStr);
    byteOffset += objStr.length;
  };

  const firstPageObjId = 7;
  const pageIds: number[] = [];
  for (let i = 0; i < pages.length; i++) {
    pageIds.push(firstPageObjId + i * 2 + 1);
  }

  addObject(1, '<< /Type /Catalog /Pages 2 0 R >>');
  addObject(
    2,
    `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`
  );
  addObject(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  addObject(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  addObject(5, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>');
  addObject(6, '<< /Type /Font /Subtype /Type1 /BaseFont /Courier-Bold /Encoding /WinAnsiEncoding >>');

  pages.forEach((canvas, i) => {
    const contentId = firstPageObjId + i * 2;
    const pageId = contentId + 1;
    const stream = canvas.buildStream();
    addObject(contentId, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
    addObject(
      pageId,
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W.toFixed(2)} ${PAGE_H.toFixed(2)}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R /F4 6 0 R >> >> /Contents ${contentId} 0 R >>`
    );
  });

  const xrefStart = byteOffset;
  const totalObjects = offsets.length;
  const xrefLines = [
    `xref\n0 ${totalObjects}\n`,
    '0000000000 65535 f \n',
    ...offsets.slice(1).map((off) => `${String(off).padStart(10, '0')} 00000 n \n`),
  ];
  const trailer = `trailer\n<< /Size ${totalObjects} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  chunks.push(...xrefLines, trailer);

  const fullAscii = chunks.join('');
  const bytes = new Uint8Array(fullAscii.length);
  for (let i = 0; i < fullAscii.length; i++) {
    bytes[i] = fullAscii.charCodeAt(i) & 0xff;
  }
  return bytes;
}

export function sanitizePdfFilename(name: string): string {
  return (
    name
      .trim()
      .replace(/[^a-zA-Z0-9._-]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'Report_Card'
  );
}

export function downloadReportCardsPdf(
  entries: PrintableReportEntry[],
  filename: string,
  templateOverride?: Partial<SchoolReportTemplate>
): void {
  const bytes = buildReportCardsPdfBytes(entries, templateOverride);
  const blob = new Blob([bytes.buffer as ArrayBuffer], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}
