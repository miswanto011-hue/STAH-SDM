import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  Camera,
  CheckCircle2,
  Lock,
  Plus,
  QrCode,
  RefreshCw,
  Square,
  Unlock,
} from 'lucide-react';
import {
  collection,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  doc,
  updateDoc,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  type AttendanceRecord,
  type AttendanceSession,
  type AttendanceStatus,
  type Course,
  type UserProfile,
  type UserRole,
} from '../types';
import {
  clampText,
  formatShortDate,
  formatTimestamp,
  generateCleanId,
  generateQrToken,
} from '../utils/academic';

interface QrAttendanceViewProps {
  profile: UserProfile;
  effectiveRole: UserRole;
  courses: Course[];
  sessions: AttendanceSession[];
}

export function QrAttendanceView({
  profile,
  effectiveRole,
  courses,
  sessions,
}: QrAttendanceViewProps) {
  const canManage = effectiveRole === 'admin' || effectiveRole === 'dosen';
  const [selectedSessionId, setSelectedSessionId] = useState<string>(sessions[0]?.id || '');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [toast, setToast] = useState<string | null>(null);

  // Create session form
  const [courseId, setCourseId] = useState<string>(courses[0]?.id || '');
  const [meetingNumber, setMeetingNumber] = useState<number>(1);
  const [topic, setTopic] = useState('');
  const [durationMins, setDurationMins] = useState<number>(90);
  const [creating, setCreating] = useState(false);

  // Student QR Scanner
  const [tokenInput, setTokenInput] = useState('');
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState('');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    if (!courseId && courses[0]?.id) setCourseId(courses[0].id);
  }, [courses, courseId]);

  useEffect(() => {
    if (!selectedSessionId && sessions[0]?.id) {
      setSelectedSessionId(sessions[0].id);
    }
  }, [sessions, selectedSessionId]);

  const activeSession = sessions.find((s) => s.id === selectedSessionId) || null;

  // Render real QR Code image whenever active session token changes
  useEffect(() => {
    if (!activeSession) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(activeSession.qrToken, {
      width: 280,
      margin: 2,
      color: { dark: '#162235', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [activeSession]);

  // Listen to live attendance records for active session
  useEffect(() => {
    if (!activeSession) {
      setRecords([]);
      return;
    }
    const path = `attendanceSessions/${activeSession.id}/records`;
    const unsub = onSnapshot(
      query(collection(db, path), limit(150)),
      (snap) => {
        setRecords(snap.docs.map((d) => d.data() as AttendanceRecord));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, path)
    );
    return unsub;
  }, [activeSession]);

  // Stop camera on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const handleCreateSession = async (e: React.FormEvent) => {
    e.preventDefault();
    const course = courses.find((c) => c.id === courseId);
    if (!course) return;
    setCreating(true);
    const id = generateCleanId('att');
    const token = generateQrToken(course.code, meetingNumber);
    try {
      await setDoc(doc(db, 'attendanceSessions', id), {
        id,
        courseId: course.id,
        courseCode: course.code,
        courseName: course.name,
        dosenId: profile.uid,
        dosenName: profile.fullName,
        meetingNumber: Math.max(1, Math.min(16, Number(meetingNumber) || 1)),
        topic: clampText(topic || `Pertemuan ${meetingNumber}: ${course.name}`, 200),
        qrToken: token,
        dateStr: formatShortDate(),
        expiresAtMs: Date.now() + durationMins * 60 * 1000,
        isOpen: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setTopic('');
      setSelectedSessionId(id);
      showToast(`Sesi QR Code dibuka (${token}).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `attendanceSessions/${id}`);
    } finally {
      setCreating(false);
    }
  };

  const handleToggleSession = async (session: AttendanceSession) => {
    try {
      await updateDoc(doc(db, 'attendanceSessions', session.id), {
        isOpen: !session.isOpen,
        updatedAt: serverTimestamp(),
      });
      showToast(session.isOpen ? 'Sesi presensi ditutup.' : 'Sesi presensi dibuka kembali.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `attendanceSessions/${session.id}`);
    }
  };

  const handleRotateToken = async (session: AttendanceSession) => {
    const newToken = generateQrToken(session.courseCode, session.meetingNumber);
    try {
      await updateDoc(doc(db, 'attendanceSessions', session.id), {
        qrToken: newToken,
        expiresAtMs: Date.now() + 60 * 60 * 1000,
        updatedAt: serverTimestamp(),
      });
      showToast(`Kode QR diperbarui: ${newToken}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `attendanceSessions/${session.id}`);
    }
  };

  const handleOverrideStatus = async (rec: AttendanceRecord, status: AttendanceStatus) => {
    try {
      await updateDoc(doc(db, 'attendanceSessions', rec.sessionId, 'records', rec.studentId), {
        status,
        method: 'manual',
      });
      showToast(`Status kehadiran ${rec.studentName} diubah menjadi ${status}.`);
    } catch (err) {
      handleFirestoreError(
        err,
        OperationType.UPDATE,
        `attendanceSessions/${rec.sessionId}/records/${rec.studentId}`
      );
    }
  };

  const submitStudentCheckIn = async (rawToken: string) => {
    const clean = rawToken.trim().toUpperCase();
    if (!clean) return;
    const matched = sessions.find((s) => s.qrToken.toUpperCase() === clean);
    if (!matched) {
      setScanError('Kode QR tidak ditemukan atau tidak cocok dengan sesi aktif.');
      return;
    }
    if (!matched.isOpen) {
      setScanError('Sesi presensi untuk kode QR ini sudah ditutup oleh dosen.');
      return;
    }
    setScanError('');
    const path = `attendanceSessions/${matched.id}/records/${profile.uid}`;
    try {
      await setDoc(doc(db, 'attendanceSessions', matched.id, 'records', profile.uid), {
        id: profile.uid,
        sessionId: matched.id,
        courseId: matched.courseId,
        studentId: profile.uid,
        studentName: profile.fullName,
        studentNim: profile.displayCode || '-',
        status: 'hadir',
        method: 'qr',
        createdAt: serverTimestamp(),
      });
      setTokenInput('');
      setSelectedSessionId(matched.id);
      stopCamera();
      showToast(`Presensi berhasil tercatat hadir pada ${matched.courseCode}!`);
    } catch (err) {
      setScanError('Anda sudah tercatat hadir pada sesi ini atau izin ditolak.');
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const stopCamera = () => {
    setScanning(false);
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  const startCamera = async () => {
    setScanError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setScanning(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
          scanLoop();
        }
      }, 100);
    } catch {
      setScanError(
        'Kamera tidak tersedia atau izin ditolak. Silakan masukkan kode token presensi secara manual.'
      );
      setScanning(false);
    }
  };

  const scanLoop = () => {
    const video = videoRef.current;
    const canvas = canvasRef.current;
    if (!video || !canvas) return;
    if (video.readyState === video.HAVE_ENOUGH_DATA) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const code = jsQR(imageData.data, imageData.width, imageData.height);
        if (code && code.data) {
          submitStudentCheckIn(code.data);
          return;
        }
      }
    }
    rafRef.current = requestAnimationFrame(scanLoop);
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
          Presensi QR Code Perkuliahan
        </h1>
        <p className="text-sm text-[#525B6B] mt-1">
          {canManage
            ? 'Buat sesi presensi QR Code, pantau kehadiran langsung, dan kelola status mahasiswa.'
            : 'Pindai QR Code dosen menggunakan kamera atau masukkan kode sesi untuk mencatat kehadiran.'}
        </p>
      </div>

      {/* Student QR Check-In Card */}
      {!canManage && (
        <div className="bg-white border border-[#E3E6EC] rounded-xl p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 space-y-4">
            <h2 className="text-base font-semibold text-[#111827]">
              Scan atau Masukkan Kode Presensi
            </h2>
            <p className="text-xs text-[#525B6B] leading-relaxed">
              Arahkan kamera ke layar proyektor dosen atau ketik kode token yang tertera di bawah QR Code sesi aktif.
            </p>
            {scanError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {scanError}
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submitStudentCheckIn(tokenInput);
              }}
              className="flex flex-col sm:flex-row gap-2"
            >
              <input
                type="text"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                placeholder="Contoh: STAH-PAH101-M01-XXXXXX"
                className="flex-1 px-3.5 py-2.5 text-sm font-mono uppercase border border-[#E3E6EC] rounded-lg focus:outline-none focus:border-[#B45309]"
              />
              <button
                type="submit"
                className="px-4 py-2.5 text-sm font-medium bg-[#162235] text-white rounded-lg hover:bg-[#1F2E46] cursor-pointer whitespace-nowrap"
              >
                Catat Hadir
              </button>
            </form>
            <div className="pt-2">
              {!scanning ? (
                <button
                  type="button"
                  onClick={startCamera}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white border border-[#E3E6EC] text-[#111827] rounded-lg hover:bg-[#F6F7F9] cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-[#B45309]" />
                  Aktifkan Pemindai Kamera QR
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-red-50 border border-red-200 text-red-800 rounded-lg cursor-pointer"
                >
                  <Square className="w-4 h-4" />
                  Hentikan Kamera
                </button>
              )}
            </div>
          </div>

          <div className="lg:col-span-6">
            {scanning ? (
              <div className="relative rounded-xl overflow-hidden bg-[#162235] aspect-video">
                <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
                <canvas ref={canvasRef} className="hidden" />
              </div>
            ) : (
              <div className="rounded-xl border border-[#E3E6EC] bg-[#F6F7F9] p-8 text-center">
                <QrCode className="w-10 h-10 text-[#525B6B] mx-auto mb-2" />
                <p className="text-xs font-medium text-[#111827]">
                  Sesi Aktif Saat Ini: {sessions.filter((s) => s.isOpen).length}
                </p>
                <div className="mt-3 space-y-2 text-left max-w-sm mx-auto">
                  {sessions
                    .filter((s) => s.isOpen)
                    .slice(0, 3)
                    .map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between text-xs bg-white border border-[#E3E6EC] rounded-lg px-3 py-2"
                      >
                        <span className="truncate mr-2 font-medium text-[#111827]">
                          {s.courseCode} · P{s.meetingNumber}
                        </span>
                        <button
                          type="button"
                          onClick={() => setTokenInput(s.qrToken)}
                          className="font-mono text-[#B45309] hover:underline cursor-pointer shrink-0"
                        >
                          Salin Kode
                        </button>
                      </div>
                    ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Create Session Form (Dosen / Admin) */}
      {canManage && (
        <form
          onSubmit={handleCreateSession}
          className="bg-white border border-[#E3E6EC] rounded-xl p-6"
        >
          <h2 className="text-base font-semibold text-[#111827] mb-4">
            Buka Sesi Presensi QR Baru
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end">
            <div className="lg:col-span-4">
              <label className="block text-xs font-medium text-[#111827] mb-1">
                Mata Kuliah
              </label>
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg bg-white"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="lg:col-span-1">
              <label className="block text-xs font-medium text-[#111827] mb-1">
                Ke-
              </label>
              <input
                type="number"
                min={1}
                max={16}
                value={meetingNumber}
                onChange={(e) => setMeetingNumber(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-[#E3E6EC] rounded-lg"
              />
            </div>
            <div className="lg:col-span-4">
              <label className="block text-xs font-medium text-[#111827] mb-1">
                Topik Perkuliahan
              </label>
              <input
                type="text"
                maxLength={200}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="Contoh: Catur Weda & Panca Sradha"
                className="w-full px-3 py-2 text-sm border border-[#E3E6EC] rounded-lg"
              />
            </div>
            <div className="lg:col-span-1">
              <label className="block text-xs font-medium text-[#111827] mb-1">
                Menit
              </label>
              <input
                type="number"
                min={10}
                max={240}
                value={durationMins}
                onChange={(e) => setDurationMins(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono border border-[#E3E6EC] rounded-lg"
              />
            </div>
            <div className="lg:col-span-2">
              <button
                type="submit"
                disabled={creating || courses.length === 0}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium bg-[#B45309] text-white rounded-lg hover:bg-[#92400E] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                {creating ? 'Membuka...' : 'Buat QR'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Sessions List + Live QR Display */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 bg-white border border-[#E3E6EC] rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E3E6EC]">
            <h2 className="text-base font-semibold text-[#111827]">
              Daftar Sesi Presensi ({sessions.length})
            </h2>
          </div>
          {sessions.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#525B6B]">
              Belum ada sesi presensi QR yang dibuka.
            </div>
          ) : (
            <div className="divide-y divide-[#E3E6EC]">
              {sessions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSessionId(s.id)}
                  className={`w-full text-left px-5 py-4 transition-colors cursor-pointer ${
                    selectedSessionId === s.id ? 'bg-[#F6F7F9]' : 'hover:bg-[#F6F7F9]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs mb-1">
                    <span className="font-mono text-[#B45309]">
                      {s.courseCode} · Pertemuan {s.meetingNumber}
                    </span>
                    <span
                      className={`font-medium ${
                        s.isOpen ? 'text-[#15803D]' : 'text-[#525B6B]'
                      }`}
                    >
                      {s.isOpen ? 'Terbuka' : 'Ditutup'}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[#111827] truncate">{s.topic}</p>
                  <p className="text-xs text-[#525B6B] mt-0.5">{s.dateStr} · {s.dosenName}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-6">
          {activeSession ? (
            <>
              <div className="bg-white border border-[#E3E6EC] rounded-xl p-6 flex flex-col sm:flex-row items-center gap-6">
                <div className="w-52 h-52 shrink-0 bg-white border border-[#E3E6EC] rounded-xl flex items-center justify-center p-2">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`QR Presensi ${activeSession.courseCode}`}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <QrCode className="w-12 h-12 text-[#525B6B]" />
                  )}
                </div>
                <div className="flex-1 text-center sm:text-left space-y-3">
                  <div>
                    <p className="text-xs font-medium text-[#B45309]">
                      {activeSession.courseCode} · Pertemuan {activeSession.meetingNumber} ·{' '}
                      {activeSession.isOpen ? 'Sesi Terbuka' : 'Sesi Ditutup'}
                    </p>
                    <h3 className="text-lg font-semibold text-[#111827] mt-0.5">
                      {activeSession.courseName}
                    </h3>
                    <p className="text-xs text-[#525B6B] mt-1">{activeSession.topic}</p>
                  </div>
                  <div className="py-2.5 px-3.5 rounded-lg bg-[#F6F7F9] border border-[#E3E6EC] inline-block">
                    <p className="text-[11px] text-[#525B6B] mb-0.5">Kode Token Manual</p>
                    <p className="font-mono text-sm font-semibold text-[#111827] tracking-wide">
                      {activeSession.qrToken}
                    </p>
                  </div>
                  {canManage && (
                    <div className="flex flex-wrap justify-center sm:justify-start gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => handleToggleSession(activeSession)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#162235] text-white hover:bg-[#1F2E46] cursor-pointer"
                      >
                        {activeSession.isOpen ? (
                          <>
                            <Lock className="w-3.5 h-3.5" />
                            Tutup Sesi
                          </>
                        ) : (
                          <>
                            <Unlock className="w-3.5 h-3.5" />
                            Buka Kembali
                          </>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRotateToken(activeSession)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E3E6EC] text-[#111827] hover:bg-[#F6F7F9] cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        Perbarui Kode QR
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Attendee List */}
              <div className="bg-white border border-[#E3E6EC] rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#E3E6EC] flex items-center justify-between">
                  <h3 className="text-base font-semibold text-[#111827]">
                    Rekam Kehadiran ({records.length})
                  </h3>
                </div>
                {records.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[#525B6B]">
                    Belum ada mahasiswa yang melakukan presensi pada sesi ini.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-[#F6F7F9] border-b border-[#E3E6EC] text-left text-xs text-[#525B6B]">
                          <th className="px-5 py-3 font-medium">Mahasiswa</th>
                          <th className="px-5 py-3 font-medium">Metode</th>
                          <th className="px-5 py-3 font-medium">Waktu</th>
                          <th className="px-5 py-3 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E3E6EC]">
                        {records.map((rec) => (
                          <tr key={rec.id}>
                            <td className="px-5 py-3">
                              <p className="font-medium text-[#111827]">{rec.studentName}</p>
                              <p className="text-xs font-mono text-[#525B6B]">{rec.studentNim}</p>
                            </td>
                            <td className="px-5 py-3 text-xs text-[#525B6B] uppercase">
                              {rec.method}
                            </td>
                            <td className="px-5 py-3 text-xs text-[#525B6B] tabular-nums">
                              {formatTimestamp(rec.createdAt)}
                            </td>
                            <td className="px-5 py-3 text-xs">
                              {canManage ? (
                                <select
                                  value={rec.status}
                                  onChange={(e) =>
                                    handleOverrideStatus(rec, e.target.value as AttendanceStatus)
                                  }
                                  className="px-2 py-1 border border-[#E3E6EC] rounded-md bg-white text-xs capitalize"
                                >
                                  <option value="hadir">Hadir</option>
                                  <option value="izin">Izin</option>
                                  <option value="sakit">Sakit</option>
                                  <option value="alpha">Alpha</option>
                                </select>
                              ) : (
                                <span className="inline-flex items-center gap-1 font-medium text-[#15803D] capitalize">
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  {rec.status}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="bg-white border border-[#E3E6EC] rounded-xl p-12 text-center text-sm text-[#525B6B]">
              Pilih atau buat sesi presensi QR untuk menampilkan kode QR dan daftar kehadiran.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
