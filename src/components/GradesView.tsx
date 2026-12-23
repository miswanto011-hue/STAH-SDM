import { useEffect, useState } from 'react';
import { Printer, Save } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CURRENT_ACADEMIC_YEAR,
  type Course,
  type Enrollment,
  type Grade,
  type UserProfile,
  type UserRole,
} from '../types';
import {
  calculateFinalScore,
  calculateIPS,
  clampScore,
  PRODI_LABELS,
  scoreToLetterAndPoint,
} from '../utils/academic';

interface GradesViewProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  courses: Course[];
  enrollments: Enrollment[];
  grades: Grade[];
}

export function GradesView({
  profile,
  effectiveRole,
  courses,
  enrollments,
  grades,
}: GradesViewProps) {
  const canEdit = effectiveRole === 'admin' || effectiveRole === 'dosen';
  const isExecutive = effectiveRole === 'admin' || effectiveRole === 'manajemen';
  const [selectedCourseId, setSelectedCourseId] = useState(courses[0]?.id || '');
  const [drafts, setDrafts] = useState<
    Record<string, { att: string; task: string; uts: string; uas: string }>
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedCourseId && courses[0]?.id) setSelectedCourseId(courses[0].id);
  }, [courses, selectedCourseId]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  const selectedCourse = courses.find((c) => c.id === selectedCourseId) || null;

  // Build rows for selected course from enrollments (or existing grades)
  const courseEnrollments = enrollments.filter((e) => e.courseId === selectedCourseId);
  const courseGrades = grades.filter((g) => g.courseId === selectedCourseId);
  const myGrades = grades.filter((g) => g.studentId === profile.uid);
  const { ips, totalSks, totalPoints } = calculateIPS(myGrades);

  // Distribution chart for executive view
  const letters = ['A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'D', 'E'] as const;
  const distData = letters.map((l) => ({
    grade: l,
    jumlah: grades.filter((g) => g.letterGrade === l).length,
  }));

  const handleSaveGrade = async (en: Enrollment) => {
    if (!selectedCourse) return;
    const gradeId = `${en.studentId}_${en.courseId}`.slice(0, 120);
    const existing = courseGrades.find((g) => g.id === gradeId);
    const d = drafts[gradeId] ?? {
      att: String(existing?.attendanceScore ?? 100),
      task: String(existing?.assignmentScore ?? 0),
      uts: String(existing?.utsScore ?? 0),
      uas: String(existing?.uasScore ?? 0),
    };

    const att = clampScore(Number(d.att));
    const task = clampScore(Number(d.task));
    const uts = clampScore(Number(d.uts));
    const uas = clampScore(Number(d.uas));
    const finalScore = calculateFinalScore(att, task, uts, uas);
    const { letterGrade, gradePoint } = scoreToLetterAndPoint(finalScore);

    setSavingId(gradeId);
    try {
      await setDoc(doc(db, 'grades', gradeId), {
        id: gradeId,
        studentId: en.studentId,
        studentName: en.studentName,
        studentNim: en.studentNim,
        prodiId: en.prodiId,
        courseId: en.courseId,
        courseCode: en.courseCode,
        courseName: en.courseName,
        sks: en.sks,
        semester: en.semester,
        academicYear: CURRENT_ACADEMIC_YEAR,
        dosenId: selectedCourse.dosenId,
        attendanceScore: att,
        assignmentScore: task,
        utsScore: uts,
        uasScore: uas,
        finalScore,
        letterGrade,
        gradePoint,
        createdAt: existing?.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`Nilai ${en.studentName} tersimpan (${letterGrade} · ${finalScore}).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `grades/${gradeId}`);
    } finally {
      setSavingId(null);
    }
  };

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
            {canEdit ? 'Rekap & Penilaian Akademik' : isExecutive ? 'Evaluasi Distribusi Nilai' : 'Kartu Hasil Studi (KHS)'}
          </h1>
          <p className="text-sm text-[#525B6B] mt-1">
            Bobot penilaian: Presensi 10% · Tugas 20% · UTS 30% · UAS 40%
          </p>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-[#E3E6EC] text-[#111827] rounded-lg hover:bg-[#F6F7F9] cursor-pointer no-print whitespace-nowrap"
        >
          <Printer className="w-4 h-4" />
          Cetak Rekap / KHS
        </button>
      </div>

      {/* Executive Grade Distribution Chart */}
      {isExecutive && grades.length > 0 && (
        <div className="bg-white border border-[#E3E6EC] rounded-xl p-6">
          <h2 className="text-base font-semibold text-[#111827] mb-1">
            Distribusi Nilai Huruf Seluruh Mata Kuliah
          </h2>
          <p className="text-xs text-[#525B6B] mb-4">
            Total {grades.length} rekaman nilai aktif pada {CURRENT_ACADEMIC_YEAR}
          </p>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={distData} margin={{ top: 8, right: 16, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E3E6EC" vertical={false} />
                <XAxis dataKey="grade" tick={{ fontSize: 12, fill: '#525B6B' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#525B6B' }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    border: '1px solid #E3E6EC',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="jumlah" name="Jumlah Mahasiswa" fill="#0E4D64" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Dosen / Admin Grade Entry Table */}
      {canEdit ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <label className="text-xs font-medium text-[#525B6B] whitespace-nowrap">
              Pilih Mata Kuliah:
            </label>
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="w-full sm:w-96 px-3.5 py-2 text-sm bg-white border border-[#E3E6EC] rounded-lg"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name} ({c.prodiId})
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white border border-[#E3E6EC] rounded-xl overflow-hidden">
            {courseEnrollments.length === 0 ? (
              <div className="p-12 text-center text-sm text-[#525B6B]">
                Belum ada mahasiswa yang mengambil mata kuliah ini melalui KRS Online.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#F6F7F9] border-b border-[#E3E6EC] text-left text-xs text-[#525B6B]">
                      <th className="px-4 py-3 font-medium">Mahasiswa</th>
                      <th className="px-3 py-3 font-medium text-right">Presensi</th>
                      <th className="px-3 py-3 font-medium text-right">Tugas</th>
                      <th className="px-3 py-3 font-medium text-right">UTS</th>
                      <th className="px-3 py-3 font-medium text-right">UAS</th>
                      <th className="px-3 py-3 font-medium text-right">Akhir</th>
                      <th className="px-3 py-3 font-medium text-center">Huruf</th>
                      <th className="px-4 py-3 font-medium text-right no-print">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E6EC]">
                    {courseEnrollments.map((en) => {
                      const gradeId = `${en.studentId}_${en.courseId}`.slice(0, 120);
                      const existing = courseGrades.find((g) => g.id === gradeId);
                      const d = drafts[gradeId] ?? {
                        att: String(existing?.attendanceScore ?? 100),
                        task: String(existing?.assignmentScore ?? 0),
                        uts: String(existing?.utsScore ?? 0),
                        uas: String(existing?.uasScore ?? 0),
                      };
                      const previewFinal = calculateFinalScore(
                        Number(d.att),
                        Number(d.task),
                        Number(d.uts),
                        Number(d.uas)
                      );
                      const previewMeta = scoreToLetterAndPoint(previewFinal);

                      return (
                        <tr key={en.id}>
                          <td className="px-4 py-3">
                            <p className="font-medium text-[#111827]">{en.studentName}</p>
                            <p className="text-xs font-mono text-[#525B6B]">{en.studentNim}</p>
                          </td>
                          {(['att', 'task', 'uts', 'uas'] as const).map((field) => (
                            <td key={field} className="px-2 py-2.5 text-right">
                              <input
                                type="number"
                                min={0}
                                max={100}
                                value={d[field]}
                                onChange={(e) =>
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [gradeId]: { ...d, [field]: e.target.value },
                                  }))
                                }
                                className="w-16 px-2 py-1.5 text-right font-mono text-xs border border-[#E3E6EC] rounded-md tabular-nums"
                              />
                            </td>
                          ))}
                          <td className="px-3 py-3 text-right font-mono font-semibold text-[#111827] tabular-nums">
                            {previewFinal.toFixed(1)}
                          </td>
                          <td className="px-3 py-3 text-center font-mono font-semibold text-[#B45309]">
                            {previewMeta.letterGrade}
                          </td>
                          <td className="px-4 py-3 text-right no-print">
                            <button
                              type="button"
                              disabled={savingId === gradeId}
                              onClick={() => handleSaveGrade(en)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-[#162235] text-white rounded-md hover:bg-[#1F2E46] disabled:opacity-50 cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5" />
                              Simpan
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : effectiveRole === 'mahasiswa' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white border border-[#E3E6EC] rounded-xl p-5">
              <p className="text-xs text-[#525B6B] mb-1">Indeks Prestasi Semester (IPS)</p>
              <p className="text-3xl font-mono font-semibold text-[#111827] tabular-nums">
                {ips.toFixed(2)}
              </p>
            </div>
            <div className="bg-white border border-[#E3E6EC] rounded-xl p-5">
              <p className="text-xs text-[#525B6B] mb-1">Total SKS Lulus/Dinilai</p>
              <p className="text-3xl font-mono font-semibold text-[#0E4D64] tabular-nums">
                {totalSks}
              </p>
            </div>
            <div className="bg-white border border-[#E3E6EC] rounded-xl p-5">
              <p className="text-xs text-[#525B6B] mb-1">Total Mutu (SKS × Bobot)</p>
              <p className="text-3xl font-mono font-semibold text-[#B45309] tabular-nums">
                {totalPoints.toFixed(2)}
              </p>
            </div>
          </div>

          <div className="bg-white border border-[#E3E6EC] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E3E6EC]">
              <h2 className="text-base font-semibold text-[#111827]">
                Transkrip Nilai Semester — {profile.fullName}
              </h2>
              <p className="text-xs text-[#525B6B] mt-0.5">
                NIM {profile.displayCode} · {PRODI_LABELS[profile.prodiId]} · {CURRENT_ACADEMIC_YEAR}
              </p>
            </div>
            {myGrades.length === 0 ? (
              <div className="p-12 text-center text-sm text-[#525B6B]">
                Belum ada nilai yang dipublikasikan oleh dosen pengampu.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-[#F6F7F9] border-b border-[#E3E6EC] text-left text-xs text-[#525B6B]">
                      <th className="px-5 py-3 font-medium">Mata Kuliah</th>
                      <th className="px-4 py-3 font-medium text-right">SKS</th>
                      <th className="px-4 py-3 font-medium text-right">Presensi</th>
                      <th className="px-4 py-3 font-medium text-right">Tugas</th>
                      <th className="px-4 py-3 font-medium text-right">UTS</th>
                      <th className="px-4 py-3 font-medium text-right">UAS</th>
                      <th className="px-4 py-3 font-medium text-right">Akhir</th>
                      <th className="px-4 py-3 font-medium text-center">Huruf</th>
                      <th className="px-5 py-3 font-medium text-right">Bobot</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E6EC]">
                    {myGrades.map((g) => (
                      <tr key={g.id}>
                        <td className="px-5 py-3">
                          <p className="font-medium text-[#111827]">{g.courseName}</p>
                          <p className="text-xs font-mono text-[#525B6B]">{g.courseCode}</p>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{g.sks}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{g.attendanceScore}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{g.assignmentScore}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{g.utsScore}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{g.uasScore}</td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#111827]">
                          {g.finalScore.toFixed(1)}
                        </td>
                        <td className="px-4 py-3 text-center font-mono font-semibold text-[#B45309]">
                          {g.letterGrade}
                        </td>
                        <td className="px-5 py-3 text-right font-mono tabular-nums text-[#111827]">
                          {g.gradePoint.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="bg-white border border-[#E3E6EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E3E6EC]">
            <h2 className="text-base font-semibold text-[#111827]">
              Rekap Nilai Seluruh Mahasiswa
            </h2>
          </div>
          {grades.length === 0 ? (
            <div className="p-10 text-center text-sm text-[#525B6B]">
              Belum ada nilai yang diinput oleh dosen.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-[#F6F7F9] border-b border-[#E3E6EC] text-left text-xs text-[#525B6B]">
                    <th className="px-5 py-3 font-medium">Mahasiswa</th>
                    <th className="px-5 py-3 font-medium">Mata Kuliah</th>
                    <th className="px-4 py-3 font-medium text-right">Akhir</th>
                    <th className="px-4 py-3 font-medium text-center">Huruf</th>
                    <th className="px-5 py-3 font-medium text-right">Bobot</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E3E6EC]">
                  {grades.map((g) => (
                    <tr key={g.id}>
                      <td className="px-5 py-3">
                        <p className="font-medium text-[#111827]">{g.studentName}</p>
                        <p className="text-xs font-mono text-[#525B6B]">{g.studentNim}</p>
                      </td>
                      <td className="px-5 py-3">
                        <p className="font-medium text-[#111827]">{g.courseName}</p>
                        <p className="text-xs font-mono text-[#525B6B]">{g.courseCode} · {g.prodiId}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">{g.finalScore.toFixed(1)}</td>
                      <td className="px-4 py-3 text-center font-mono font-semibold text-[#B45309]">{g.letterGrade}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums">{g.gradePoint.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
