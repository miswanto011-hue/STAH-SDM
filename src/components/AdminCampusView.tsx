import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { deleteDoc, doc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CURRENT_ACADEMIC_YEAR,
  LIMITS,
  type Announcement,
  type Course,
  type Prodi,
  type ProdiFilter,
  type ProdiId,
  type UserProfile,
  type UserRole,
  type UserStatus,
} from '../types';
import { clampText, formatTimestamp, generateCleanId, PRODI_LABELS } from '../utils/academic';

interface AdminCampusViewProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  campusUsers: UserProfile[];
  prodis: Prodi[];
  courses: Course[];
  announcements: Announcement[];
}

export function AdminCampusView({
  profile,
  effectiveRole,
  campusUsers,
  prodis,
  courses,
  announcements,
}: AdminCampusViewProps) {
  const [tab, setTab] = useState<'users' | 'courses' | 'prodi' | 'announcements'>('users');
  const [toast, setToast] = useState<string | null>(null);
  const isAdmin = effectiveRole === 'admin' && profile.role === 'admin';

  // New Course form
  const [showCourseForm, setShowCourseForm] = useState(false);
  const [cCode, setCCode] = useState('');
  const [cName, setCName] = useState('');
  const [cProdi, setCProdi] = useState<ProdiId>('PAH');
  const [cSem, setCSem] = useState(1);
  const [cSks, setCSks] = useState(3);
  const [cDosenName, setCDosenName] = useState('');
  const [cDay, setCDay] = useState('Senin');
  const [cTime, setCTime] = useState('08:00 - 10:30 WIB');
  const [cRoom, setCRoom] = useState('Ruang Dharma 201');
  const [cCap, setCCap] = useState(35);
  const [cDesc, setCDesc] = useState('');

  // New Announcement form
  const [aTitle, setATitle] = useState('');
  const [aBody, setABody] = useState('');
  const [aProdi, setAProdi] = useState<ProdiFilter>('ALL');
  const [aTarget, setATarget] = useState<'ALL' | 'mahasiswa' | 'dosen' | 'manajemen'>('ALL');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const handleUpdateUserRole = async (
    target: UserProfile,
    nextRole: UserRole,
    nextStatus: UserStatus
  ) => {
    if (!isAdmin) return;
    try {
      await updateDoc(doc(db, 'users', target.uid), {
        role: nextRole,
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      showToast(`Peran ${target.fullName} diperbarui menjadi ${nextRole}.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${target.uid}`);
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    const cleanCode = clampText(cCode, 24).toUpperCase();
    const cleanName = clampText(cName, LIMITS.COURSE_NAME);
    if (!cleanCode || !cleanName) return;
    const id = cleanCode.replace(/[^A-Z0-9]/g, '') || generateCleanId('mk');
    try {
      await setDoc(doc(db, 'courses', id), {
        id,
        code: cleanCode,
        name: cleanName,
        prodiId: cProdi,
        semester: Math.max(1, Math.min(8, Number(cSem) || 1)),
        sks: Math.max(1, Math.min(6, Number(cSks) || 3)),
        dosenId: profile.uid,
        dosenName: clampText(cDosenName || profile.fullName, LIMITS.NAME),
        scheduleDay: clampText(cDay, 20),
        scheduleTime: clampText(cTime, 40),
        room: clampText(cRoom, 60),
        capacity: Math.max(1, Math.min(300, Number(cCap) || 35)),
        enrolledCount: 0,
        academicYear: CURRENT_ACADEMIC_YEAR,
        description: clampText(cDesc || `Mata kuliah ${cleanName} Program Studi ${PRODI_LABELS[cProdi]}.`, LIMITS.DESCRIPTION),
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCCode('');
      setCName('');
      setCDosenName('');
      setCDesc('');
      setShowCourseForm(false);
      showToast(`Mata kuliah ${cleanCode} ditambahkan.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `courses/${id}`);
    }
  };

  const handleDeleteCourse = async (id: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'courses', id));
      showToast('Mata kuliah dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `courses/${id}`);
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = clampText(aTitle, LIMITS.TITLE);
    const cleanBody = clampText(aBody, LIMITS.ANNOUNCEMENT);
    if (cleanTitle.length < 3 || cleanBody.length < 3) return;
    const id = generateCleanId('ann');
    try {
      await setDoc(doc(db, 'announcements', id), {
        id,
        title: cleanTitle,
        body: cleanBody,
        targetRole: aTarget,
        prodiId: aProdi,
        authorId: profile.uid,
        authorName: profile.fullName,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setATitle('');
      setABody('');
      showToast('Pengumuman resmi dipublikasikan.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `announcements/${id}`);
    }
  };

  const handleDeleteAnnouncement = async (id: string) => {
    if (!isAdmin) return;
    try {
      await deleteDoc(doc(db, 'announcements', id));
      showToast('Pengumuman dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `announcements/${id}`);
    }
  };

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-lg bg-[#162235] text-white text-sm font-medium">
          {toast}
        </div>
      )}

      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#111827] tracking-tight">
          Manajemen Kampus &amp; Pengguna
        </h1>
        <p className="text-sm text-[#525B6B] mt-1">
          Kelola peran pengguna, program studi Pendidikan Agama Hindu &amp; Agama dan Kebudayaan, mata kuliah, serta pengumuman resmi.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 bg-white border border-[#E3E6EC] rounded-lg w-fit overflow-x-auto max-w-full">
        {[
          { id: 'users' as const, label: `Pengguna (${campusUsers.length})` },
          { id: 'courses' as const, label: `Mata Kuliah (${courses.length})` },
          { id: 'prodi' as const, label: `Program Studi (${prodis.length})` },
          { id: 'announcements' as const, label: `Pengumuman (${announcements.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              tab === t.id
                ? 'bg-[#162235] text-white'
                : 'text-[#525B6B] hover:text-[#111827]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Users Tab */}
      {tab === 'users' && (
        <div className="bg-white border border-[#E3E6EC] rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-[#F6F7F9] border-b border-[#E3E6EC] text-left text-xs text-[#525B6B]">
                  <th className="px-5 py-3 font-medium">Nama &amp; Kode</th>
                  <th className="px-5 py-3 font-medium">Program Studi</th>
                  <th className="px-5 py-3 font-medium">Peran</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E3E6EC]">
                {campusUsers.map((u) => (
                  <tr key={u.uid}>
                    <td className="px-5 py-3">
                      <p className="font-medium text-[#111827]">{u.fullName}</p>
                      <p className="text-xs font-mono text-[#525B6B]">{u.displayCode || '-'}</p>
                    </td>
                    <td className="px-5 py-3 text-xs text-[#525B6B]">
                      {PRODI_LABELS[u.prodiId]}
                    </td>
                    <td className="px-5 py-3">
                      {isAdmin ? (
                        <select
                          value={u.role}
                          onChange={(e) =>
                            handleUpdateUserRole(u, e.target.value as UserRole, u.status)
                          }
                          className="px-2.5 py-1.5 text-xs border border-[#E3E6EC] rounded-md bg-white"
                        >
                          <option value="mahasiswa">Mahasiswa</option>
                          <option value="dosen">Dosen</option>
                          <option value="manajemen">Manajemen Kampus</option>
                          <option value="admin">Admin SIAKAD</option>
                        </select>
                      ) : (
                        <span className="text-xs capitalize text-[#111827]">{u.role}</span>
                      )}
                    </td>
                    <td className="px-5 py-3">
                      {isAdmin ? (
                        <select
                          value={u.status}
                          onChange={(e) =>
                            handleUpdateUserRole(u, u.role, e.target.value as UserStatus)
                          }
                          className="px-2.5 py-1.5 text-xs border border-[#E3E6EC] rounded-md bg-white"
                        >
                          <option value="aktif">Aktif</option>
                          <option value="cuti">Cuti</option>
                          <option value="nonaktif">Nonaktif</option>
                        </select>
                      ) : (
                        <span className="text-xs capitalize text-[#525B6B]">{u.status}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Courses Tab */}
      {tab === 'courses' && (
        <div className="space-y-4">
          {isAdmin && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setShowCourseForm((v) => !v)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#B45309] text-white rounded-lg hover:bg-[#92400E] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {showCourseForm ? 'Tutup Form' : 'Tambah Mata Kuliah'}
              </button>
            </div>
          )}

          {showCourseForm && isAdmin && (
            <form
              onSubmit={handleCreateCourse}
              className="bg-white border border-[#E3E6EC] rounded-xl p-6 space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <input
                  required
                  placeholder="Kode (mis. PAH-305)"
                  value={cCode}
                  onChange={(e) => setCCode(e.target.value)}
                  className="px-3 py-2 text-sm font-mono border border-[#E3E6EC] rounded-lg"
                />
                <input
                  required
                  placeholder="Nama Mata Kuliah"
                  value={cName}
                  onChange={(e) => setCName(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg"
                />
                <select
                  value={cProdi}
                  onChange={(e) => setCProdi(e.target.value as ProdiId)}
                  className="px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg bg-white"
                >
                  <option value="PAH">Pendidikan Agama Hindu</option>
                  <option value="ADK">Agama dan Kebudayaan</option>
                </select>
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={cSem}
                  onChange={(e) => setCSem(Number(e.target.value))}
                  placeholder="Semester"
                  className="px-3 py-2 text-sm font-mono border border-[#E3E6EC] rounded-lg"
                />
                <input
                  type="number"
                  min={1}
                  max={6}
                  value={cSks}
                  onChange={(e) => setCSks(Number(e.target.value))}
                  placeholder="SKS"
                  className="px-3 py-2 text-sm font-mono border border-[#E3E6EC] rounded-lg"
                />
                <input
                  placeholder="Nama Dosen Pengampu"
                  value={cDosenName}
                  onChange={(e) => setCDosenName(e.target.value)}
                  className="px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg"
                />
                <input
                  placeholder="Hari (Senin)"
                  value={cDay}
                  onChange={(e) => setCDay(e.target.value)}
                  className="px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg"
                />
                <input
                  placeholder="Jam (08:00 - 10:30 WIB)"
                  value={cTime}
                  onChange={(e) => setCTime(e.target.value)}
                  className="px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg"
                />
                <input
                  placeholder="Ruang"
                  value={cRoom}
                  onChange={(e) => setCRoom(e.target.value)}
                  className="px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg"
                />
                <input
                  type="number"
                  min={1}
                  max={300}
                  value={cCap}
                  onChange={(e) => setCCap(Number(e.target.value))}
                  placeholder="Kapasitas"
                  className="px-3 py-2 text-sm font-mono border border-[#E3E6EC] rounded-lg"
                />
              </div>
              <textarea
                rows={2}
                placeholder="Deskripsi singkat mata kuliah..."
                value={cDesc}
                onChange={(e) => setCDesc(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-medium bg-[#162235] text-white rounded-lg cursor-pointer"
                >
                  Simpan Mata Kuliah
                </button>
              </div>
            </form>
          )}

          <div className="bg-white border border-[#E3E6EC] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F6F7F9] border-b border-[#E3E6EC] text-left text-xs text-[#525B6B]">
                    <th className="px-5 py-3 font-medium">Kode &amp; Mata Kuliah</th>
                    <th className="px-5 py-3 font-medium">Prodi</th>
                    <th className="px-4 py-3 font-medium text-right">SKS</th>
                    <th className="px-4 py-3 font-medium text-right">Kuota</th>
                    <th className="px-5 py-3 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E6EC]">
                  {courses.map((c) => (
                    <tr key={c.id}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-[#111827]">{c.name}</p>
                        <p className="text-xs font-mono text-[#525B6B]">
                          {c.code} · {c.dosenName}
                        </p>
                      </td>
                      <td className="px-5 py-3 text-xs text-[#525B6B]">
                        {PRODI_LABELS[c.prodiId]}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{c.sks}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {c.enrolledCount}/{c.capacity}
                      </td>
                      <td className="px-5 py-3 text-right">
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteCourse(c.id)}
                            className="p-1.5 text-[#525B6B] hover:text-red-700 cursor-pointer"
                            aria-label="Hapus mata kuliah"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Prodi Tab */}
      {tab === 'prodi' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {prodis.map((p) => (
            <div key={p.id} className="bg-white border border-[#E3E6EC] rounded-xl p-6 space-y-3">
              <p className="text-xs font-mono text-[#B45309]">
                {p.code} · {p.degree} · {p.accreditation}
              </p>
              <h2 className="font-display text-xl font-semibold text-[#111827]">
                {p.name}
              </h2>
              <p className="text-sm text-[#525B6B] leading-relaxed">{p.description}</p>
              <div className="pt-3 border-t border-[#E3E6EC] flex items-center justify-between text-xs text-[#525B6B]">
                <span>Ketua Prodi: {p.headName}</span>
                <span className="font-mono tabular-nums">{p.totalSksRequired} SKS</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Announcements Tab */}
      {tab === 'announcements' && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateAnnouncement}
            className="bg-white border border-[#E3E6EC] rounded-xl p-6 space-y-4"
          >
            <h2 className="text-base font-semibold text-[#111827]">
              Terbitkan Pengumuman Resmi Kampus
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <select
                value={aProdi}
                onChange={(e) => setAProdi(e.target.value as ProdiFilter)}
                className="px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg bg-white"
              >
                <option value="ALL">Seluruh Program Studi</option>
                <option value="PAH">Pendidikan Agama Hindu</option>
                <option value="ADK">Agama dan Kebudayaan</option>
              </select>
              <select
                value={aTarget}
                onChange={(e) =>
                  setATarget(e.target.value as 'ALL' | 'mahasiswa' | 'dosen' | 'manajemen')
                }
                className="px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg bg-white"
              >
                <option value="ALL">Semua Civitas</option>
                <option value="mahasiswa">Mahasiswa</option>
                <option value="dosen">Dosen</option>
                <option value="manajemen">Manajemen Kampus</option>
              </select>
            </div>
            <input
              required
              maxLength={LIMITS.TITLE}
              value={aTitle}
              onChange={(e) => setATitle(e.target.value)}
              placeholder="Judul pengumuman..."
              className="w-full px-3.5 py-2 text-sm border border-[#E3E6EC] rounded-lg"
            />
            <textarea
              required
              rows={3}
              maxLength={LIMITS.ANNOUNCEMENT}
              value={aBody}
              onChange={(e) => setABody(e.target.value)}
              placeholder="Isi pengumuman akademik..."
              className="w-full px-3.5 py-2 text-sm border border-[#E3E6EC] rounded-lg"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium bg-[#162235] text-white rounded-lg cursor-pointer"
              >
                Publikasikan Pengumuman
              </button>
            </div>
          </form>

          <div className="bg-white border border-[#E3E6EC] rounded-xl divide-y divide-[#E3E6EC]">
            {announcements.map((a) => (
              <div key={a.id} className="p-6 flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs text-[#525B6B] mb-1">
                    {PRODI_LABELS[a.prodiId]} · {formatTimestamp(a.createdAt)} · Oleh {a.authorName}
                  </p>
                  <h3 className="text-sm font-semibold text-[#111827] mb-1">{a.title}</h3>
                  <p className="text-xs text-[#525B6B] leading-relaxed whitespace-pre-line">{a.body}</p>
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleDeleteAnnouncement(a.id)}
                    className="p-1.5 text-[#525B6B] hover:text-red-700 cursor-pointer shrink-0"
                    aria-label="Hapus pengumuman"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
