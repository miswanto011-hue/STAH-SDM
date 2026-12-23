import React, { useState } from 'react';
import { LIMITS, type ProdiId } from '../types';
import { clampText } from '../utils/academic';

interface OnboardingModalProps {
  defaultName: string;
  email: string;
  isAdminUser: boolean;
  onComplete: (data: {
    fullName: string;
    displayCode: string;
    prodiId: ProdiId | 'ALL';
    semester: number;
  }) => Promise<void>;
}

export function OnboardingModal({
  defaultName,
  email,
  isAdminUser,
  onComplete,
}: OnboardingModalProps) {
  const [fullName, setFullName] = useState(defaultName || '');
  const [displayCode, setDisplayCode] = useState(isAdminUser ? 'ADM-001' : '');
  const [prodiId, setProdiId] = useState<ProdiId | 'ALL'>(isAdminUser ? 'ALL' : 'PAH');
  const [semester, setSemester] = useState(isAdminUser ? 0 : 1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedName = clampText(fullName, LIMITS.NAME);
    if (cleanedName.length < 2) {
      setError('Nama lengkap wajib diisi minimal 2 karakter.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onComplete({
        fullName: cleanedName,
        displayCode: clampText(displayCode || (isAdminUser ? 'ADM-001' : 'MHS-BARU'), LIMITS.CODE),
        prodiId,
        semester: isAdminUser ? 0 : Math.max(1, Math.min(8, Number(semester) || 1)),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan profil.');
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center p-6">
      <div className="w-full max-w-lg bg-white border border-[#E3E6EC] rounded-xl p-8">
        <p className="text-xs font-medium text-[#B45309] mb-1">
          STAH Shantika Dharma Malang
        </p>
        <h1 className="font-display text-2xl font-semibold text-[#111827] mb-2">
          Lengkapi Identitas Akademik
        </h1>
        <p className="text-sm text-[#525B6B] mb-6 leading-relaxed">
          {isAdminUser
            ? 'Akun Anda terverifikasi sebagai Administrator Utama SIAKAD. Lengkapi profil sebelum menginisialisasi data kampus.'
            : 'Akun Google Anda terdaftar sebagai Mahasiswa. Admin dapat meningkatkan peran menjadi Dosen atau Manajemen Kampus kapan saja.'}
        </p>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#111827] mb-1.5">
              Email Terverifikasi
            </label>
            <input
              type="text"
              disabled
              value={email}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E3E6EC] bg-[#F6F7F9] text-[#525B6B]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#111827] mb-1.5">
              Nama Lengkap beserta Gelar (bila ada)
            </label>
            <input
              type="text"
              required
              maxLength={LIMITS.NAME}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Contoh: Ni Luh Putu Sari"
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E3E6EC] focus:outline-none focus:border-[#B45309]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#111827] mb-1.5">
                {isAdminUser ? 'Kode Admin / NIP' : 'NIM (Nomor Induk Mahasiswa)'}
              </label>
              <input
                type="text"
                maxLength={LIMITS.CODE}
                value={displayCode}
                onChange={(e) => setDisplayCode(e.target.value)}
                placeholder={isAdminUser ? 'ADM-001' : '202601001'}
                className="w-full px-3.5 py-2.5 text-sm font-mono rounded-lg border border-[#E3E6EC] focus:outline-none focus:border-[#B45309]"
              />
            </div>

            {!isAdminUser && (
              <div>
                <label className="block text-xs font-medium text-[#111827] mb-1.5">
                  Semester Saat Ini
                </label>
                <select
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E3E6EC] bg-white focus:outline-none focus:border-[#B45309]"
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>
                      Semester {s}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-medium text-[#111827] mb-1.5">
              Program Studi
            </label>
            <select
              value={prodiId}
              onChange={(e) => setProdiId(e.target.value as ProdiId | 'ALL')}
              className="w-full px-3.5 py-2.5 text-sm rounded-lg border border-[#E3E6EC] bg-white focus:outline-none focus:border-[#B45309]"
            >
              {isAdminUser && <option value="ALL">Seluruh Program Studi (Rektorat / Admin)</option>}
              <option value="PAH">Pendidikan Agama Hindu (S1)</option>
              <option value="ADK">Agama dan Kebudayaan (S1)</option>
            </select>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full mt-2 px-5 py-3 text-sm font-medium rounded-lg bg-[#162235] text-white hover:bg-[#1F2E46] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {saving ? 'Menyimpan Profil...' : 'Masuk ke Dasbor SIAKAD & LMS'}
          </button>
        </form>
      </div>
    </div>
  );
}
