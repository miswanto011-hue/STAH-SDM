import { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Database,
  GraduationCap,
  Megaphone,
  QrCode,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CAMPUS_IMAGES,
  CURRENT_ACADEMIC_YEAR,
  type Announcement,
  type AppSection,
  type AttendanceSession,
  type Course,
  type Enrollment,
  type Grade,
  type Prodi,
  type UserProfile,
  type UserRole,
} from '../types';
import { calculateIPS, formatTimestamp, PRODI_LABELS, ROLE_LABELS } from '../utils/academic';
import { ImageWithFallback } from './ImageWithFallback';

interface OverviewViewProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  prodis: Prodi[];
  courses: Course[];
  enrollments: Enrollment[];
  grades: Grade[];
  sessions: AttendanceSession[];
  announcements: Announcement[];
  campusUsers: UserProfile[];
  isSeeded: boolean;
  onSeed: () => Promise<void>;
  onNavigate: (section: AppSection) => void;
}

export function OverviewView({
  profile,
  effectiveRole,
  prodis,
  courses,
  enrollments,
  grades,
  sessions,
  announcements,
  campusUsers,
  isSeeded,
  onSeed,
  onNavigate,
}: OverviewViewProps) {
  const [seeding, setSeeding] = useState(false);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await onSeed();
    } finally {
      setSeeding(false);
    }
  };

  const pahCourses = courses.filter((c) => c.prodiId === 'PAH');
  const adkCourses = courses.filter((c) => c.prodiId === 'ADK');
  const pendingKrs = enrollments.filter((e) => e.status === 'diajukan');
  const approvedEnrollments = enrollments.filter((e) => e.status === 'disetujui');
  const openSessions = sessions.filter((s) => s.isOpen);
  const myGrades = grades.filter((g) => g.studentId === profile.uid);
  const myEnrollments = enrollments.filter((e) => e.studentId === profile.uid);
  const { ips, totalSks } = calculateIPS(myGrades);
  const myApprovedSks = myEnrollments
    .filter((e) => e.status === 'disetujui')
    .reduce((acc, e) => acc + e.sks, 0);

  const chartData = [
    {
      prodi: 'Pend. Agama Hindu',
      mataKuliah: pahCourses.length,
      peserta: pahCourses.reduce((a, b) => a + b.enrolledCount, 0),
    },
    {
      prodi: 'Agama & Kebudayaan',
      mataKuliah: adkCourses.length,
      peserta: adkCourses.reduce((a, b) => a + b.enrolledCount, 0),
    },
  ];

  const isExecutive = effectiveRole === 'admin' || effectiveRole === 'manajemen';

  return (
    <div className="space-y-8">
      {/* Greeting Header */}
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#B45309] mb-1">
            {CURRENT_ACADEMIC_YEAR} · {ROLE_LABELS[effectiveRole]}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#111827] tracking-tight">
            Om Swastyastu, {profile.fullName}
          </h1>
          <p className="text-sm text-[#525B6B] mt-1">
            {PRODI_LABELS[profile.prodiId]} · Kode {profile.displayCode || '-'}
          </p>
        </div>

        {profile.role === 'admin' && !isSeeded && (
          <button
            type="button"
            onClick={handleSeed}
            disabled={seeding}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#B45309] text-white rounded-lg hover:bg-[#92400E] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Database className="w-4 h-4" />
            {seeding ? 'Mengisi Data...' : 'Inisialisasi Data Kampus STAH'}
          </button>
        )}
      </div>

      {/* Empty Setup Prompt for Admin */}
      {courses.length === 0 && (
        <div className="bg-white border border-[#E3E6EC] rounded-xl p-8 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div>
            <h2 className="text-base font-semibold text-[#111827] mb-1">
              Pangkalan Data Akademik Belum Berisi Kurikulum
            </h2>
            <p className="text-sm text-[#525B6B] max-w-2xl leading-relaxed">
              {profile.role === 'admin'
                ? 'Klik tombol "Inisialisasi Data Kampus STAH" untuk menambahkan 2 Program Studi (Pendidikan Agama Hindu & Agama dan Kebudayaan), 8 mata kuliah contoh, modul LMS, pengumuman, dan topik forum diskusi.'
                : 'Administrator kampus sedang menyiapkan jadwal dan daftar mata kuliah semester ini.'}
            </p>
          </div>
          {profile.role === 'admin' && (
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium bg-[#162235] text-white rounded-lg hover:bg-[#1F2E46] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Database className="w-4 h-4" />
              {seeding ? 'Memproses...' : 'Muat Data Awal'}
            </button>
          )}
        </div>
      )}

      {/* Role-Specific 4-Column KPI Strip (Clean hairline borders, zero card sandwiches) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {isExecutive ? (
          <>
            <div className="bg-white border border-[#E3E6EC] rounded-xl p-5">
              <p className="text-xs text-[#525B6B] mb-2">Total Pengguna Terdaftar</p>
              <p className="text-2xl font-mono font-semibold text-[#111827] tabular-nums">
                {campusUsers.length}
              </p>
              <p className="text-xs text-[#525B6B] mt-1">
                {campusUsers.filter((u) => u.role === 'mahasiswa').length} Mahasiswa ·{' '}
                {campusUsers.filter((u) => u.role === 'dosen').length} Dosen
              </p>
            </div>
            <div className="bg-white border border-[#E3E6EC] rounded-xl p-5">
              <p className="text-xs text-[#525B6B] mb-2">Mata Kuliah Aktif</p>
              <p className="text-2xl font-mono font-semibold text-[#111827] tabular-nums">
                {courses.length}
              </p>
              <p className="text-xs text-[#525B6B] mt-1">
                {pahCourses.length} PAH · {adkCourses.length} ADK
              </p>
            </div>
            <div className="bg-white border border-[#E3E6EC] rounded-xl p-5">
              <p className="text-xs text-[#525B6B] mb-2">KRS Menunggu Validasi</p>
              <p className="text-2xl font-mono font-semibold text-[#B45309] tabular-nums">
                {pendingKrs.length}
              </p>
              <p className="text-xs text-[#525B6B] mt-1">
                {approvedEnrollments.length} Telah Disetujui
              </p>
            </div>
            <div className="bg-white border border-[#E3E6EC] rounded-xl p-5">
              <p className="text-xs text-[#525B6B] mb-2">Sesi Presensi QR Aktif</p>
              <p className="text-2xl font-mono font-semibold text-[#0E4D64] tabular-nums">
                {openSessions.length}
              </p>
              <p className="text-xs text-[#525B6B] mt-1">
                {sessions.length} Total Pertemuan
              </p>
            </div>
          </>
        ) : effectiveRole === 'dosen' ? (
          <>
            <div className="bg-white border border-[#E3E6EC] rounded-xl p-5">
              <p className="text-xs text-[#525B6B] mb-2">Kelas Perkuliahan</p>
              <p className="text-2xl font-mono font-semibold text-[#111827] tabular-nums">
                {courses.length}
              </p>
              <p className="text-xs text-[#525B6B] mt-1">Semester Ganjil 2026/2027</p>
            </div>
            <div className="bg-white border border-[#E3E6EC] rounded-xl p-5">
              <p className="text-xs text-[#525B6B] mb-2">KRS Perlu Disetujui</p>
              <p className="text-2xl font-mono font-semibold text-[#B45309] tabular-nums">
                {pendingKrs.length}
              </p>
              <p className="text-xs text-[#525B6B] mt-1">Pengajuan Mahasiswa</p>
            </div>
            <div className="bg-white border border-[#E3E6EC] rounded-xl p-5">
              <p className="text-xs text-[#525B6B] mb-2">Presensi QR Dibuka</p>
              <p className="text-2xl font-mono font-semibold text-[#0E4D64] tabular-nums">
                {openSessions.length}
              </p>
              <p className="text-xs text-[#525B6B] mt-1">Sesi Berjalan</p>
            </div>
            <div className="bg-white border border-[#E3E6EC] rounded-xl p-5">
              <p className="text-xs text-[#525B6B] mb-2">Rekap Nilai Tercatat</p>
              <p className="text-2xl font-mono font-semibold text-[#111827] tabular-nums">
                {grades.length}
              </p>
              <p className="text-xs text-[#525B6B] mt-1">Entri Mahasiswa</p>
            </div>
          </>
        ) : (
          <>
            <div className="bg-white border border-[#E3E6EC] rounded-xl p-5">
              <p className="text-xs text-[#525B6B] mb-2">IPS Semester</p>
              <p className="text-2xl font-mono font-semibold text-[#111827] tabular-nums">
                {ips.toFixed(2)}
              </p>
              <p className="text-xs text-[#525B6B] mt-1">{totalSks} SKS Dinilai</p>
            </div>
            <div className="bg-white border border-[#E3E6EC] rounded-xl p-5">
              <p className="text-xs text-[#525B6B] mb-2">SKS KRS Disetujui</p>
              <p className="text-2xl font-mono font-semibold text-[#0E4D64] tabular-nums">
                {myApprovedSks}
              </p>
              <p className="text-xs text-[#525B6B] mt-1">Maksimal 24 SKS</p>
            </div>
            <div className="bg-white border border-[#E3E6EC] rounded-xl p-5">
              <p className="text-xs text-[#525B6B] mb-2">KRS Dalam Proses</p>
              <p className="text-2xl font-mono font-semibold text-[#B45309] tabular-nums">
                {myEnrollments.filter((e) => e.status === 'diajukan' || e.status === 'draft').length}
              </p>
              <p className="text-xs text-[#525B6B] mt-1">Draf / Diajukan</p>
            </div>
            <div className="bg-white border border-[#E3E6EC] rounded-xl p-5">
              <p className="text-xs text-[#525B6B] mb-2">Presensi QR Terbuka</p>
              <p className="text-2xl font-mono font-semibold text-[#111827] tabular-nums">
                {openSessions.length}
              </p>
              <p className="text-xs text-[#525B6B] mt-1">Siap Dipindai</p>
            </div>
          </>
        )}
      </div>

      {/* Main Split: Two Programs Showcase + Quick Actions / Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Program Studi Showcase */}
        <div className="lg:col-span-7 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {(['PAH', 'ADK'] as const).map((code) => {
              const p = prodis.find((item) => item.id === code);
              const courseCount = courses.filter((c) => c.prodiId === code).length;
              return (
                <div
                  key={code}
                  className="bg-white border border-[#E3E6EC] rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="aspect-[4/3] w-full bg-[#162235] overflow-hidden">
                    <ImageWithFallback
                      src={code === 'PAH' ? CAMPUS_IMAGES.pah : CAMPUS_IMAGES.adk}
                      alt={p?.name || PRODI_LABELS[code]}
                      className="w-full h-full object-cover"
                      fallbackLabel={PRODI_LABELS[code]}
                    />
                  </div>
                  <div className="p-5 flex-1 flex flex-col">
                    <p className="text-xs font-mono text-[#B45309] mb-1">
                      {p?.code || `${code}-S1`} · {p?.accreditation || 'Terakreditasi'}
                    </p>
                    <h3 className="text-base font-semibold text-[#111827] mb-1.5">
                      {p?.name || PRODI_LABELS[code]}
                    </h3>
                    <p className="text-xs text-[#525B6B] leading-relaxed mb-4 line-clamp-2">
                      {p?.description || 'Program studi sarjana STAH Shantika Dharma Malang.'}
                    </p>
                    <div className="mt-auto pt-3 border-t border-[#E3E6EC] flex items-center justify-between text-xs">
                      <span className="text-[#525B6B] tabular-nums">
                        {courseCount} Mata Kuliah
                      </span>
                      <button
                        type="button"
                        onClick={() => onNavigate('lms')}
                        className="inline-flex items-center gap-1 font-medium text-[#162235] hover:text-[#B45309] transition-colors cursor-pointer"
                      >
                        Buka LMS
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Chart for Executive / Dosen */}
          {(isExecutive || effectiveRole === 'dosen') && courses.length > 0 && (
            <div className="bg-white border border-[#E3E6EC] rounded-xl p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h2 className="text-base font-semibold text-[#111827]">
                    Sebaran Peserta Perkuliahan per Program Studi
                  </h2>
                  <p className="text-xs text-[#525B6B] mt-0.5">
                    Perbandingan kapasitas terisi dan jumlah mata kuliah aktif
                  </p>
                </div>
              </div>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E3E6EC" vertical={false} />
                    <XAxis dataKey="prodi" tick={{ fontSize: 12, fill: '#525B6B' }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fontSize: 12, fill: '#525B6B' }} axisLine={false} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#FFFFFF',
                        border: '1px solid #E3E6EC',
                        borderRadius: '8px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="peserta" name="Total Peserta" fill="#162235" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="mataKuliah" name="Jumlah Mata Kuliah" fill="#B45309" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>

        {/* Right: Quick Shortcuts + Official Announcements */}
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-[#E3E6EC] rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#111827] mb-4">
              Akses Cepat Akademik
            </h2>
            <div className="divide-y divide-[#E3E6EC]">
              {[
                {
                  id: 'krs' as AppSection,
                  label: isExecutive || effectiveRole === 'dosen' ? 'Validasi KRS Mahasiswa' : 'Pengisian KRS Online',
                  desc: isExecutive || effectiveRole === 'dosen' ? `${pendingKrs.length} pengajuan menunggu` : 'Pilih mata kuliah & cetak KRS',
                  icon: CalendarCheck,
                },
                {
                  id: 'presensi' as AppSection,
                  label: effectiveRole === 'mahasiswa' ? 'Pindai Presensi QR Code' : 'Buka Sesi Presensi QR',
                  desc: `${openSessions.length} sesi sedang terbuka`,
                  icon: QrCode,
                },
                {
                  id: 'lms' as AppSection,
                  label: 'Ruang Kelas LMS',
                  desc: 'Materi mingguan, tugas & pengumpulan',
                  icon: BookOpen,
                },
                {
                  id: 'nilai' as AppSection,
                  label: effectiveRole === 'mahasiswa' ? 'Lihat KHS & Rekap Nilai' : 'Input & Rekap Nilai',
                  desc: 'Kalkulasi otomatis IPK dan mutu',
                  icon: GraduationCap,
                },
                ...(isExecutive
                  ? [
                      {
                        id: 'admin' as AppSection,
                        label: 'Manajemen Pengguna & Prodi',
                        desc: 'Atur peran dosen, mahasiswa & kurikulum',
                        icon: Users,
                      },
                    ]
                  : []),
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className="w-full py-3.5 first:pt-0 last:pb-0 flex items-center gap-3.5 text-left group cursor-pointer"
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#F6F7F9] border border-[#E3E6EC] flex items-center justify-center text-[#162235] group-hover:text-[#B45309] transition-colors shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-[#111827] group-hover:text-[#B45309] transition-colors truncate">
                        {item.label}
                      </p>
                      <p className="text-xs text-[#525B6B] truncate">{item.desc}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#525B6B] group-hover:text-[#B45309] shrink-0" />
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-[#E3E6EC] rounded-xl p-6">
            <div className="flex items-center gap-2 mb-4">
              <Megaphone className="w-4 h-4 text-[#B45309]" />
              <h2 className="text-base font-semibold text-[#111827]">
                Pengumuman Kampus
              </h2>
            </div>
            {announcements.length === 0 ? (
              <p className="text-xs text-[#525B6B] leading-relaxed">
                Belum ada pengumuman resmi untuk semester ini.
              </p>
            ) : (
              <div className="divide-y divide-[#E3E6EC]">
                {announcements.slice(0, 4).map((ann) => (
                  <div key={ann.id} className="py-3.5 first:pt-0 last:pb-0">
                    <p className="text-xs text-[#525B6B] mb-1">
                      {PRODI_LABELS[ann.prodiId]} · {formatTimestamp(ann.createdAt)}
                    </p>
                    <h3 className="text-sm font-semibold text-[#111827] mb-1">
                      {ann.title}
                    </h3>
                    <p className="text-xs text-[#525B6B] leading-relaxed line-clamp-3">
                      {ann.body}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
