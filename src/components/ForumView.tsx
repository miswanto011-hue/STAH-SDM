import React, { useEffect, useState } from 'react';
import { ArrowLeft, MessageSquare, Pin, Plus, Send, Trash2 } from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  LIMITS,
  type Course,
  type DiscussionReply,
  type DiscussionThread,
  type ForumCategory,
  type ProdiFilter,
  type UserProfile,
  type UserRole,
} from '../types';
import {
  clampText,
  FORUM_CATEGORY_LABELS,
  formatTimestamp,
  generateCleanId,
  PRODI_LABELS,
  ROLE_LABELS,
} from '../utils/academic';

interface ForumViewProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  courses: Course[];
  threads: DiscussionThread[];
}

export function ForumView({ profile, effectiveRole, courses, threads }: ForumViewProps) {
  const [catFilter, setCatFilter] = useState<'ALL' | ForumCategory>('ALL');
  const [prodiFilter, setProdiFilter] = useState<ProdiFilter>('ALL');
  const [selectedThread, setSelectedThread] = useState<DiscussionThread | null>(null);
  const [replies, setReplies] = useState<DiscussionReply[]>([]);
  const [replyBody, setReplyBody] = useState('');
  const [sendingReply, setSendingReply] = useState(false);

  // Create thread form
  const [showNewForm, setShowNewForm] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<ForumCategory>('diskusi');
  const [prodiId, setProdiId] = useState<ProdiFilter>('ALL');
  const [courseId, setCourseId] = useState<string>('GLOBAL');
  const [creating, setCreating] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const isStaff =
    effectiveRole === 'admin' ||
    effectiveRole === 'dosen' ||
    effectiveRole === 'manajemen';

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3200);
  };

  useEffect(() => {
    if (!selectedThread) {
      setReplies([]);
      return;
    }
    const path = `discussions/${selectedThread.id}/replies`;
    const unsub = onSnapshot(
      query(collection(db, path), orderBy('createdAt', 'asc'), limit(150)),
      (snap) => {
        setReplies(snap.docs.map((d) => d.data() as DiscussionReply));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
    return unsub;
  }, [selectedThread]);

  const handleCreateThread = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = clampText(title, LIMITS.TITLE);
    const cleanBody = clampText(body, LIMITS.BODY);
    if (cleanTitle.length < 3 || cleanBody.length < 3) return;
    setCreating(true);
    const id = generateCleanId('thr');
    const course = courses.find((c) => c.id === courseId);
    try {
      await setDoc(doc(db, 'discussions', id), {
        id,
        courseId: course ? course.id : 'GLOBAL',
        courseName: course ? course.name : 'Forum Umum Kampus',
        prodiId: course ? course.prodiId : prodiId,
        title: cleanTitle,
        body: cleanBody,
        category,
        authorId: profile.uid,
        authorName: profile.fullName,
        authorRole: profile.role,
        replyCount: 0,
        isPinned: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTitle('');
      setBody('');
      setShowNewForm(false);
      showToast('Utas diskusi berhasil dipublikasikan.');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `discussions/${id}`);
    } finally {
      setCreating(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedThread) return;
    const cleanBody = clampText(replyBody, LIMITS.REPLY);
    if (!cleanBody) return;
    setSendingReply(true);
    const replyId = generateCleanId('rep');
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'discussions', selectedThread.id, 'replies', replyId), {
        id: replyId,
        threadId: selectedThread.id,
        body: cleanBody,
        authorId: profile.uid,
        authorName: profile.fullName,
        authorRole: profile.role,
        createdAt: serverTimestamp(),
      });
      batch.update(doc(db, 'discussions', selectedThread.id), {
        replyCount: increment(1),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setReplyBody('');
      showToast('Balasan ditambahkan.');
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.WRITE,
        `discussions/${selectedThread.id}/replies/${replyId}`
      );
    } finally {
      setSendingReply(false);
    }
  };

  const handleTogglePin = async (thread: DiscussionThread) => {
    try {
      await updateDoc(doc(db, 'discussions', thread.id), {
        isPinned: !thread.isPinned,
        updatedAt: serverTimestamp(),
      });
      if (selectedThread?.id === thread.id) {
        setSelectedThread({ ...thread, isPinned: !thread.isPinned });
      }
      showToast(thread.isPinned ? 'Sematkan dilepas.' : 'Utas disematkan di atas.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `discussions/${thread.id}`);
    }
  };

  const handleDeleteThread = async (thread: DiscussionThread) => {
    try {
      await deleteDoc(doc(db, 'discussions', thread.id));
      if (selectedThread?.id === thread.id) setSelectedThread(null);
      showToast('Utas diskusi dihapus.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `discussions/${thread.id}`);
    }
  };

  if (selectedThread) {
    const liveThread = threads.find((t) => t.id === selectedThread.id) || selectedThread;
    return (
      <div className="space-y-6">
        {toast && (
          <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-lg bg-[#162235] text-white text-sm font-medium">
            {toast}
          </div>
        )}

        <button
          type="button"
          onClick={() => setSelectedThread(null)}
          className="inline-flex items-center gap-2 text-sm font-medium text-[#525B6B] hover:text-[#111827] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali ke Forum Diskusi
        </button>

        <div className="bg-white border border-[#E3E6EC] rounded-xl p-6 sm:p-8">
          <div className="flex items-start justify-between gap-4 mb-3">
            <p className="text-xs text-[#525B6B]">
              {FORUM_CATEGORY_LABELS[liveThread.category]} · {liveThread.courseName} ·{' '}
              {PRODI_LABELS[liveThread.prodiId]}
              {liveThread.isPinned ? ' · Disematkan' : ''}
            </p>
            <div className="flex items-center gap-1">
              {isStaff && (
                <button
                  type="button"
                  onClick={() => handleTogglePin(liveThread)}
                  className="p-2 text-[#525B6B] hover:text-[#B45309] cursor-pointer"
                  aria-label="Sematkan utas"
                >
                  <Pin className="w-4 h-4" />
                </button>
              )}
              {(profile.role === 'admin' || liveThread.authorId === profile.uid) && (
                <button
                  type="button"
                  onClick={() => handleDeleteThread(liveThread)}
                  className="p-2 text-[#525B6B] hover:text-red-700 cursor-pointer"
                  aria-label="Hapus utas"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          <h1 className="font-display text-2xl font-semibold text-[#111827] mb-3">
            {liveThread.title}
          </h1>
          <p className="text-sm text-[#111827] leading-relaxed whitespace-pre-line mb-6">
            {liveThread.body}
          </p>
          <div className="pt-4 border-t border-[#E3E6EC] text-xs text-[#525B6B]">
            Ditulis oleh <strong className="text-[#111827] font-medium">{liveThread.authorName}</strong> ·{' '}
            {ROLE_LABELS[liveThread.authorRole]} · {formatTimestamp(liveThread.createdAt)}
          </div>
        </div>

        {/* Replies */}
        <div className="bg-white border border-[#E3E6EC] rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E3E6EC]">
            <h2 className="text-base font-semibold text-[#111827]">
              Tanggapan &amp; Diskusi ({replies.length})
            </h2>
          </div>

          <div className="divide-y divide-[#E3E6EC]">
            {replies.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#525B6B]">
                Belum ada tanggapan. Mulailah berdiskusi di bawah.
              </div>
            ) : (
              replies.map((rep) => (
                <div key={rep.id} className="p-6">
                  <div className="flex items-center justify-between text-xs text-[#525B6B] mb-2">
                    <span>
                      <strong className="text-[#111827] font-medium">{rep.authorName}</strong> ·{' '}
                      {ROLE_LABELS[rep.authorRole]}
                    </span>
                    <span>{formatTimestamp(rep.createdAt)}</span>
                  </div>
                  <p className="text-sm text-[#111827] leading-relaxed whitespace-pre-line">
                    {rep.body}
                  </p>
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSendReply} className="p-6 bg-[#F6F7F9] border-t border-[#E3E6EC] space-y-3">
            <textarea
              rows={3}
              required
              maxLength={LIMITS.REPLY}
              value={replyBody}
              onChange={(e) => setReplyBody(e.target.value)}
              placeholder="Tuliskan tanggapan atau pertanyaan Anda..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#E3E6EC] rounded-lg focus:outline-none focus:border-[#B45309]"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={sendingReply}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#162235] text-white rounded-lg hover:bg-[#1F2E46] disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {sendingReply ? 'Mengirim...' : 'Kirim Balasan'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  const filteredThreads = [...threads]
    .filter((t) => {
      const matchCat = catFilter === 'ALL' || t.category === catFilter;
      const matchProdi = prodiFilter === 'ALL' || t.prodiId === prodiFilter || t.prodiId === 'ALL';
      return matchCat && matchProdi;
    })
    .sort((a, b) => Number(b.isPinned) - Number(a.isPinned));

  return (
    <div className="space-y-6">
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 rounded-lg bg-[#162235] text-white text-sm font-medium">
          {toast}
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#111827] tracking-tight">
            Forum Diskusi &amp; Refleksi Dharma
          </h1>
          <p className="text-sm text-[#525B6B] mt-1">
            Ruang dialog ilmiah mahasiswa, dosen, dan civitas akademika STAH Shantika Dharma Malang.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#B45309] text-white rounded-lg hover:bg-[#92400E] cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          {showNewForm ? 'Tutup Form' : 'Buat Topik Baru'}
        </button>
      </div>

      {showNewForm && (
        <form
          onSubmit={handleCreateThread}
          className="bg-white border border-[#E3E6EC] rounded-xl p-6 space-y-4"
        >
          <h2 className="text-base font-semibold text-[#111827]">
            Mulai Utas Diskusi Baru
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#111827] mb-1">
                Kategori
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ForumCategory)}
                className="w-full px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg bg-white"
              >
                <option value="diskusi">Diskusi Kelas</option>
                <option value="tanya-jawab">Tanya Jawab</option>
                <option value="refleksi-dharma">Refleksi Dharma</option>
                <option value="pengumuman">Pengumuman</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111827] mb-1">
                Terkait Mata Kuliah
              </label>
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg bg-white"
              >
                <option value="GLOBAL">Forum Umum Kampus</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#111827] mb-1">
                Program Studi
              </label>
              <select
                value={prodiId}
                onChange={(e) => setProdiId(e.target.value as ProdiFilter)}
                className="w-full px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg bg-white"
              >
                <option value="ALL">Seluruh Kampus</option>
                <option value="PAH">Pendidikan Agama Hindu</option>
                <option value="ADK">Agama dan Kebudayaan</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-[#111827] mb-1">
              Judul Topik
            </label>
            <input
              type="text"
              required
              maxLength={LIMITS.TITLE}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Tuliskan judul diskusi yang jelas..."
              className="w-full px-3.5 py-2 text-sm border border-[#E3E6EC] rounded-lg focus:outline-none focus:border-[#B45309]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#111827] mb-1">
              Isi Diskusi
            </label>
            <textarea
              rows={4}
              required
              maxLength={LIMITS.BODY}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Sampaikan gagasan, konteks materi, atau pertanyaan Anda..."
              className="w-full px-3.5 py-2 text-sm border border-[#E3E6EC] rounded-lg focus:outline-none focus:border-[#B45309]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="px-4 py-2 text-xs font-medium border border-[#E3E6EC] rounded-lg text-[#525B6B] cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 text-xs font-medium bg-[#162235] text-white rounded-lg hover:bg-[#1F2E46] disabled:opacity-60 cursor-pointer"
            >
              {creating ? 'Menerbitkan...' : 'Terbitkan Topik'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 p-1 bg-white border border-[#E3E6EC] rounded-lg overflow-x-auto">
          {(['ALL', 'diskusi', 'tanya-jawab', 'refleksi-dharma', 'pengumuman'] as const).map(
            (cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCatFilter(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  catFilter === cat
                    ? 'bg-[#162235] text-white'
                    : 'text-[#525B6B] hover:text-[#111827]'
                }`}
              >
                {cat === 'ALL' ? 'Semua' : FORUM_CATEGORY_LABELS[cat]}
              </button>
            )
          )}
        </div>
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
      </div>

      {/* Threads List */}
      <div className="bg-white border border-[#E3E6EC] rounded-xl divide-y divide-[#E3E6EC] overflow-hidden">
        {filteredThreads.length === 0 ? (
          <div className="p-12 text-center">
            <MessageSquare className="w-8 h-8 text-[#525B6B] mx-auto mb-3" />
            <p className="text-sm font-medium text-[#111827]">
              Belum Ada Topik Diskusi
            </p>
            <p className="text-xs text-[#525B6B] mt-1">
              Klik &ldquo;Buat Topik Baru&rdquo; untuk memulai diskusi akademik.
            </p>
          </div>
        ) : (
          filteredThreads.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSelectedThread(t)}
              className="w-full text-left p-6 hover:bg-[#F6F7F9]/70 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-4 cursor-pointer"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs text-[#525B6B] mb-1">
                  {t.isPinned ? 'Disematkan · ' : ''}
                  {FORUM_CATEGORY_LABELS[t.category]} · {t.courseName} · {t.prodiId}
                </p>
                <h2 className="text-base font-semibold text-[#111827] mb-1">
                  {t.title}
                </h2>
                <p className="text-xs text-[#525B6B] line-clamp-2 leading-relaxed mb-2">
                  {t.body}
                </p>
                <p className="text-xs text-[#525B6B]">
                  {t.authorName} · {ROLE_LABELS[t.authorRole]} · {formatTimestamp(t.createdAt)}
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-xs font-mono text-[#525B6B] shrink-0 tabular-nums">
                <MessageSquare className="w-4 h-4 text-[#B45309]" />
                {t.replyCount}
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );
}
