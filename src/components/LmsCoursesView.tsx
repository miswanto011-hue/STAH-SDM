import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Plus,
  Search,
  Trash2,
  Users,
  Video,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  CAMPUS_IMAGES,
  LIMITS,
  type Course,
  type CourseModule,
  type Enrollment,
  type ModuleType,
  type ProdiFilter,
  type Submission,
  type UserProfile,
  type UserRole,
} from '../types';
import { clampScore, clampText, formatTimestamp, generateCleanId, PRODI_LABELS } from '../utils/academic';
import { ImageWithFallback } from './ImageWithFallback';

interface LmsCoursesViewProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  courses: Course[];
  enrollments: Enrollment[];
}

const MODULE_TYPE_LABELS: Record<ModuleType, string> = {
  materi: 'Materi Bacaan',
  tugas: 'Tugas Terstruktur',
  kuis: 'Kuis / Evaluasi',
  video: 'Video Pembelajaran',
};

export function LmsCoursesView({
  profile,
  effectiveRole,
  courses,
  enrollments,
}: LmsCoursesViewProps) {
  const [prodiFilter, setProdiFilter] = useState<ProdiFilter>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);
  const [classTab, setClassTab] = useState<'materi' | 'peserta' | 'info'>('materi');

  const [modules, setModules] = useState<CourseModule[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loadingModules, setLoadingModules] = useState(false);

  // Create module form
  const [showModuleForm, setShowModuleForm] = useState(false);
  const [modWeek, setModWeek] = useState(1);
  const [modTitle, setModTitle] = useState('');
  const [modType, setModType] = useState<ModuleType>('materi');
  const [modSummary, setModSummary] = useState('');
  const [modContent, setModContent] = useState('');
  const [modUrl, setModUrl] = useState('');
  const [modDueDate, setModDueDate] = useState('');
  const [savingModule, setSavingModule] = useState(false);

  // Submission form (Mahasiswa)
  const [activeTugasId, setActiveTugasId] = useState<string | null>(null);
  const [answerText, setAnswerText] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Grading draft (Dosen)
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, { score: string; feedback: string }>>({});
  const [toast, setToast] = useState<string | null>(null);

  const canTeach = effectiveRole === 'admin' || effectiveRole === 'dosen';
  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    if (!selectedCourse) {
      setModules([]);
      setSubmissions([]);
      return;
    }
    setLoadingModules(true);
    const modPath = `courses/${selectedCourse.id}/modules`;
    const unsubMods = onSnapshot(
      query(collection(db, modPath), orderBy('weekNumber', 'asc'), limit(50)),
      (snap) => {
        setModules(snap.docs.map((d) => d.data() as CourseModule));
        setLoadingModules(false);
      },
      (err) => {
        setLoadingModules(false);
        handleFirestoreError(err, OperationType.LIST, modPath);
      }
    );

    const subPath = `courses/${selectedCourse.id}/submissions`;
    const unsubSubs = onSnapshot(
      query(collection(db, subPath), limit(100)),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as Submission);
        setSubmissions(list);
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, subPath);
      }
    );

    return () => {
      unsubMods();
      unsubSubs();
    };
  }, [selectedCourse]);

  const filteredCourses = courses.filter((c) => {
    const matchProdi = prodiFilter === 'ALL' || c.prodiId === prodiFilter;
    const q = searchTerm.toLowerCase();
    const matchSearch =
      !q ||
      c.name.toLowerCase().includes(q) ||
      c.code.toLowerCase().includes(q) ||
      c.dosenName.toLowerCase().includes(q);
    return matchProdi && matchSearch;
  });

  const handleAddModule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;
    const cleanTitle = clampText(modTitle, LIMITS.TITLE);
    if (!cleanTitle) return;
    setSavingModule(true);
    const id = generateCleanId('mod');
    const path = `courses/${selectedCourse.id}/modules/${id}`;
    try {
      await setDoc(doc(db, 'courses', selectedCourse.id, 'modules', id), {
        id,
        courseId: selectedCourse.id,
        weekNumber: Math.max(1, Math.min(16, Number(modWeek) || 1)),
        title: cleanTitle,
        type: modType,
        summary: clampText(modSummary, LIMITS.SUMMARY),
        content: clampText(modContent, LIMITS.CONTENT),
        resourceUrl: clampText(modUrl, LIMITS.URL),
        dueDate: clampText(modDueDate, 40),
        authorId: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setModTitle('');
      setModSummary('');
      setModContent('');
      setModUrl('');
      setModDueDate('');
      setShowModuleForm(false);
      showToast('Modul LMS berhasil ditambahkan.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    } finally {
      setSavingModule(false);
    }
  };

  const handleDeleteModule = async (moduleId: string) => {
    if (!selectedCourse) return;
    const path = `courses/${selectedCourse.id}/modules/${moduleId}`;
    try {
      await deleteDoc(doc(db, 'courses', selectedCourse.id, 'modules', moduleId));
      showToast('Modul berhasil dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const handleSubmitAssignment = async (e: React.FormEvent, mod: CourseModule) => {
    e.preventDefault();
    if (!selectedCourse) return;
    const cleanAnswer = clampText(answerText, LIMITS.BODY);
    if (!cleanAnswer) return;
    setSubmitting(true);
    const existing = submissions.find(
      (s) => s.moduleId === mod.id && s.studentId === profile.uid
    );
    const subId = existing?.id || `${mod.id}_${profile.uid}`.slice(0, 120);
    const path = `courses/${selectedCourse.id}/submissions/${subId}`;
    try {
      if (existing) {
        await updateDoc(doc(db, 'courses', selectedCourse.id, 'submissions', subId), {
          answerText: cleanAnswer,
          linkUrl: clampText(linkUrl, LIMITS.URL),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'courses', selectedCourse.id, 'submissions', subId), {
          id: subId,
          courseId: selectedCourse.id,
          moduleId: mod.id,
          studentId: profile.uid,
          studentName: profile.fullName,
          studentNim: profile.displayCode || '-',
          answerText: cleanAnswer,
          linkUrl: clampText(linkUrl, LIMITS.URL),
          score: 0,
          feedback: '',
          status: 'submitted',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setAnswerText('');
      setLinkUrl('');
      setActiveTugasId(null);
      showToast('Tugas berhasil dikumpulkan.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGradeSubmission = async (sub: Submission) => {
    if (!selectedCourse) return;
    const draft = gradeDrafts[sub.id];
    const score = clampScore(Number(draft?.score ?? sub.score));
    const feedback = clampText(draft?.feedback ?? sub.feedback, LIMITS.FEEDBACK);
    const path = `courses/${selectedCourse.id}/submissions/${sub.id}`;
    try {
      await updateDoc(doc(db, 'courses', selectedCourse.id, 'submissions', sub.id), {
        score,
        feedback,
        status: 'graded',
        updatedAt: serverTimestamp(),
      });
      showToast(`Nilai tugas ${sub.studentName} disimpan (${score}).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  if (selectedCourse) {
    const courseEnrollments = enrollments.filter((e) => e.courseId === selectedCourse.id);

    return (
      <div className="space-y-6">
        {toast && (
          <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-lg bg-[#162235] text-white text-sm font-medium border border-white/10">
            {toast}
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            setSelectedCourse(null);
            setShowModuleForm(false);
            setActiveTugasId(null);
          }}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#525B6B] hover:text-[#111827] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Katalog Mata Kuliah LMS
        </button>

        {/* Course Classroom Banner */}
        <div className="bg-white border border-[#E3E6EC] rounded-xl overflow-hidden grid grid-cols-1 md:grid-cols-12 items-stretch">
          <div className="md:col-span-4 min-h-[180px] bg-[#162235]">
            <ImageWithFallback
              src={selectedCourse.prodiId === 'PAH' ? CAMPUS_IMAGES.pah : CAMPUS_IMAGES.adk}
              alt={selectedCourse.name}
              className="w-full h-full object-cover"
              fallbackLabel={selectedCourse.code}
            />
          </div>
          <div className="md:col-span-8 p-6 flex flex-col justify-between">
            <div>
              <p className="text-xs font-mono text-[#B45309] mb-1">
                {selectedCourse.code} · {PRODI_LABELS[selectedCourse.prodiId]} · Semester {selectedCourse.semester} · {selectedCourse.sks} SKS
              </p>
              <h1 className="font-display text-2xl font-semibold text-[#111827] mb-2">
                {selectedCourse.name}
              </h1>
              <p className="text-sm text-[#525B6B] leading-relaxed">
                {selectedCourse.description}
              </p>
            </div>
            <div className="mt-4 pt-4 border-t border-[#E3E6EC] flex flex-wrap gap-x-6 gap-y-2 text-xs text-[#525B6B]">
              <span>Pengampu: <strong className="text-[#111827] font-medium">{selectedCourse.dosenName}</strong></span>
              <span>Jadwal: <strong className="text-[#111827] font-medium">{selectedCourse.scheduleDay}, {selectedCourse.scheduleTime}</strong></span>
              <span>Ruang: <strong className="text-[#111827] font-medium">{selectedCourse.room}</strong></span>
            </div>
          </div>
        </div>

        {/* Classroom Segmented Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-white border border-[#E3E6EC] rounded-lg">
            {[
              { id: 'materi' as const, label: `Materi & Tugas (${modules.length})` },
              { id: 'peserta' as const, label: `Peserta Kelas (${courseEnrollments.length})` },
              { id: 'info' as const, label: 'Info Perkuliahan' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setClassTab(t.id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  classTab === t.id
                    ? 'bg-[#162235] text-white'
                    : 'text-[#525B6B] hover:text-[#111827]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {classTab === 'materi' && canTeach && (
            <button
              type="button"
              onClick={() => setShowModuleForm((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#B45309] text-white rounded-lg hover:bg-[#92400E] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              {showModuleForm ? 'Tutup Form' : 'Tambah Materi / Tugas'}
            </button>
          )}
        </div>

        {classTab === 'materi' && (
          <div className="space-y-4">
            {showModuleForm && canTeach && (
              <form
                onSubmit={handleAddModule}
                className="bg-white border border-[#E3E6EC] rounded-xl p-6 space-y-4"
              >
                <h2 className="text-base font-semibold text-[#111827]">
                  Publikasi Modul Baru
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#111827] mb-1">
                      Pertemuan Ke-
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={16}
                      value={modWeek}
                      onChange={(e) => setModWeek(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm font-mono border border-[#E3E6EC] rounded-lg focus:outline-none focus:border-[#B45309]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#111827] mb-1">
                      Jenis Modul
                    </label>
                    <select
                      value={modType}
                      onChange={(e) => setModType(e.target.value as ModuleType)}
                      className="w-full px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg bg-white focus:outline-none focus:border-[#B45309]"
                    >
                      <option value="materi">Materi Bacaan</option>
                      <option value="tugas">Tugas Terstruktur</option>
                      <option value="kuis">Kuis / Evaluasi</option>
                      <option value="video">Video Pembelajaran</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#111827] mb-1">
                      Tenggat Waktu (opsional)
                    </label>
                    <input
                      type="date"
                      value={modDueDate}
                      onChange={(e) => setModDueDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg focus:outline-none focus:border-[#B45309]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111827] mb-1">
                    Judul Modul
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={LIMITS.TITLE}
                    value={modTitle}
                    onChange={(e) => setModTitle(e.target.value)}
                    placeholder="Contoh: Analisis Nilai Ahimsa dalam Bhagavadgita"
                    className="w-full px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg focus:outline-none focus:border-[#B45309]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111827] mb-1">
                    Ringkasan Singkat
                  </label>
                  <input
                    type="text"
                    maxLength={LIMITS.SUMMARY}
                    value={modSummary}
                    onChange={(e) => setModSummary(e.target.value)}
                    placeholder="Tujuan pembelajaran pertemuan ini..."
                    className="w-full px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg focus:outline-none focus:border-[#B45309]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111827] mb-1">
                    Isi Materi / Instruksi Tugas
                  </label>
                  <textarea
                    rows={4}
                    maxLength={LIMITS.CONTENT}
                    value={modContent}
                    onChange={(e) => setModContent(e.target.value)}
                    placeholder="Tuliskan pokok bahasan atau petunjuk pengerjaan tugas..."
                    className="w-full px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg focus:outline-none focus:border-[#B45309]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#111827] mb-1">
                    Tautan Sumber Belajar (PDF/Video, opsional)
                  </label>
                  <input
                    type="url"
                    maxLength={LIMITS.URL}
                    value={modUrl}
                    onChange={(e) => setModUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg focus:outline-none focus:border-[#B45309]"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowModuleForm(false)}
                    className="px-4 py-2 text-xs font-medium border border-[#E3E6EC] rounded-lg text-[#525B6B] hover:text-[#111827] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={savingModule}
                    className="px-4 py-2 text-xs font-medium bg-[#162235] text-white rounded-lg hover:bg-[#1F2E46] disabled:opacity-60 cursor-pointer"
                  >
                    {savingModule ? 'Menyimpan...' : 'Publikasikan Modul'}
                  </button>
                </div>
              </form>
            )}

            {loadingModules ? (
              <div className="bg-white border border-[#E3E6EC] rounded-xl p-8 text-center text-sm text-[#525B6B]">
                Memuat materi perkuliahan...
              </div>
            ) : modules.length === 0 ? (
              <div className="bg-white border border-[#E3E6EC] rounded-xl p-10 text-center">
                <BookOpen className="w-8 h-8 text-[#525B6B] mx-auto mb-3" />
                <p className="text-sm font-medium text-[#111827] mb-1">
                  Belum Ada Modul Pembelajaran
                </p>
                <p className="text-xs text-[#525B6B]">
                  {canTeach
                    ? 'Klik "Tambah Materi / Tugas" untuk mulai mengisi ruang kelas LMS.'
                    : 'Dosen pengampu belum memublikasikan materi untuk mata kuliah ini.'}
                </p>
              </div>
            ) : (
              modules.map((mod) => {
                const modSubs = submissions.filter((s) => s.moduleId === mod.id);
                const mySub = modSubs.find((s) => s.studentId === profile.uid);
                const isTugas = mod.type === 'tugas' || mod.type === 'kuis';
                return (
                  <div
                    key={mod.id}
                    className="bg-white border border-[#E3E6EC] rounded-xl p-6 space-y-4"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs text-[#525B6B] mb-1 font-medium">
                          Pertemuan {mod.weekNumber} · {MODULE_TYPE_LABELS[mod.type]}
                          {mod.dueDate ? ` · Tenggat ${mod.dueDate}` : ''}
                        </p>
                        <h3 className="text-base font-semibold text-[#111827] flex items-center gap-2">
                          {mod.type === 'video' ? (
                            <Video className="w-4 h-4 text-[#0E4D64] shrink-0" />
                          ) : isTugas ? (
                            <ClipboardList className="w-4 h-4 text-[#B45309] shrink-0" />
                          ) : (
                            <BookOpen className="w-4 h-4 text-[#162235] shrink-0" />
                          )}
                          {mod.title}
                        </h3>
                      </div>
                      {canTeach && (
                        <button
                          type="button"
                          onClick={() => handleDeleteModule(mod.id)}
                          aria-label="Hapus modul"
                          className="p-2 text-[#525B6B] hover:text-red-700 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {mod.summary && (
                      <p className="text-sm font-medium text-[#111827]">{mod.summary}</p>
                    )}
                    {mod.content && (
                      <p className="text-sm text-[#525B6B] leading-relaxed whitespace-pre-line">
                        {mod.content}
                      </p>
                    )}
                    {mod.resourceUrl && (
                      <a
                        href={mod.resourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0E4D64] hover:underline"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Buka Lampiran / Sumber Belajar
                      </a>
                    )}

                    {/* Student Submission Section */}
                    {isTugas && !canTeach && (
                      <div className="pt-4 border-t border-[#E3E6EC] space-y-3">
                        {mySub && (
                          <div className="p-4 rounded-lg bg-[#F6F7F9] border border-[#E3E6EC]">
                            <div className="flex items-center justify-between text-xs mb-1.5">
                              <span className="inline-flex items-center gap-1.5 font-medium text-[#15803D]">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                {mySub.status === 'graded' ? 'Sudah Dinilai' : 'Sudah Dikumpulkan'}
                              </span>
                              {mySub.status === 'graded' && (
                                <span className="font-mono font-semibold text-[#111827] tabular-nums">
                                  Skor: {mySub.score}/100
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#525B6B] whitespace-pre-line">
                              {mySub.answerText}
                            </p>
                            {mySub.feedback && (
                              <p className="text-xs text-[#111827] mt-2 pt-2 border-t border-[#E3E6EC]">
                                Catatan Dosen: {mySub.feedback}
                              </p>
                            )}
                          </div>
                        )}

                        {activeTugasId === mod.id ? (
                          <form
                            onSubmit={(e) => handleSubmitAssignment(e, mod)}
                            className="space-y-3"
                          >
                            <textarea
                              rows={3}
                              required
                              maxLength={LIMITS.BODY}
                              value={answerText}
                              onChange={(e) => setAnswerText(e.target.value)}
                              placeholder="Tuliskan jawaban atau ringkasan tugas Anda di sini..."
                              className="w-full px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg focus:outline-none focus:border-[#B45309]"
                            />
                            <input
                              type="url"
                              maxLength={LIMITS.URL}
                              value={linkUrl}
                              onChange={(e) => setLinkUrl(e.target.value)}
                              placeholder="Tautan Google Drive / Dokumen (opsional)"
                              className="w-full px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg focus:outline-none focus:border-[#B45309]"
                            />
                            <div className="flex gap-2">
                              <button
                                type="submit"
                                disabled={submitting}
                                className="px-4 py-2 text-xs font-medium bg-[#162235] text-white rounded-lg hover:bg-[#1F2E46] disabled:opacity-60 cursor-pointer"
                              >
                                {submitting ? 'Mengirim...' : 'Kirim Jawaban'}
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveTugasId(null)}
                                className="px-4 py-2 text-xs font-medium border border-[#E3E6EC] rounded-lg text-[#525B6B] cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          </form>
                        ) : (
                          (!mySub || mySub.status === 'submitted') && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTugasId(mod.id);
                                setAnswerText(mySub?.answerText || '');
                                setLinkUrl(mySub?.linkUrl || '');
                              }}
                              className="px-4 py-2 text-xs font-medium bg-[#B45309] text-white rounded-lg hover:bg-[#92400E] transition-colors cursor-pointer"
                            >
                              {mySub ? 'Perbarui Jawaban' : 'Kumpulkan Tugas'}
                            </button>
                          )
                        )}
                      </div>
                    )}

                    {/* Teacher Grading Queue */}
                    {isTugas && canTeach && (
                      <div className="pt-4 border-t border-[#E3E6EC] space-y-3">
                        <p className="text-xs font-semibold text-[#111827]">
                          Pengumpulan Mahasiswa ({modSubs.length})
                        </p>
                        {modSubs.length === 0 ? (
                          <p className="text-xs text-[#525B6B]">
                            Belum ada mahasiswa yang mengumpulkan tugas ini.
                          </p>
                        ) : (
                          <div className="divide-y divide-[#E3E6EC] border border-[#E3E6EC] rounded-lg">
                            {modSubs.map((sub) => {
                              const draft = gradeDrafts[sub.id] ?? {
                                score: String(sub.score || ''),
                                feedback: sub.feedback || '',
                              };
                              return (
                                <div key={sub.id} className="p-4 space-y-2.5">
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <div>
                                      <span className="font-semibold text-[#111827]">
                                        {sub.studentName}
                                      </span>{' '}
                                      <span className="font-mono text-[#525B6B]">
                                        ({sub.studentNim})
                                      </span>
                                    </div>
                                    <span className="text-[#525B6B]">
                                      {sub.status === 'graded' ? `Dinilai: ${sub.score}` : 'Menunggu Penilaian'} · {formatTimestamp(sub.updatedAt)}
                                    </span>
                                  </div>
                                  <p className="text-xs text-[#525B6B] whitespace-pre-line">
                                    {sub.answerText}
                                  </p>
                                  {sub.linkUrl && (
                                    <a
                                      href={sub.linkUrl}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 text-xs text-[#0E4D64] hover:underline"
                                    >
                                      <ExternalLink className="w-3 h-3" />
                                      Tautan Lampiran
                                    </a>
                                  )}
                                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      placeholder="Skor 0-100"
                                      value={draft.score}
                                      onChange={(e) =>
                                        setGradeDrafts((prev) => ({
                                          ...prev,
                                          [sub.id]: { ...draft, score: e.target.value },
                                        }))
                                      }
                                      className="w-28 px-3 py-1.5 text-xs font-mono border border-[#E3E6EC] rounded-lg"
                                    />
                                    <input
                                      type="text"
                                      placeholder="Umpan balik dosen..."
                                      maxLength={LIMITS.FEEDBACK}
                                      value={draft.feedback}
                                      onChange={(e) =>
                                        setGradeDrafts((prev) => ({
                                          ...prev,
                                          [sub.id]: { ...draft, feedback: e.target.value },
                                        }))
                                      }
                                      className="flex-1 px-3 py-1.5 text-xs border border-[#E3E6EC] rounded-lg"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleGradeSubmission(sub)}
                                      className="px-3.5 py-1.5 text-xs font-medium bg-[#162235] text-white rounded-lg hover:bg-[#1F2E46] cursor-pointer whitespace-nowrap"
                                    >
                                      Simpan Nilai
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {classTab === 'peserta' && (
          <div className="bg-white border border-[#E3E6EC] rounded-xl overflow-hidden">
            {courseEnrollments.length === 0 ? (
              <div className="p-10 text-center">
                <Users className="w-8 h-8 text-[#525B6B] mx-auto mb-3" />
                <p className="text-sm font-medium text-[#111827]">
                  Belum Ada Peserta Terdaftar melalui KRS Online
                </p>
                <p className="text-xs text-[#525B6B] mt-1">
                  Mahasiswa dapat menambahkan mata kuliah ini pada menu KRS Online.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#E3E6EC] text-left text-xs text-[#525B6B] bg-[#F6F7F9]">
                      <th className="px-5 py-3 font-medium">NIM</th>
                      <th className="px-5 py-3 font-medium">Nama Mahasiswa</th>
                      <th className="px-5 py-3 font-medium">Program Studi</th>
                      <th className="px-5 py-3 font-medium">Status KRS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E3E6EC]">
                    {courseEnrollments.map((en) => (
                      <tr key={en.id} className="hover:bg-[#F6F7F9]/60">
                        <td className="px-5 py-3 font-mono text-xs text-[#111827] tabular-nums">
                          {en.studentNim}
                        </td>
                        <td className="px-5 py-3 font-medium text-[#111827]">
                          {en.studentName}
                        </td>
                        <td className="px-5 py-3 text-xs text-[#525B6B]">
                          {PRODI_LABELS[en.prodiId]}
                        </td>
                        <td className="px-5 py-3 text-xs font-medium text-[#111827] capitalize">
                          {en.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {classTab === 'info' && (
          <div className="bg-white border border-[#E3E6EC] rounded-xl p-6 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <p className="text-xs text-[#525B6B] mb-1">Kode &amp; Nama Mata Kuliah</p>
              <p className="font-semibold text-[#111827]">
                {selectedCourse.code} — {selectedCourse.name}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#525B6B] mb-1">Program Studi</p>
              <p className="font-semibold text-[#111827]">
                {PRODI_LABELS[selectedCourse.prodiId]}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#525B6B] mb-1">Dosen Pengampu</p>
              <p className="font-semibold text-[#111827]">{selectedCourse.dosenName}</p>
            </div>
            <div>
              <p className="text-xs text-[#525B6B] mb-1">Jadwal &amp; Ruangan</p>
              <p className="font-semibold text-[#111827]">
                {selectedCourse.scheduleDay}, {selectedCourse.scheduleTime} · {selectedCourse.room}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#525B6B] mb-1">Kapasitas Kelas</p>
              <p className="font-mono font-semibold text-[#111827] tabular-nums">
                {selectedCourse.enrolledCount} / {selectedCourse.capacity} mahasiswa
              </p>
            </div>
            <div>
              <p className="text-xs text-[#525B6B] mb-1">Tahun Akademik</p>
              <p className="font-semibold text-[#111827]">{selectedCourse.academicYear}</p>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#111827] tracking-tight">
          Ruang Kelas LMS &amp; Kurikulum
        </h1>
        <p className="text-sm text-[#525B6B] mt-1">
          Akses materi mingguan, pengumpulan tugas, dan interaksi kelas terpadu untuk seluruh mata kuliah aktif.
        </p>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-white border border-[#E3E6EC] rounded-lg overflow-x-auto">
          {(['ALL', 'PAH', 'ADK'] as const).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => setProdiFilter(code)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                prodiFilter === code
                  ? 'bg-[#162235] text-white'
                  : 'text-[#525B6B] hover:text-[#111827]'
              }`}
            >
              {code === 'ALL'
                ? 'Semua Prodi'
                : code === 'PAH'
                ? 'Pendidikan Agama Hindu'
                : 'Agama dan Kebudayaan'}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-[#525B6B] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari kode, mata kuliah, dosen..."
            className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-[#E3E6EC] rounded-lg focus:outline-none focus:border-[#B45309]"
          />
        </div>
      </div>

      {/* Course Grid */}
      {filteredCourses.length === 0 ? (
        <div className="bg-white border border-[#E3E6EC] rounded-xl p-12 text-center">
          <BookOpen className="w-8 h-8 text-[#525B6B] mx-auto mb-3" />
          <p className="text-sm font-medium text-[#111827]">
            Tidak Ada Mata Kuliah Ditemukan
          </p>
          <p className="text-xs text-[#525B6B] mt-1">
            Coba ubah filter program studi atau kata kunci pencarian.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredCourses.map((course) => (
            <button
              key={course.id}
              type="button"
              onClick={() => {
                setSelectedCourse(course);
                setClassTab('materi');
              }}
              className="text-left bg-white border border-[#E3E6EC] rounded-xl overflow-hidden flex flex-col hover:border-[#B45309] transition-colors cursor-pointer group"
            >
              <div className="aspect-[16/9] w-full bg-[#162235] overflow-hidden">
                <ImageWithFallback
                  src={course.prodiId === 'PAH' ? CAMPUS_IMAGES.pah : CAMPUS_IMAGES.adk}
                  alt={course.name}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                  fallbackLabel={course.code}
                />
              </div>
              <div className="p-5 flex-1 flex flex-col w-full">
                <p className="text-xs font-mono text-[#B45309] mb-1">
                  {course.code} · {course.prodiId} · Sem {course.semester} · {course.sks} SKS
                </p>
                <h2 className="text-base font-semibold text-[#111827] mb-1.5 group-hover:text-[#B45309] transition-colors">
                  {course.name}
                </h2>
                <p className="text-xs text-[#525B6B] mb-4 line-clamp-2 leading-relaxed">
                  {course.description}
                </p>
                <div className="mt-auto pt-3 border-t border-[#E3E6EC] flex items-center justify-between text-xs text-[#525B6B]">
                  <span className="truncate mr-2">{course.dosenName}</span>
                  <span className="font-mono tabular-nums shrink-0">
                    {course.enrolledCount}/{course.capacity}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
