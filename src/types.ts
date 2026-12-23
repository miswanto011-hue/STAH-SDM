import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'manajemen' | 'dosen' | 'mahasiswa';
export type ProdiId = 'PAH' | 'ADK';
export type ProdiFilter = 'PAH' | 'ADK' | 'ALL';
export type UserStatus = 'aktif' | 'cuti' | 'nonaktif';
export type EnrollmentStatus = 'draft' | 'diajukan' | 'disetujui' | 'ditolak';
export type ModuleType = 'materi' | 'tugas' | 'kuis' | 'video';
export type AttendanceStatus = 'hadir' | 'izin' | 'sakit' | 'alpha';
export type LetterGrade = 'A' | 'A-' | 'B+' | 'B' | 'B-' | 'C+' | 'C' | 'D' | 'E';
export type ForumCategory = 'diskusi' | 'tanya-jawab' | 'pengumuman' | 'refleksi-dharma';

export const LIMITS = {
  NAME: 120,
  CODE: 40,
  TITLE: 180,
  COURSE_NAME: 140,
  SUMMARY: 600,
  BODY: 4000,
  CONTENT: 6000,
  REPLY: 2000,
  ANNOUNCEMENT: 2500,
  DESCRIPTION: 1200,
  URL: 500,
  FEEDBACK: 1000,
  MAX_SKS: 24,
} as const;

export const CURRENT_ACADEMIC_YEAR = '2026/2027 Ganjil';

export interface UserProfile {
  uid: string;
  fullName: string;
  displayCode: string;
  role: UserRole;
  prodiId: ProdiFilter;
  semester: number;
  status: UserStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserPrivateInfo {
  ownerId: string;
  email: string;
  phone?: string;
  address?: string;
  updatedAt?: Timestamp;
}

export interface Prodi {
  id: ProdiId;
  code: string;
  name: string;
  degree: string;
  accreditation: string;
  headName: string;
  description: string;
  totalSksRequired: number;
  updatedAt?: Timestamp;
}

export interface Course {
  id: string;
  code: string;
  name: string;
  prodiId: ProdiId;
  semester: number;
  sks: number;
  dosenId: string;
  dosenName: string;
  scheduleDay: string;
  scheduleTime: string;
  room: string;
  capacity: number;
  enrolledCount: number;
  academicYear: string;
  description: string;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CourseModule {
  id: string;
  courseId: string;
  weekNumber: number;
  title: string;
  type: ModuleType;
  summary: string;
  content: string;
  resourceUrl: string;
  dueDate: string;
  authorId: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Submission {
  id: string;
  courseId: string;
  moduleId: string;
  studentId: string;
  studentName: string;
  studentNim: string;
  answerText: string;
  linkUrl: string;
  score: number;
  feedback: string;
  status: 'submitted' | 'graded';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Enrollment {
  id: string;
  studentId: string;
  studentName: string;
  studentNim: string;
  prodiId: ProdiId;
  courseId: string;
  courseCode: string;
  courseName: string;
  sks: number;
  semester: number;
  academicYear: string;
  dosenId: string;
  status: EnrollmentStatus;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AttendanceSession {
  id: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  dosenId: string;
  dosenName: string;
  meetingNumber: number;
  topic: string;
  qrToken: string;
  dateStr: string;
  expiresAtMs: number;
  isOpen: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AttendanceRecord {
  id: string;
  sessionId: string;
  courseId: string;
  studentId: string;
  studentName: string;
  studentNim: string;
  status: AttendanceStatus;
  method: 'qr' | 'manual';
  createdAt?: Timestamp;
}

export interface Grade {
  id: string;
  studentId: string;
  studentName: string;
  studentNim: string;
  prodiId: ProdiId;
  courseId: string;
  courseCode: string;
  courseName: string;
  sks: number;
  semester: number;
  academicYear: string;
  dosenId: string;
  attendanceScore: number;
  assignmentScore: number;
  utsScore: number;
  uasScore: number;
  finalScore: number;
  letterGrade: LetterGrade;
  gradePoint: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DiscussionThread {
  id: string;
  courseId: string;
  courseName: string;
  prodiId: ProdiFilter;
  title: string;
  body: string;
  category: ForumCategory;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  replyCount: number;
  isPinned: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DiscussionReply {
  id: string;
  threadId: string;
  body: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  createdAt?: Timestamp;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  targetRole: 'ALL' | 'mahasiswa' | 'dosen' | 'manajemen';
  prodiId: ProdiFilter;
  authorId: string;
  authorName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type AppSection =
  | 'overview'
  | 'lms'
  | 'krs'
  | 'presensi'
  | 'nilai'
  | 'forum'
  | 'admin';

export const CAMPUS_IMAGES = {
  hero: '/src/assets/images/campus_hero_shantika_1797998118206.jpg',
  emblem: '/src/assets/images/logo_stah_emblem_1797998118267.jpg',
  pah: '/src/assets/images/prodi_pah_cover_1797998120781.jpg',
  adk: '/src/assets/images/prodi_adk_cover_1797998119156.jpg',
} as const;
