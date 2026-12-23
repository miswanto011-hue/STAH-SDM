import { useState } from 'react';
import { Check, Plus, Printer, Send, Trash2, X } from 'lucide-react';
import {
  deleteDoc,
  doc,
  runTransaction,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CURRENT_ACADEMIC_YEAR,
  LIMITS,
  type Course,
  type Enrollment,
  type ProdiFilter,
  type UserProfile,
  type UserRole,
} from '../types';
import { ENROLLMENT_STATUS_META, PRODI_LABELS } from '../utils/academic';

interface KrsViewProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  courses: Course[];
  enrollments: Enrollment[];
}

export function KrsView({ profile, effectiveRole, courses, enrollments }: KrsViewProps) {
  const [prodiFilter, setProdiFilter] = useState<ProdiFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'diajukan' | 'disetujui' | 'ditolak'>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const isReviewer =
    effectiveRole === 'admin' ||
    effectiveRole === 'dosen' ||
    effectiveRole === 'manajemen';

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const myEnrollments = enrollments.filter((e) => e.studentId === profile.uid);
  const myTotalSks = myEnrollments
    .filter((e) => e.status !== 'ditolak')
    .reduce((acc, e) => acc + e.sks, 0);

  const handleAddCourse = async (course: Course) => {
    if (myEnrollments.some((e) => e.courseId === course.id)) {
      showToast('Mata kuliah sudah ada dalam KRS Anda.');
      return;
    }
    if (myTotalSks + course.sks > LIMITS.MAX_SKS) {
      showToast(`Batas maksimal ${LIMITS.MAX_SKS} SKS terlampaui.`);
      return;
    }
    if (course.enrolledCount >= course.capacity) {
      showToast('Kuota kelas sudah penuh.');
      return;
    }

    const enrollmentId = `${profile.uid}_${course.id}`.slice(0, 120);
    setBusyId(course.id);
    try {
      await runTransaction(db, async (tx) => {
        const courseRef = doc(db, 'courses', course.id);
        const courseSnap = await tx.get(courseRef);
        if (!courseSnap.exists()) throw new Error('Mata kuliah tidak ditemukan.');
        const currentCount = Number(courseSnap.data().enrolledCount || 0);
        const cap = Number(courseSnap.data().capacity || 40);
        if (currentCount >= cap) throw new Error('Kuota kelas sudah penuh.');

        tx.set(doc(db, 'enrollments', enrollmentId), {
          id: enrollmentId,
          studentId: profile.uid,
          studentName: profile.fullName,
          studentNim: profile.displayCode || '-',
          prodiId: course.prodiId,
          courseId: course.id,
          courseCode: course.code,
          courseName: course.name,
          sks: course.sks,
          semester: course.semester,
          academicYear: CURRENT_ACADEMIC_YEAR,
          dosenId: course.dosenId,
          status: 'draft',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        tx.update(courseRef, {
          enrolledCount: currentCount + 1,
          updatedAt: serverTimestamp(),
        });
      });
      showToast(`${course.code} ditambahkan ke draf KRS.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `enrollments/${enrollmentId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveEnrollment = async (en: Enrollment) => {
    setBusyId(en.id);
    try {
      await runTransaction(db, async (tx) => {
        const courseRef = doc(db, 'courses', en.courseId);
        const courseSnap = await tx.get(courseRef);
        tx.delete(doc(db, 'enrollments', en.id));
        if (courseSnap.exists()) {
          const currentCount = Number(courseSnap.data().enrolledCount || 0);
          if (currentCount > 0) {
            tx.update(courseRef, {
              enrolledCount: currentCount - 1,
              updatedAt: serverTimestamp(),
            });
          }
        }
      });
      showToast(`${en.courseCode} dihapus dari KRS.`);
    } catch {
      try {
        await deleteDoc(doc(db, 'enrollments', en.id));
        showToast(`${en.courseCode} dihapus dari KRS.`);
      } catch (err2) {
        handleFirestoreError(err2, OperationType.DELETE, `enrollments/${en.id}`);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleSubmitAllDrafts = async () => {
    const drafts = myEnrollments.filter((e) => e.status === 'draft' || e.status === 'ditolak');
    if (drafts.length === 0) return;
    setBusyId('submit-all');
    try {
      for (const d of drafts) {
        await updateDoc(doc(db, 'enrollments', d.id), {
          status: 'diajukan',
          updatedAt: serverTimestamp(),
        });
      }
      showToast(`${drafts.length} mata kuliah diajukan untuk validasi.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'enrollments');
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewStatus = async (en: Enrollment, nextStatus: 'disetujui' | 'ditolak') => {
    setBusyId(en.id);
    try {
      await updateDoc(doc(db, 'enrollments', en.id), {
        status: nextStatus,
        updatedAt: serverTimestamp(),
      });
      showToast(
        `KRS ${en.studentName} (${en.courseCode}) ${
          nextStatus === 'disetujui' ? 'disetujui' : 'ditolak'
        }.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `enrollments/${en.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const availableCourses = courses.filter(
    (c) => prodiFilter === 'ALL' || c.prodiId === prodiFilter
  );

  const reviewQueue = enrollments.filter((e) => {
    const matchProdi = prodiFilter === 'ALL' || e.prodiId === prodiFilter;
    const matchStatus = statusFilter === 'ALL' || e.status === statusFilter;
    return matchProdi && matchStatus;
  });

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-lg bg-[#162235] text-white text-sm font-medium no-print">
          {toast}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#111827] tracking-tight">
            {isReviewer ? 'Validasi KRS Online' : 'Kartu Rencana Studi (KRS)'}
          </h1>
          <p className="text-sm text-[#525B6B] mt-1">
            {CURRENT_ACADEMIC_YEAR} · {isReviewer ? 'Kelola persetujuan rencana studi mahasiswa' : `Total SKS terpilih: ${myTotalSks} / ${LIMITS.MAX_SKS} SKS`}
          </p>
        </div>
        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-[#E3E6EC] text-[#111827] rounded-lg hover:bg-[#F6F7F9] cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Cetak KRS
          </button>
          {!isReviewer && myEnrollments.some((e) => e.status === 'draft' || e.status === 'ditolak') && (
            <button
              type="button"
              onClick={handleSubmitAllDrafts}
              disabled={busyId === 'submit-all'}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#B45309] text-white rounded-lg hover:bg-[#92400E] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              Ajukan Validasi
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 no-print">
        <div className="flex items-center gap-1 p-1 bg-white border border-[#E3E6EC] rounded-lg">
          {(['ALL', 'PAH', 'ADK'] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setProdiFilter(code)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                prodiFilter === code
                  ? 'bg-[#162235] text-white'
                  : 'text-[#525B6B] hover:text-[#111827]'
              }`}
            >
              {code === 'ALL' ? 'Semua Prodi' : code}
            </button>
          ))}
        </div>

        {isReviewer && (
          <div className="flex items-center gap-1 p-1 bg-white border border-[#E3E6EC] rounded-lg">
            {(['ALL', 'diajukan', 'disetujui', 'ditolak'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-[#162235] text-white'
                    : 'text-[#525B6B] hover:text-[#111827]'
                }`}
              >
                {st === 'ALL'
                  ? 'Semua Status'
                  : st === 'diajukan'
                  ? 'Menunggu'
                  : st === 'disetujui'
                  ? 'Disetujui'
                  : 'Ditolak'}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Reviewer Table */}
      {isReviewer ? (
        <div className="bg-white border border-[#E3E6EC] rounded-xl overflow-hidden">
          {reviewQueue.length === 0 ? (
            <div className="p-12 text-center text-sm text-[#525B6B]">
              Belum ada pengajuan KRS mahasiswa pada filter ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F6F7F9] border-b border-[#E3E6EC] text-left text-xs text-[#525B6B]">
                    <th className="px-5 py-3 font-medium">Mahasiswa</th>
                    <th className="px-5 py-3 font-medium">Mata Kuliah</th>
                    <th className="px-5 py-3 font-medium">Prodi</th>
                    <th className="px-5 py-3 font-medium text-right">SKS</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                    <th className="px-5 py-3 font-medium text-right no-print">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E6EC]">
                  {reviewQueue.map((en) => {
                    const meta = ENROLLMENT_STATUS_META[en.status];
                    return (
                      <tr key={en.id} className="hover:bg-[#F6F7F9]/60">
                        <td className="px-5 py-3">
                          <p className="font-medium text-[#111827]">{en.studentName}</p>
                          <p className="text-xs font-mono text-[#525B6B] tabular-nums">
                            {en.studentNim}
                          </p>
                        </td>
                        <td className="px-5 py-3">
                          <p className="font-medium text-[#111827]">{en.courseName}</p>
                          <p className="text-xs font-mono text-[#525B6B]">
                            {en.courseCode} · Sem {en.semester}
                          </p>
                        </td>
                        <td className="px-5 py-3 text-xs text-[#525B6B]">
                          {PRODI_LABELS[en.prodiId]}
                        </td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums text-[#111827]">
                          {en.sks}
                        </td>
                        <td className={`px-5 py-3 text-xs font-medium ${meta.className}`}>
                          {meta.label}
                        </td>
                        <td className="px-5 py-3 text-right no-print">
                          <div className="inline-flex items-center gap-1.5">
                            {en.status !== 'disetujui' && (
                              <button
                                type="button"
                                disabled={busyId === en.id}
                                onClick={() => handleReviewStatus(en, 'disetujui')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md bg-[#162235] text-white hover:bg-[#1F2E46] disabled:opacity-50 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Setujui
                              </button>
                            )}
                            {en.status !== 'ditolak' && (
                              <button
                                type="button"
                                disabled={busyId === en.id}
                                onClick={() => handleReviewStatus(en, 'ditolak')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#E3E6EC] text-red-700 hover:bg-red-50 disabled:opacity-50 cursor-pointer"
                              >
                                <X className="w-3.5 h-3.5" />
                                Tolak
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          {/* Student's Selected KRS Table */}
          <div className="bg-white border border-[#E3E6EC] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E3E6EC] flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-[#111827]">
                  Daftar Mata Kuliah yang Diambil
                </h2>
                <p className="text-xs text-[#525B6B] mt-0.5">
                  {profile.fullName} · NIM {profile.displayCode} · {PRODI_LABELS[profile.prodiId]}
                </p>
              </div>
              <span className="font-mono text-sm font-semibold text-[#111827] tabular-nums">
                {myTotalSks} / {LIMITS.MAX_SKS} SKS
              </span>
            </div>

            {myEnrollments.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#525B6B]">
                KRS Anda masih kosong. Pilih mata kuliah dari daftar penawaran di bawah.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#F6F7F9] border-b border-[#E3E6EC] text-left text-xs text-[#525B6B]">
                      <th className="px-5 py-3 font-medium">Kode</th>
                      <th className="px-5 py-3 font-medium">Mata Kuliah</th>
                      <th className="px-5 py-3 font-medium text-right">Sem</th>
                      <th className="px-5 py-3 font-medium text-right">SKS</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                      <th className="px-5 py-3 font-medium text-right no-print">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E6EC]">
                    {myEnrollments.map((en) => {
                      const meta = ENROLLMENT_STATUS_META[en.status];
                      return (
                        <tr key={en.id}>
                          <td className="px-5 py-3 font-mono text-xs text-[#111827]">
                            {en.courseCode}
                          </td>
                          <td className="px-5 py-3 font-medium text-[#111827]">
                            {en.courseName}
                          </td>
                          <td className="px-5 py-3 text-right font-mono tabular-nums text-[#525B6B]">
                            {en.semester}
                          </td>
                          <td className="px-5 py-3 text-right font-mono tabular-nums text-[#111827]">
                            {en.sks}
                          </td>
                          <td className={`px-5 py-3 text-xs font-medium ${meta.className}`}>
                            {meta.label}
                          </td>
                          <td className="px-5 py-3 text-right no-print">
                            {en.status !== 'disetujui' && (
                              <button
                                type="button"
                                disabled={busyId === en.id}
                                onClick={() => handleRemoveEnrollment(en)}
                                className="p-1.5 text-[#525B6B] hover:text-red-700 cursor-pointer"
                                aria-label="Hapus mata kuliah"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Available Course Offering */}
          <div className="bg-white border border-[#E3E6EC] rounded-xl overflow-hidden no-print">
            <div className="px-5 py-4 border-b border-[#E3E6EC]">
              <h2 className="text-base font-semibold text-[#111827]">
                Penawaran Mata Kuliah {CURRENT_ACADEMIC_YEAR}
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F6F7F9] border-b border-[#E3E6EC] text-left text-xs text-[#525B6B]">
                    <th className="px-5 py-3 font-medium">Mata Kuliah</th>
                    <th className="px-5 py-3 font-medium">Jadwal &amp; Ruang</th>
                    <th className="px-5 py-3 font-medium text-right">SKS</th>
                    <th className="px-5 py-3 font-medium text-right">Kuota</th>
                    <th className="px-5 py-3 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E6EC]">
                  {availableCourses.map((c) => {
                    const taken = myEnrollments.some((e) => e.courseId === c.id);
                    const full = c.enrolledCount >= c.capacity;
                    return (
                      <tr key={c.id} className="hover:bg-[#F6F7F9]/60">
                        <td className="px-5 py-3">
                          <p className="font-medium text-[#111827]">{c.name}</p>
                          <p className="text-xs font-mono text-[#525B6B]">
                            {c.code} · {c.prodiId} · Sem {c.semester} · {c.dosenName}
                          </p>
                        </td>
                        <td className="px-5 py-3 text-xs text-[#525B6B]">
                          {c.scheduleDay}, {c.scheduleTime} · {c.room}
                        </td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums text-[#111827]">
                          {c.sks}
                        </td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums text-[#525B6B]">
                          {c.enrolledCount}/{c.capacity}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <button
                            type="button"
                            disabled={taken || full || busyId === c.id}
                            onClick={() => handleAddCourse(c)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md bg-[#162235] text-white hover:bg-[#1F2E46] disabled:bg-[#E3E6EC] disabled:text-[#525B6B] cursor-pointer whitespace-nowrap"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            {taken ? 'Terambil' : full ? 'Penuh' : 'Ambil'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
