import type { Student, StudentEducation, StudentFamily, StudentHealth } from '../types/bisd';

export function makeSafeId(prefix = 'id'): string {
  const cleanPrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'id';
  const rand = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
    : Math.random().toString(36).slice(2, 12);
  return `${cleanPrefix}_${Date.now().toString(36)}_${rand}`;
}

export function makeIndexKey(prefix: 'nis' | 'nisn', raw: string): string {
  const sanitized = raw.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
  return `${prefix}_${sanitized}`.slice(0, 120);
}

export function clipStr(value: unknown, maxLen: number): string {
  if (value === null || value === undefined) return '';
  return String(value).trim().slice(0, maxLen);
}

export function toOptionalStr(value: unknown, maxLen: number): string | undefined {
  const s = clipStr(value, maxLen);
  return s.length > 0 ? s : undefined;
}

export function toOptionalNum(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

export function isSafeHttpUrl(url?: string): boolean {
  if (!url) return false;
  if (url.startsWith('/assets/') || url.startsWith('/src/assets/')) return true;
  if (url.startsWith('idb://')) return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function csvCell(value: unknown): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function calculateCompleteness(
  student: Partial<Student>,
  family?: Partial<StudentFamily>,
  education?: Partial<StudentEducation>,
  health?: Partial<StudentHealth>
): number {
  const checks: unknown[] = [
    student.nis,
    student.nisn,
    student.fullName,
    student.gender,
    student.birthPlace,
    student.birthDate,
    student.religion,
    student.address,
    student.phone,
    family?.fatherName,
    family?.fatherOccupation,
    family?.motherName,
    family?.motherOccupation,
    education?.originSchool,
    education?.acceptedDate,
    health?.bloodType,
  ];
  const filled = checks.filter((v) => v !== undefined && v !== null && String(v).trim() !== '').length;
  return Math.round((filled / checks.length) * 100);
}

export function formatDateId(dateStr?: string): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function formatTimestampId(value: unknown): string {
  if (!value) return '—';
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    const d = (value as { toDate: () => Date }).toDate();
    return d.toLocaleString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) {
      return d.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    }
  }
  return '—';
}

export function stripUndefined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const result: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      result[k] = v;
    }
  }
  return result as Partial<T>;
}

export const RELIGIONS = ['Islam', 'Kristen Protestan', 'Katolik', 'Hindu', 'Buddha', 'Konghucu', 'Lainnya'];
export const EDUCATION_LEVELS = ['Tidak Sekolah', 'SD/MI', 'SMP/MTs', 'SMA/SMK/MA', 'D1/D2/D3', 'D4/S1', 'S2', 'S3'];
export const INCOME_BRACKETS = [
  'Tidak Berpenghasilan',
  '< Rp 1.000.000',
  'Rp 1.000.000 - Rp 2.999.999',
  'Rp 3.000.000 - Rp 4.999.999',
  'Rp 5.000.000 - Rp 9.999.999',
  '>= Rp 10.000.000',
];
export const BLOOD_TYPES = ['A', 'B', 'AB', 'O', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'Belum Diketahui'];
export const ADMISSION_PATHS = ['Zonasi', 'Prestasi', 'Afirmasi', 'Perpindahan Tugas Orang Tua', 'Reguler / Mandiri', 'Mutasi Masuk'];
export const DEFAULT_LOGO = '/assets/aistudio/logo_nobg_preview_photiu.ai_4d55e640.png';
const LEGACY_DEFAULT_LOGO = '/src/assets/images/bisd_emblem_1798432736738.jpg';
export const CAMPUS_HERO = '/src/assets/images/school_campus_hero_1798432735527.jpg';

export function resolveSchoolLogo(url?: string): string {
  const trimmed = url?.trim();
  if (!trimmed || trimmed === LEGACY_DEFAULT_LOGO) return DEFAULT_LOGO;
  return isSafeHttpUrl(trimmed) ? trimmed : DEFAULT_LOGO;
}

export function getYearFilterOptions(existingYears: Array<string | undefined>): string[] {
  const currentYear = new Date().getFullYear();
  let minYear = currentYear - 10;
  let maxYear = currentYear + 10;
  const extras = new Set<string>();

  for (const raw of existingYears) {
    const clean = (raw || '').trim();
    if (!clean) continue;
    if (/^\d{4}$/.test(clean)) {
      const n = Number(clean);
      if (n >= 1900 && n <= 2999) {
        if (n < minYear) minYear = n;
        if (n > maxYear) maxYear = n;
      } else {
        extras.add(clean);
      }
    } else {
      extras.add(clean);
    }
  }

  // Keep continuous range reasonable even if an outlier year exists
  const span = maxYear - minYear;
  const merged = new Set<string>();
  if (span <= 100) {
    for (let y = maxYear; y >= minYear; y--) {
      merged.add(String(y));
    }
  } else {
    for (let y = currentYear + 10; y >= currentYear - 10; y--) {
      merged.add(String(y));
    }
    for (const raw of existingYears) {
      const clean = (raw || '').trim();
      if (clean) merged.add(clean);
    }
  }

  for (const extra of extras) {
    merged.add(extra);
  }

  return Array.from(merged).sort((a, b) => b.localeCompare(a));
}

export function getAcademicYearPresets(): string[] {
  const cur = new Date().getFullYear();
  const presets: string[] = [];
  for (let y = cur - 3; y <= cur + 10; y++) {
    presets.push(`${y}/${y + 1}`);
  }
  return presets;
}

