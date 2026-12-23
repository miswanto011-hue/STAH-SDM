import { useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  BookOpen,
  CalendarCheck,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  QrCode,
  Shield,
  X,
} from 'lucide-react';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from './firebase';
import {
  CAMPUS_IMAGES,
  type Announcement,
  type AppSection,
  type AttendanceSession,
  type Course,
  type DiscussionThread,
  type Enrollment,
  type Grade,
  type Prodi,
  type ProdiId,
  type UserProfile,
  type UserRole,
} from './types';
import { isCampusSeeded, seedCampusData } from './services/seedService';
import { ROLE_LABELS } from './utils/academic';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ImageWithFallback } from './components/ImageWithFallback';
import { LoginView } from './components/LoginView';
import { OnboardingModal } from './components/OnboardingModal';
import { OverviewView } from './components/OverviewView';
import { LmsCoursesView } from './components/LmsCoursesView';
import { KrsView } from './components/KrsView';
import { QrAttendanceView } from './components/QrAttendanceView';
import { GradesView } from './components/GradesView';
import { ForumView } from './components/ForumView';
import { AdminCampusView } from './components/AdminCampusView';

const NAV_ITEMS: { id: AppSection; label: string; icon: typeof LayoutDashboard; staffOnly?: boolean }[] = [
  { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'lms', label: 'Ruang Kelas LMS', icon: BookOpen },
  { id: 'krs', label: 'KRS Online', icon: CalendarCheck },
  { id: 'presensi', label: 'Presensi QR Code', icon: QrCode },
  { id: 'nilai', label: 'Rekap Nilai & KHS', icon: GraduationCap },
  { id: 'forum', label: 'Forum Diskusi', icon: MessageSquare },
  { id: 'admin', label: 'Manajemen Kampus', icon: Shield, staffOnly: true },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [previewRole, setPreviewRole] = useState<UserRole | null>(null);

  const [section, setSection] = useState<AppSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live Firestore Collections
  const [prodis, setProdis] = useState<Prodi[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [enrollments, setEnrollments] = useState<Enrollment[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [sessions, setSessions] = useState<AttendanceSession[]>([]);
  const [threads, setThreads] = useState<DiscussionThread[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [campusUsers, setCampusUsers] = useState<UserProfile[]>([]);
  const [isSeeded, setIsSeeded] = useState(true);

  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setPreviewRole(null);
        return;
      }
      setProfileLoading(true);
      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        } else {
          setProfile(null);
        }
        const seeded = await isCampusSeeded();
        setIsSeeded(seeded);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
      } finally {
        setProfileLoading(false);
      }
    });
    return unsub;
  }, []);

  // Subscribe to campus collections once authenticated + profile ready
  const uid = profile?.uid;
  const userRole = profile?.role;
  const isPrivileged = userRole === 'admin' || userRole === 'dosen' || userRole === 'manajemen';

  useEffect(() => {
    if (!authReady || !uid || !userRole) return;

    const unsubs: (() => void)[] = [];

    unsubs.push(
      onSnapshot(
        query(collection(db, 'prodi'), limit(10)),
        (snap) => setProdis(snap.docs.map((d) => d.data() as Prodi)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'prodi')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'courses'), limit(100)),
        (snap) => setCourses(snap.docs.map((d) => d.data() as Course)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'courses')
      )
    );

    const enrollQuery = isPrivileged
      ? query(collection(db, 'enrollments'), limit(200))
      : query(collection(db, 'enrollments'), where('studentId', '==', uid), limit(100));
    unsubs.push(
      onSnapshot(
        enrollQuery,
        (snap) => setEnrollments(snap.docs.map((d) => d.data() as Enrollment)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'enrollments')
      )
    );

    const gradeQuery = isPrivileged
      ? query(collection(db, 'grades'), limit(250))
      : query(collection(db, 'grades'), where('studentId', '==', uid), limit(100));
    unsubs.push(
      onSnapshot(
        gradeQuery,
        (snap) => setGrades(snap.docs.map((d) => d.data() as Grade)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'grades')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'attendanceSessions'), orderBy('createdAt', 'desc'), limit(60)),
        (snap) => setSessions(snap.docs.map((d) => d.data() as AttendanceSession)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'attendanceSessions')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'discussions'), orderBy('createdAt', 'desc'), limit(60)),
        (snap) => setThreads(snap.docs.map((d) => d.data() as DiscussionThread)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'discussions')
      )
    );

    unsubs.push(
      onSnapshot(
        query(collection(db, 'announcements'), orderBy('createdAt', 'desc'), limit(30)),
        (snap) => setAnnouncements(snap.docs.map((d) => d.data() as Announcement)),
        (err) => handleFirestoreError(err, OperationType.LIST, 'announcements')
      )
    );

    if (isPrivileged) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(150)),
          (snap) => setCampusUsers(snap.docs.map((d) => d.data() as UserProfile)),
          (err) => handleFirestoreError(err, OperationType.LIST, 'users')
        )
      );
    }

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, uid, userRole, isPrivileged]);

  const handleLogin = async () => {
    setLoginLoading(true);
    setLoginError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setLoginError(
        err instanceof Error
          ? err.message
          : 'Gagal masuk dengan Google. Pastikan pop-up browser diizinkan.'
      );
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    await signOut(auth);
    setSection('overview');
  };

  const isBootstrappedAdmin =
    Boolean(authUser?.emailVerified) && authUser?.email === BOOTSTRAPPED_ADMIN_EMAIL;

  const handleCompleteOnboarding = async (data: {
    fullName: string;
    displayCode: string;
    prodiId: ProdiId | 'ALL';
    semester: number;
  }) => {
    if (!authUser) return;
    const assignedRole: UserRole = isBootstrappedAdmin ? 'admin' : 'mahasiswa';
    const newProfile: UserProfile = {
      uid: authUser.uid,
      fullName: data.fullName,
      displayCode: data.displayCode,
      role: assignedRole,
      prodiId: data.prodiId,
      semester: data.semester,
      status: 'aktif',
    };
    try {
      await setDoc(doc(db, 'users', authUser.uid), {
        ...newProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'users', authUser.uid, 'private', 'info'), {
        ownerId: authUser.uid,
        email: authUser.email || '',
        phone: '',
        address: '',
        updatedAt: serverTimestamp(),
      });
      setProfile(newProfile);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${authUser.uid}`);
    }
  };

  const handleSeed = async () => {
    if (!profile || profile.role !== 'admin') return;
    await seedCampusData(profile.uid, profile.fullName);
    setIsSeeded(true);
  };

  const effectiveRole: UserRole =
    profile?.role === 'admin' && previewRole ? previewRole : profile?.role || 'mahasiswa';

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.staffOnly || effectiveRole === 'admin' || effectiveRole === 'manajemen'
  );

  const activeNavTitle =
    NAV_ITEMS.find((n) => n.id === section)?.label || 'Ringkasan';

  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-[#F6F7F9] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 rounded-lg bg-[#162235] mx-auto overflow-hidden border border-[#E3E6EC]">
            <ImageWithFallback
              src={CAMPUS_IMAGES.emblem}
              alt="STAH"
              className="w-full h-full object-cover"
            />
          </div>
          <p className="text-sm text-[#525B6B]">Memuat Portal STAH Shantika Dharma...</p>
        </div>
      </div>
    );
  }

  if (!authUser) {
    return (
      <ErrorBoundary>
        <LoginView onLogin={handleLogin} error={loginError} loading={loginLoading} />
      </ErrorBoundary>
    );
  }

  if (!profile) {
    return (
      <ErrorBoundary>
        <OnboardingModal
          defaultName={authUser.displayName || ''}
          email={authUser.email || ''}
          isAdminUser={isBootstrappedAdmin}
          onComplete={handleCompleteOnboarding}
        />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#F6F7F9] flex">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-[#162235] text-white no-print sticky top-0 h-screen">
          <div className="p-6 border-b border-white/10 flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg overflow-hidden border border-white/15 shrink-0 bg-[#162235]">
              <ImageWithFallback
                src={CAMPUS_IMAGES.emblem}
                alt="STAH Shantika Dharma"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-semibold text-white truncate">
                STAH Shantika
              </p>
              <p className="text-[11px] text-amber-200/90 truncate">
                SIAKAD &amp; LMS Malang
              </p>
            </div>
          </div>

          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? 'bg-[#B45309] text-white'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Admin Role Preview Switcher */}
          {profile.role === 'admin' && (
            <div className="px-4 py-3 border-t border-white/10">
              <label className="block text-[11px] text-slate-400 mb-1.5">
                Pratinjau Peran Portal
              </label>
              <select
                value={effectiveRole}
                onChange={(e) => {
                  const next = e.target.value as UserRole;
                  setPreviewRole(next === 'admin' ? null : next);
                  if (section === 'admin' && next !== 'admin' && next !== 'manajemen') {
                    setSection('overview');
                  }
                }}
                className="w-full px-2.5 py-1.5 text-xs bg-[#1F2E46] text-white border border-white/15 rounded-md focus:outline-none"
              >
                <option value="admin">Admin SIAKAD</option>
                <option value="manajemen">Manajemen Kampus</option>
                <option value="dosen">Dosen</option>
                <option value="mahasiswa">Mahasiswa</option>
              </select>
            </div>
          )}

          {/* Account Footer */}
          <div className="p-4 border-t border-white/10">
            <div className="mb-3">
              <p className="text-sm font-medium text-white truncate">{profile.fullName}</p>
              <p className="text-xs text-slate-400 truncate">
                {ROLE_LABELS[effectiveRole]} · {profile.displayCode || '-'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-200 border border-white/15 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex no-print">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setMobileMenuOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative w-72 max-w-[85vw] bg-[#162235] text-white flex flex-col h-full">
              <div className="p-5 border-b border-white/10 flex items-center justify-between">
                <span className="font-display text-sm font-semibold">
                  STAH Shantika Dharma
                </span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Tutup menu"
                  className="p-1 text-slate-300"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 p-4 space-y-1">
                {visibleNav.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSection(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg cursor-pointer ${
                        active ? 'bg-[#B45309] text-white' : 'text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {item.label}
                    </button>
                  );
                })}
              </nav>
              <div className="p-4 border-t border-white/10">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white border border-white/20 rounded-lg cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar
                </button>
              </div>
            </aside>
          </div>
        )}

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Breadcrumb Bar */}
          <header className="h-16 bg-white border-b border-[#E3E6EC] px-4 sm:px-8 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Buka menu"
                className="lg:hidden p-2 -ml-2 text-[#111827] cursor-pointer"
              >
                <Menu className="w-5 h-5" />
              </button>
              <p className="text-sm text-[#525B6B] truncate">
                <span className="hidden sm:inline">STAH Shantika Dharma / </span>
                <strong className="font-semibold text-[#111827]">{activeNavTitle}</strong>
              </p>
            </div>
            <div className="flex items-center gap-4 shrink-0 text-xs text-[#525B6B]">
              <span className="hidden sm:inline whitespace-nowrap">
                {ROLE_LABELS[effectiveRole]}
              </span>
              {profile.role === 'admin' && previewRole && (
                <button
                  type="button"
                  onClick={() => setPreviewRole(null)}
                  className="px-3 py-1.5 font-medium bg-[#162235] text-white rounded-md cursor-pointer whitespace-nowrap"
                >
                  Kembali ke Admin
                </button>
              )}
            </div>
          </header>

          {/* Main Content Viewport */}
          <main className="flex-1 w-full max-w-[1280px] mx-auto px-4 sm:px-8 py-8">
            {section === 'overview' && (
              <OverviewView
                profile={profile}
                effectiveRole={effectiveRole}
                prodis={prodis}
                courses={courses}
                enrollments={enrollments}
                grades={grades}
                sessions={sessions}
                announcements={announcements}
                campusUsers={campusUsers}
                isSeeded={isSeeded}
                onSeed={handleSeed}
                onNavigate={setSection}
              />
            )}
            {section === 'lms' && (
              <LmsCoursesView
                profile={profile}
                effectiveRole={effectiveRole}
                courses={courses}
                enrollments={enrollments}
              />
            )}
            {section === 'krs' && (
              <KrsView
                profile={profile}
                effectiveRole={effectiveRole}
                courses={courses}
                enrollments={enrollments}
              />
            )}
            {section === 'presensi' && (
              <QrAttendanceView
                profile={profile}
                effectiveRole={effectiveRole}
                courses={courses}
                sessions={sessions}
              />
            )}
            {section === 'nilai' && (
              <GradesView
                profile={profile}
                effectiveRole={effectiveRole}
                courses={courses}
                enrollments={enrollments}
                grades={grades}
              />
            )}
            {section === 'forum' && (
              <ForumView
                profile={profile}
                effectiveRole={effectiveRole}
                courses={courses}
                threads={threads}
              />
            )}
            {section === 'admin' && (
              <AdminCampusView
                profile={profile}
                effectiveRole={effectiveRole}
                campusUsers={campusUsers}
                prodis={prodis}
                courses={courses}
                announcements={announcements}
              />
            )}
          </main>
        </div>
      </div>
    </ErrorBoundary>
  );
}
