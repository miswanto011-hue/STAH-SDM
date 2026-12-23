import { doc, getDoc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { CURRENT_ACADEMIC_YEAR } from '../types';

export async function isCampusSeeded(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'meta', 'seed_v1'));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function seedCampusData(adminUid: string, adminName: string): Promise<void> {
  const already = await isCampusSeeded();
  if (already) return;

  const batch = writeBatch(db);
  const now = serverTimestamp();

  // 1. Two Program Studi
  batch.set(doc(db, 'prodi', 'PAH'), {
    id: 'PAH',
    code: 'PAH-S1',
    name: 'Pendidikan Agama Hindu',
    degree: 'S1 (S.Pd)',
    accreditation: 'Baik Sekali (LAMDIK)',
    headName: 'Dr. I Nyoman Suyasa, M.Ag.',
    description:
      'Program studi unggulan yang mencetak pendidik Agama Hindu profesional, berkarakter dharma, menguasai pedagogi modern, serta berwawasan multikultural di lingkungan Malang dan Nusantara.',
    totalSksRequired: 144,
    updatedAt: now,
  });

  batch.set(doc(db, 'prodi', 'ADK'), {
    id: 'ADK',
    code: 'ADK-S1',
    name: 'Agama dan Kebudayaan',
    degree: 'S1 (S.Ag)',
    accreditation: 'Baik Sekali (BAN-PT)',
    headName: 'Dr. Ni Made Widiastuti, M.Hum.',
    description:
      'Program studi interdisipliner yang mengkaji tradisi keagamaan Hindu, epigrafi, kesenian sakral Jawa Timur, manuskrip lontar, dan harmoni kebudayaan Nusantara kontemporer.',
    totalSksRequired: 144,
    updatedAt: now,
  });

  // 2. Authentic Courses (8 Courses across PAH and ADK)
  const courses = [
    {
      id: 'PAH101',
      code: 'PAH-101',
      name: 'Filsafat Weda dan Tattwa Dasar',
      prodiId: 'PAH',
      semester: 1,
      sks: 3,
      dosenId: adminUid,
      dosenName: 'Dr. I Nyoman Suyasa, M.Ag.',
      scheduleDay: 'Senin',
      scheduleTime: '08:00 - 10:30 WIB',
      room: 'Ruang Dharma 201',
      capacity: 40,
      enrolledCount: 18,
      academicYear: CURRENT_ACADEMIC_YEAR,
      description:
        'Kajian mendalam mengenai Panca Sradha, Sruti dan Smrti, serta landasan filosofis ajaran Weda dalam pembentukan karakter pendidik.',
      isActive: true,
    },
    {
      id: 'PAH204',
      code: 'PAH-204',
      name: 'Pedagogi Pendidikan Agama Hindu',
      prodiId: 'PAH',
      semester: 3,
      sks: 3,
      dosenId: adminUid,
      dosenName: 'Ida Ayu Ketut Pratiwi, M.Pd.H.',
      scheduleDay: 'Selasa',
      scheduleTime: '10:00 - 12:30 WIB',
      room: 'Ruang Saraswati 104',
      capacity: 35,
      enrolledCount: 16,
      academicYear: CURRENT_ACADEMIC_YEAR,
      description:
        'Perancangan perangkat pembelajaran Kurikulum Merdeka, asesmen otentik, dan strategi mengajar Pendidikan Agama Hindu di sekolah dasar hingga menengah.',
      isActive: true,
    },
    {
      id: 'PAH302',
      code: 'PAH-302',
      name: 'Bahasa Sanskerta dan Sloka Pilihan',
      prodiId: 'PAH',
      semester: 3,
      sks: 2,
      dosenId: adminUid,
      dosenName: 'I Gede Artha Wibawa, M.Fil.H.',
      scheduleDay: 'Rabu',
      scheduleTime: '08:30 - 10:10 WIB',
      room: 'Lab Bahasa 102',
      capacity: 30,
      enrolledCount: 14,
      academicYear: CURRENT_ACADEMIC_YEAR,
      description:
        'Penguasaan tata bahasa dasar Sanskerta, aksara Devanagari, pembacaan Bhagavadgita, dan terjemahan sloka-sloka pendidikan.',
      isActive: true,
    },
    {
      id: 'PAH405',
      code: 'PAH-405',
      name: 'Etika dan Susila Hindu Kontemporer',
      prodiId: 'PAH',
      semester: 5,
      sks: 3,
      dosenId: adminUid,
      dosenName: 'Dr. I Nyoman Suyasa, M.Ag.',
      scheduleDay: 'Kamis',
      scheduleTime: '13:00 - 15:30 WIB',
      room: 'Ruang Dharma 203',
      capacity: 40,
      enrolledCount: 12,
      academicYear: CURRENT_ACADEMIC_YEAR,
      description:
        'Penerapan Tri Hita Karana, Ahimsa, dan Satya dalam etika digital, kepemimpinan kampus, dan resolusi konflik sosial modern.',
      isActive: true,
    },
    {
      id: 'ADK101',
      code: 'ADK-101',
      name: 'Antropologi Agama dan Kebudayaan',
      prodiId: 'ADK',
      semester: 1,
      sks: 3,
      dosenId: adminUid,
      dosenName: 'Dr. Ni Made Widiastuti, M.Hum.',
      scheduleDay: 'Senin',
      scheduleTime: '13:00 - 15:30 WIB',
      room: 'Ruang Budaya 301',
      capacity: 35,
      enrolledCount: 15,
      academicYear: CURRENT_ACADEMIC_YEAR,
      description:
        'Pendekatan etnografis dalam memahami ritus, simbol, sistem kepercayaan lokal, dan dinamika kebudayaan Hindu di Jawa dan Bali.',
      isActive: true,
    },
    {
      id: 'ADK206',
      code: 'ADK-206',
      name: 'Candi dan Epigrafi Jawa Timur',
      prodiId: 'ADK',
      semester: 3,
      sks: 3,
      dosenId: adminUid,
      dosenName: 'Drs. Agung Pramana Putra, M.Si.',
      scheduleDay: 'Selasa',
      scheduleTime: '08:00 - 10:30 WIB',
      room: 'Galeri Riset 302',
      capacity: 30,
      enrolledCount: 13,
      academicYear: CURRENT_ACADEMIC_YEAR,
      description:
        'Telaah arsitektur dan relief candi Singosari, Kidal, Jago, serta prasasti klasik Malang Raya sebagai sumber sejarah kebudayaan.',
      isActive: true,
    },
    {
      id: 'ADK303',
      code: 'ADK-303',
      name: 'Filologi Lontar dan Sastra Kuno',
      prodiId: 'ADK',
      semester: 5,
      sks: 2,
      dosenId: adminUid,
      dosenName: 'Dr. Ni Made Widiastuti, M.Hum.',
      scheduleDay: 'Rabu',
      scheduleTime: '13:30 - 15:10 WIB',
      room: 'Ruang Naskah 304',
      capacity: 25,
      enrolledCount: 11,
      academicYear: CURRENT_ACADEMIC_YEAR,
      description:
        'Metode transkripsi, suntingan teks, dan interpretasi naskah Kakawin, Kidung, dan Lontar keagamaan Nusantara.',
      isActive: true,
    },
    {
      id: 'ADK408',
      code: 'ADK-408',
      name: 'Dialog Lintas Agama dan Harmoni',
      prodiId: 'ADK',
      semester: 5,
      sks: 2,
      dosenId: adminUid,
      dosenName: 'Komang Sri Rahayu, M.Ag.',
      scheduleDay: 'Jumat',
      scheduleTime: '08:30 - 10:10 WIB',
      room: 'Aula Shantika',
      capacity: 50,
      enrolledCount: 22,
      academicYear: CURRENT_ACADEMIC_YEAR,
      description:
        'Studi moderasi beragama, kearifan lokal Bhinneka Tunggal Ika, dan praktik kolaborasi komunitas lintas iman di Malang.',
      isActive: true,
    },
  ];

  for (const c of courses) {
    batch.set(doc(db, 'courses', c.id), {
      ...c,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 3. Initial LMS Modules (compact subset across flagship courses)
  const modules = [
    {
      id: 'mod_pah101_w1',
      courseId: 'PAH101',
      weekNumber: 1,
      title: 'Pengantar Kodifikasi Weda dan Panca Sradha',
      type: 'materi',
      summary: 'Gambaran umum Catur Weda, Upawedangga, serta kedudukan Sruti dan Smrti.',
      content:
        'Pada pertemuan pertama ini mahasiswa mempelajari struktur dasar kitab suci Weda yang dihimpun oleh Rsi Vyasa menjadi Rigweda, Samaweda, Yajurweda, dan Atharwaweda, serta kaitannya dengan lima keyakinan dasar (Panca Sradha) umat Hindu.',
      resourceUrl: '',
      dueDate: '',
      authorId: adminUid,
    },
    {
      id: 'mod_pah101_w2',
      courseId: 'PAH101',
      weekNumber: 2,
      title: 'Tugas Esai: Relevansi Brahman dan Atman dalam Pendidikan Karakter',
      type: 'tugas',
      summary: 'Analisis singkat 600-800 kata dengan rujukan minimal dua sloka Upanisad.',
      content:
        'Susunlah refleksi akademik mengenai bagaimana konsep kesatuan Atman dan Brahman dapat membangun empati, kejujuran, dan sikap saling menghormati di ruang kelas multikultural.',
      resourceUrl: '',
      dueDate: '2027-01-12',
      authorId: adminUid,
    },
    {
      id: 'mod_adk206_w1',
      courseId: 'ADK206',
      weekNumber: 1,
      title: 'Ikonografi dan Narasi Relief Candi Jago & Kidal',
      type: 'materi',
      summary: 'Membaca relief Kunjarakarna dan Garudeya sebagai media pendidikan moral masa Singosari.',
      content:
        'Candi-candi di sekitar Malang menyimpan warisan narasi visual Hindu-Buddha yang kaya. Pada modul ini mahasiswa mengidentifikasi gaya pahat relief, simbolisme flora padma, serta pesan dharma yang dipahatkan pada kaki candi.',
      resourceUrl: '',
      dueDate: '',
      authorId: adminUid,
    },
  ];

  // Commit parent documents first so security rule exists() checks on subcollections pass
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'courses');
  }

  const modBatch = writeBatch(db);
  for (const m of modules) {
    modBatch.set(doc(db, 'courses', m.courseId, 'modules', m.id), {
      ...m,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 4. Campus Announcements
  const announcements = [
    {
      id: 'ann_krs_2026',
      title: 'Jadwal Pengisian dan Validasi KRS Semester Ganjil 2026/2027',
      body: 'Seluruh mahasiswa Prodi Pendidikan Agama Hindu dan Prodi Agama dan Kebudayaan wajib menyelesaikan pengisian KRS online maksimal 10 Januari 2027 dengan batas maksimal 24 SKS. Hubungi dosen pembimbing akademik atau admin prodi apabila terdapat kendala kuota kelas.',
      targetRole: 'ALL',
      prodiId: 'ALL',
      authorId: adminUid,
      authorName: adminName,
    },
    {
      id: 'ann_kajian_candi',
      title: 'Kuliah Lapangan Epigrafi Candi Kidal dan Singosari',
      body: 'Mahasiswa peserta mata kuliah Candi dan Epigrafi Jawa Timur (ADK-206) diharapkan berkumpul di pelataran Aula Shantika pukul 07:30 WIB pada hari Sabtu mendatang dengan membawa buku catatan observasi lapangan.',
      targetRole: 'mahasiswa',
      prodiId: 'ADK',
      authorId: adminUid,
      authorName: adminName,
    },
  ];

  for (const a of announcements) {
    modBatch.set(doc(db, 'announcements', a.id), {
      ...a,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 5. Discussion Threads
  const threads = [
    {
      id: 'thr_refleksi_dharma',
      courseId: 'GLOBAL',
      courseName: 'Forum Umum Kampus',
      prodiId: 'ALL',
      title: 'Implementasi Nilai Tri Hita Karana dalam Kehidupan Akademik Digital',
      body: 'Bagaimana civitas akademika STAH Shantika Dharma Malang menjaga harmoni Parahyangan, Pawongan, dan Palemahan saat kegiatan perkuliahan semakin terintegrasi dengan sistem daring dan LMS?',
      category: 'refleksi-dharma',
      authorId: adminUid,
      authorName: adminName,
      authorRole: 'admin',
      replyCount: 0,
      isPinned: true,
    },
    {
      id: 'thr_pah_pedagogi',
      courseId: 'PAH204',
      courseName: 'Pedagogi Pendidikan Agama Hindu',
      prodiId: 'PAH',
      title: 'Berbagi Praktik Baik Media Ajar Cerita Itihasa untuk Siswa SD/SMP',
      body: 'Silakan bagikan ide media pembelajaran interaktif yang pernah Anda rancang untuk mengenalkan nilai-nilai Ramayana dan Mahabharata secara kontekstual bagi peserta didik.',
      category: 'diskusi',
      authorId: adminUid,
      authorName: adminName,
      authorRole: 'dosen',
      replyCount: 0,
      isPinned: false,
    },
  ];

  for (const t of threads) {
    modBatch.set(doc(db, 'discussions', t.id), {
      ...t,
      createdAt: now,
      updatedAt: now,
    });
  }

  // 6. Sentinel marker
  modBatch.set(doc(db, 'meta', 'seed_v1'), {
    seeded: true,
    seededBy: adminUid,
    createdAt: now,
  });

  try {
    await modBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'meta/seed_v1');
  }
}
