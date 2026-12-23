import { useState } from 'react';
import { ArrowRight, BookOpen, CalendarCheck, GraduationCap, MessageSquare, QrCode, ShieldCheck } from 'lucide-react';
import { CAMPUS_IMAGES } from '../types';
import { ImageWithFallback } from './ImageWithFallback';

interface LoginViewProps {
  onLogin: () => Promise<void>;
  error: string | null;
  loading: boolean;
}

export function LoginView({ onLogin, error, loading }: LoginViewProps) {
  const [selectedGuide, setSelectedGuide] = useState<'admin' | 'manajemen' | 'dosen' | 'mahasiswa'>('mahasiswa');

  const roleDetails: Record<
    'admin' | 'manajemen' | 'dosen' | 'mahasiswa',
    { title: string; summary: string }
  > = {
    admin: {
      title: 'Admin SIAKAD',
      summary: 'Kelola pengguna dan peran, program studi, kurikulum mata kuliah, validasi KRS, serta pengumuman resmi kampus.',
    },
    manajemen: {
      title: 'Manajemen Kampus',
      summary: 'Pantau statistik mahasiswa aktif, rasio kehadiran, distribusi nilai antara Prodi PAH dan ADK, serta evaluasi akademik.',
    },
    dosen: {
      title: 'Dosen Pengampu',
      summary: 'Unggah materi dan tugas LMS, buka sesi presensi QR Code per pertemuan, input rekap nilai akhir, dan moderasi diskusi.',
    },
    mahasiswa: {
      title: 'Mahasiswa',
      summary: 'Susun KRS online, akses ruang kelas dan kumpulkan tugas LMS, pindai presensi QR Code, cek KHS/IPK, dan aktif berdiskusi.',
    },
  };

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-12 items-stretch bg-[#F6F7F9]">
      {/* Left Institutional Architectural Hero */}
      <div className="relative lg:col-span-7 min-h-[380px] lg:min-h-screen overflow-hidden flex flex-col justify-between bg-[#162235]">
        <ImageWithFallback
          src={CAMPUS_IMAGES.hero}
          alt="Kampus Sekolah Tinggi Agama Hindu Shantika Dharma Malang"
          className="absolute inset-0 w-full h-full object-cover"
          fallbackLabel="STAH Shantika Dharma Malang"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-[#162235]/95 via-[#162235]/45 to-[#162235]/35"
          aria-hidden="true"
        />

        <div className="relative z-10 p-8 lg:p-12 flex items-center gap-4">
          <div className="w-12 h-12 rounded-lg overflow-hidden border border-white/20 shrink-0 bg-[#162235]">
            <ImageWithFallback
              src={CAMPUS_IMAGES.emblem}
              alt="Lambang STAH Shantika Dharma Malang"
              className="w-full h-full object-cover"
            />
          </div>
          <div>
            <p className="text-xs font-medium tracking-wide text-amber-200">
              Portal Akademik Terpadu
            </p>
            <p className="text-sm font-semibold text-white">
              STAH Shantika Dharma Malang
            </p>
          </div>
        </div>

        <div className="relative z-10 p-8 lg:p-12 max-w-2xl">
          <h1 className="font-display text-3xl lg:text-5xl font-semibold text-white leading-[1.12] tracking-tight mb-5">
            Sistem Informasi Akademik dan Learning Management System
          </h1>
          <p className="text-sm lg:text-base text-slate-200 leading-relaxed mb-8 max-w-xl">
            Satu ruang kerja terintegrasi bagi seluruh civitas akademika Sekolah Tinggi Agama Hindu Shantika Dharma Malang untuk mengelola perkuliahan, KRS, presensi QR, penilaian, dan refleksi dharma.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-6 border-t border-white/20">
            <div>
              <p className="text-xs font-mono text-amber-300 mb-1">S1 · PAH-S1</p>
              <p className="text-sm font-semibold text-white">Pendidikan Agama Hindu</p>
              <p className="text-xs text-slate-300 mt-1">Pedagogi, Filsafat Weda, dan Susila</p>
            </div>
            <div>
              <p className="text-xs font-mono text-amber-300 mb-1">S1 · ADK-S1</p>
              <p className="text-sm font-semibold text-white">Agama dan Kebudayaan</p>
              <p className="text-xs text-slate-300 mt-1">Antropologi, Epigrafi, dan Sastra Lontar</p>
            </div>
          </div>
        </div>
      </div>

      {/* Right Authentication Panel */}
      <div className="lg:col-span-5 flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-14 bg-white border-t lg:border-t-0 lg:border-l border-[#E3E6EC]">
        <div className="w-full max-w-md mx-auto">
          <div className="mb-8">
            <h2 className="font-display text-2xl lg:text-3xl font-semibold text-[#111827] tracking-tight mb-2">
              Masuk ke Portal Kampus
            </h2>
            <p className="text-sm text-[#525B6B] leading-relaxed">
              Gunakan akun Google institusi atau pribadi Anda. Sistem akan menyesuaikan hak akses sesuai peran yang terdaftar di pangkalan data kampus.
            </p>
          </div>

          {error && (
            <div className="mb-6 p-4 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800">
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={onLogin}
            disabled={loading}
            className="w-full flex items-center justify-center gap-3 px-5 py-3.5 rounded-lg bg-[#162235] text-white text-sm font-medium hover:bg-[#1F2E46] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap"
          >
            {loading ? (
              <span>Menghubungkan ke Google...</span>
            ) : (
              <>
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#EA4335"
                    d="M12 10.2v3.9h5.5c-.2 1.2-1.5 3.6-5.5 3.6-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.9 3 14.7 2 12 2 6.5 2 2 6.5 2 12s4.5 10 10 10c5.8 0 9.6-4.1 9.6-9.8 0-.7-.1-1.2-.2-1.7H12z"
                  />
                </svg>
                <span>Masuk dengan Akun Google</span>
                <ArrowRight className="w-4 h-4 ml-auto" />
              </>
            )}
          </button>

          {/* Interactive Role Access Guide */}
          <div className="mt-10 pt-8 border-t border-[#E3E6EC]">
            <p className="text-xs font-medium text-[#525B6B] mb-3">
              Cakupan Peran Pengguna
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 p-1 bg-[#F6F7F9] rounded-lg border border-[#E3E6EC] mb-4">
              {(['mahasiswa', 'dosen', 'manajemen', 'admin'] as const).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setSelectedGuide(r)}
                  className={`px-2 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    selectedGuide === r
                      ? 'bg-white text-[#111827] border border-[#E3E6EC]'
                      : 'text-[#525B6B] hover:text-[#111827]'
                  }`}
                >
                  {r === 'admin'
                    ? 'Admin'
                    : r === 'manajemen'
                    ? 'Manajemen'
                    : r === 'dosen'
                    ? 'Dosen'
                    : 'Mahasiswa'}
                </button>
              ))}
            </div>
            <div className="text-sm text-[#111827]">
              <p className="font-semibold mb-1">{roleDetails[selectedGuide].title}</p>
              <p className="text-xs text-[#525B6B] leading-relaxed">
                {roleDetails[selectedGuide].summary}
              </p>
            </div>
          </div>

          {/* Integrated Feature List */}
          <div className="mt-8 pt-6 border-t border-[#E3E6EC] grid grid-cols-2 gap-y-3 gap-x-4 text-xs text-[#525B6B]">
            <div className="flex items-center gap-2">
              <BookOpen className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
              <span>LMS Materi &amp; Tugas</span>
            </div>
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
              <span>KRS Online Tervalidasi</span>
            </div>
            <div className="flex items-center gap-2">
              <QrCode className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
              <span>Presensi QR Code</span>
            </div>
            <div className="flex items-center gap-2">
              <GraduationCap className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
              <span>Rekap Nilai &amp; KHS</span>
            </div>
            <div className="flex items-center gap-2">
              <MessageSquare className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
              <span>Forum Diskusi Kelas</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-3.5 h-3.5 text-[#B45309] shrink-0" />
              <span>Akses Berbasis Peran</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
