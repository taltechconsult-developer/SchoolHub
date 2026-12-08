import type {
  ReportTemplateAccent,
  ReportTemplateLayout,
  SchoolReportTemplate,
} from '../shared/types';

export interface ReportTemplatePreset {
  id: ReportTemplateLayout;
  name: string;
  tagline: string;
  description: string;
  badge: string;
}

export interface ReportAccentPalette {
  id: ReportTemplateAccent;
  label: string;
  hex: string;
  darkHex: string;
  tintHex: string;
  rgb: [number, number, number];
  darkRgb: [number, number, number];
  tintRgb: [number, number, number];
}

export const REPORT_TEMPLATE_PRESETS: ReportTemplatePreset[] = [
  {
    id: 'classic',
    name: 'Classic Official Letterhead',
    tagline: 'Double-ruled crest letterhead & formal table',
    description: 'Traditional Nigerian private school transcript with crisp serif-inspired header dividers and structured signatory block.',
    badge: 'Standard',
  },
  {
    id: 'modern',
    name: 'Modern Academic Banner',
    tagline: 'High-contrast dark header & dossier cards',
    description: 'Executive dark slate banner with bright accent highlights, performance KPI tiles, and striped score grid.',
    badge: 'Popular',
  },
  {
    id: 'royal',
    name: 'Royal Prestige Crest',
    tagline: 'Framed certificate border & honour summary',
    description: 'Formal double-bordered institutional certificate layout with motto ribbon, attendance rate pill, and seal block.',
    badge: 'Executive',
  },
  {
    id: 'minimal',
    name: 'Minimalist Swiss Transcript',
    tagline: 'Editorial typography & crisp hairline rules',
    description: 'Ultra-clean distraction-free layout engineered for high-clarity tabular numeric alignment and economical ink usage.',
    badge: 'Clean Print',
  },
];

export const REPORT_ACCENT_PALETTES: Record<ReportTemplateAccent, ReportAccentPalette> = {
  emerald: {
    id: 'emerald',
    label: 'Deep Emerald',
    hex: '#0F4C46',
    darkHex: '#0B3B36',
    tintHex: '#ECFDF5',
    rgb: [0.059, 0.298, 0.275],
    darkRgb: [0.043, 0.231, 0.212],
    tintRgb: [0.925, 0.992, 0.961],
  },
  navy: {
    id: 'navy',
    label: 'Oxford Navy',
    hex: '#1E3A5F',
    darkHex: '#132742',
    tintHex: '#EFF6FF',
    rgb: [0.118, 0.227, 0.373],
    darkRgb: [0.075, 0.153, 0.259],
    tintRgb: [0.937, 0.965, 1.0],
  },
  burgundy: {
    id: 'burgundy',
    label: 'Royal Burgundy',
    hex: '#6D1D3A',
    darkHex: '#4E1228',
    tintHex: '#FDF2F8',
    rgb: [0.427, 0.114, 0.227],
    darkRgb: [0.306, 0.071, 0.157],
    tintRgb: [0.992, 0.949, 0.973],
  },
  slate: {
    id: 'slate',
    label: 'Charcoal Slate',
    hex: '#1E293B',
    darkHex: '#0F172A',
    tintHex: '#F8FAFC',
    rgb: [0.118, 0.161, 0.231],
    darkRgb: [0.059, 0.09, 0.165],
    tintRgb: [0.973, 0.98, 0.988],
  },
};

export function resolveReportTemplate(tpl?: Partial<SchoolReportTemplate> | null): Required<SchoolReportTemplate> {
  const layout: ReportTemplateLayout =
    tpl?.layout === 'modern' ||
    tpl?.layout === 'royal' ||
    tpl?.layout === 'minimal' ||
    tpl?.layout === 'classic'
      ? tpl.layout
      : 'classic';
  const accentColor: ReportTemplateAccent =
    tpl?.accentColor && tpl.accentColor in REPORT_ACCENT_PALETTES
      ? tpl.accentColor
      : 'emerald';

  return {
    layout,
    accentColor,
    showClassAverage: tpl?.showClassAverage ?? true,
    showTeacherComments: tpl?.showTeacherComments ?? true,
    showAttendanceSummary: tpl?.showAttendanceSummary ?? true,
    showGradingKey: tpl?.showGradingKey ?? true,
    principalTitle: (tpl?.principalTitle || 'Principal').trim() || 'Principal',
  };
}
