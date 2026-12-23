import type { Timestamp } from 'firebase/firestore';
import type { ForumCategory, Grade, LetterGrade, ProdiFilter, UserRole } from '../types';

export function clampText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function clampScore(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, Math.round(val * 100) / 100));
}

export function calculateFinalScore(
  attendance: number,
  assignment: number,
  uts: number,
  uas: number
): number {
  const total =
    clampScore(attendance) * 0.1 +
    clampScore(assignment) * 0.2 +
    clampScore(uts) * 0.3 +
    clampScore(uas) * 0.4;
  return Math.round(total * 100) / 100;
}

export function scoreToLetterAndPoint(score: number): {
  letterGrade: LetterGrade;
  gradePoint: number;
} {
  if (score >= 85) return { letterGrade: 'A', gradePoint: 4.0 };
  if (score >= 80) return { letterGrade: 'A-', gradePoint: 3.7 };
  if (score >= 75) return { letterGrade: 'B+', gradePoint: 3.3 };
  if (score >= 70) return { letterGrade: 'B', gradePoint: 3.0 };
  if (score >= 65) return { letterGrade: 'B-', gradePoint: 2.7 };
  if (score >= 60) return { letterGrade: 'C+', gradePoint: 2.3 };
  if (score >= 55) return { letterGrade: 'C', gradePoint: 2.0 };
  if (score >= 45) return { letterGrade: 'D', gradePoint: 1.0 };
  return { letterGrade: 'E', gradePoint: 0.0 };
}

export function calculateIPS(grades: Grade[]): { ips: number; totalSks: number; totalPoints: number } {
  if (grades.length === 0) {
    return { ips: 0, totalSks: 0, totalPoints: 0 };
  }
  let totalSks = 0;
  let totalPoints = 0;
  for (const g of grades) {
    totalSks += g.sks;
    totalPoints += g.gradePoint * g.sks;
  }
  return {
    ips: totalSks > 0 ? Math.round((totalPoints / totalSks) * 100) / 100 : 0,
    totalSks,
    totalPoints: Math.round(totalPoints * 100) / 100,
  };
}

export function generateCleanId(prefix: string): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 20) || 'doc';
  const rand = Math.random().toString(36).slice(2, 8);
  return `${safePrefix}_${Date.now().toString(36)}_${rand}`;
}

export function generateQrToken(courseCode: string, meetingNumber: number): string {
  const code = courseCode.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 6);
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `STAH-${code}-M${String(meetingNumber).padStart(2, '0')}-${rand}`;
}

export function formatTimestamp(ts?: Timestamp): string {
  if (!ts) return 'Baru saja';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(ts.toDate());
  } catch {
    return 'Baru saja';
  }
}

export function formatShortDate(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin SIAKAD',
  manajemen: 'Manajemen Kampus',
  dosen: 'Dosen',
  mahasiswa: 'Mahasiswa',
};

export const PRODI_LABELS: Record<ProdiFilter, string> = {
  PAH: 'Pendidikan Agama Hindu',
  ADK: 'Agama dan Kebudayaan',
  ALL: 'Semua Program Studi',
};

export const FORUM_CATEGORY_LABELS: Record<ForumCategory, string> = {
  diskusi: 'Diskusi Kelas',
  'tanya-jawab': 'Tanya Jawab',
  'refleksi-dharma': 'Refleksi Dharma',
  pengumuman: 'Pengumuman',
};

export const ENROLLMENT_STATUS_META: Record<
  'draft' | 'diajukan' | 'disetujui' | 'ditolak',
  { label: string; className: string }
> = {
  draft: { label: 'Draf', className: 'text-[#525B6B]' },
  diajukan: { label: 'Menunggu Validasi', className: 'text-[#B45309]' },
  disetujui: { label: 'Disetujui', className: 'text-[#15803D]' },
  ditolak: { label: 'Ditolak', className: 'text-[#B91C1C]' },
};
