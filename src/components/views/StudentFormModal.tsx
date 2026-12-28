import React, { useEffect, useState } from 'react';
import {
  Download,
  FileText,
  Plus,
  Printer,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAppData } from '../../contexts/AppDataContext';
import { useAuth } from '../../contexts/AuthContext';
import {
  addAchievement,
  addDocumentMeta,
  addNote,
  deleteAchievement,
  deleteDocumentMeta,
  deleteNote,
  fetchStudentBundle,
  saveStudentFull,
} from '../../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../../lib/firebase';
import {
  deleteLocalFile,
  fileToDataUrl,
  formatBytes,
  getLocalFile,
  saveLocalFile,
} from '../../lib/localFiles';
import {
  ADMISSION_PATHS,
  BLOOD_TYPES,
  EDUCATION_LEVELS,
  INCOME_BRACKETS,
  isSafeHttpUrl,
  makeSafeId,
  RELIGIONS,
} from '../../lib/validation';
import type {
  Student,
  StudentAchievement,
  StudentDocument,
  StudentEducation,
  StudentFamily,
  StudentHealth,
  StudentNote,
} from '../../types/bisd';
import {
  inputCls,
  labelCls,
  Modal,
  primaryBtnCls,
  secondaryBtnCls,
} from '../ui/Common';

type TabKey = 'identitas' | 'orangtua' | 'wali' | 'pendidikan' | 'kesehatan' | 'prestasi' | 'catatan';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'identitas', label: '1. Identitas' },
  { key: 'orangtua', label: '2. Ayah & Ibu' },
  { key: 'wali', label: '3. Wali' },
  { key: 'pendidikan', label: '4. Pendidikan' },
  { key: 'kesehatan', label: '5. Kesehatan' },
  { key: 'prestasi', label: '6. Prestasi' },
  { key: 'catatan', label: '7. Catatan & Dokumen' },
];

export function StudentFormModal({
  open,
  onClose,
  student,
  initialEnrollmentType = 'baru',
  readOnly = false,
  onSaved,
  onPrintStudent,
}: {
  open: boolean;
  onClose: () => void;
  student?: Student | null;
  initialEnrollmentType?: 'baru' | 'pindahan';
  readOnly?: boolean;
  onSaved: () => void;
  onPrintStudent?: (studentId: string) => void;
}) {
  const { classes, academicYears, actor, notify } = useAppData();
  const { canWrite, canReadPII } = useAuth();
  const effectiveReadOnly = readOnly || !canWrite;

  const [tab, setTab] = useState<TabKey>('identitas');
  const [loadingBundle, setLoadingBundle] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [stu, setStu] = useState<Partial<Student>>({});
  const [fam, setFam] = useState<Partial<StudentFamily>>({});
  const [edu, setEdu] = useState<Partial<StudentEducation>>({});
  const [hlt, setHlt] = useState<Partial<StudentHealth>>({});
  const [achievements, setAchievements] = useState<StudentAchievement[]>([]);
  const [notes, setNotes] = useState<StudentNote[]>([]);
  const [documents, setDocuments] = useState<StudentDocument[]>([]);
  const [localPhotoPreview, setLocalPhotoPreview] = useState<string | null>(null);

  // Sub-forms for tab 6 & 7
  const [newAch, setNewAch] = useState({ activity: '', category: 'Akademik', level: 'Kabupaten/Kota', rank: 'Juara 1', year: new Date().getFullYear().toString(), organizer: '' });
  const [newNote, setNewNote] = useState({ title: '', category: 'Umum', content: '' });
  const [docType, setDocType] = useState('Akta Kelahiran');

  useEffect(() => {
    if (!open) return;
    setTab('identitas');
    setErrorMsg(null);
    setLocalPhotoPreview(null);

    if (!student) {
      const defaultYear = academicYears.find((y) => y.isActive) || academicYears[0];
      setStu({
        nis: '',
        nisn: '',
        nik: '',
        fullName: '',
        nickname: '',
        gender: 'L',
        religion: 'Islam',
        nationality: 'Indonesia',
        status: 'Aktif',
        enrollmentType: initialEnrollmentType,
        entryYear: new Date().getFullYear().toString(),
        currentAcademicYearId: defaultYear?.id || '',
        currentClassId: '',
        archived: false,
      });
      setFam({ fatherStatus: 'Hidup', motherStatus: 'Hidup' });
      setEdu({
        acceptedDate: new Date().toISOString().slice(0, 10),
        admissionPath: initialEnrollmentType === 'pindahan' ? 'Mutasi Masuk' : 'Zonasi',
        entryYear: new Date().getFullYear().toString(),
      });
      setHlt({ bloodType: 'Belum Diketahui' });
      setAchievements([]);
      setNotes([]);
      setDocuments([]);
      return;
    }

    setStu({ ...student });
    setLoadingBundle(true);
    fetchStudentBundle(student, canReadPII)
      .then(async (bundle) => {
        setFam(bundle.family || { studentId: student.id, fatherStatus: 'Hidup', motherStatus: 'Hidup' });
        setEdu(bundle.education || { studentId: student.id });
        setHlt(bundle.health || { studentId: student.id });
        setAchievements(bundle.achievements);
        setNotes(bundle.notes);
        setDocuments(bundle.documents);
        if (student.photoUrl?.startsWith('idb://')) {
          const file = await getLocalFile(student.photoUrl.replace('idb://', ''));
          if (file) setLocalPhotoPreview(file.dataUrl);
        }
      })
      .catch((err) => {
        setErrorMsg(formatFriendlyFirebaseError(err));
      })
      .finally(() => setLoadingBundle(false));
  }, [open, student, initialEnrollmentType, academicYears, canReadPII]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('error', 'Foto harus berupa berkas gambar (JPG/PNG/WEBP).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      notify('error', 'Ukuran foto maksimal 2 MB.');
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      const key = `photo_${student?.id || makeSafeId('tmp')}`;
      await saveLocalFile(key, dataUrl, file.name, file.type);
      setLocalPhotoPreview(dataUrl);
      setStu((prev) => ({ ...prev, photoUrl: `idb://${key}` }));
      notify('success', 'Foto disimpan di penyimpanan lokal browser (IndexedDB) agar hemat kuota Firebase.');
    } catch {
      notify('error', 'Gagal memproses berkas foto.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || effectiveReadOnly) return;
    setErrorMsg(null);
    if (!stu.nis?.trim()) {
      setTab('identitas');
      setErrorMsg('NIS wajib diisi dan harus unik.');
      return;
    }
    if (!stu.fullName?.trim() || stu.fullName.trim().length < 2) {
      setTab('identitas');
      setErrorMsg('Nama lengkap wajib diisi (minimal 2 karakter).');
      return;
    }
    setSaving(true);
    try {
      const selectedClass = classes.find((c) => c.id === stu.currentClassId);
      const selectedYear = academicYears.find((y) => y.id === stu.currentAcademicYearId);
      await saveStudentFull(
        {
          student: stu,
          family: fam,
          education: edu,
          health: hlt,
          className: selectedClass?.name,
          academicYearName: selectedYear ? `${selectedYear.name} ${selectedYear.semester}` : undefined,
        },
        actor,
        student || undefined,
        canReadPII
      );
      notify('success', student ? `Data ${stu.fullName} berhasil diperbarui.` : `Siswa baru ${stu.fullName} berhasil ditambahkan.`);
      onSaved();
      onClose();
    } catch (err) {
      const msg = formatFriendlyFirebaseError(err);
      setErrorMsg(msg);
      notify('error', msg);
    } finally {
      setSaving(false);
    }
  };

  const handleAddAchievement = async () => {
    if (!actor || !student || !newAch.activity.trim()) return;
    try {
      const id = await addAchievement({ ...newAch, studentId: student.id }, actor);
      setAchievements((prev) => [...prev, { id, ...newAch, studentId: student.id, createdBy: actor.uid, createdAt: new Date().toISOString() }]);
      setNewAch({ activity: '', category: 'Akademik', level: 'Kabupaten/Kota', rank: 'Juara 1', year: new Date().getFullYear().toString(), organizer: '' });
      notify('success', 'Prestasi ditambahkan.');
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    }
  };

  const handleDeleteAchievement = async (id: string) => {
    if (!actor) return;
    try {
      await deleteAchievement(id, actor);
      setAchievements((prev) => prev.filter((a) => a.id !== id));
      notify('success', 'Prestasi dihapus.');
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    }
  };

  const handleAddNote = async () => {
    if (!actor || !student || !newNote.title.trim() || !newNote.content.trim()) return;
    try {
      const id = await addNote({ ...newNote, studentId: student.id }, actor);
      setNotes((prev) => [...prev, { id, ...newNote, studentId: student.id, createdBy: actor.uid, createdAt: new Date().toISOString() }]);
      setNewNote({ title: '', category: 'Umum', content: '' });
      notify('success', 'Catatan ditambahkan.');
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    }
  };

  const handleDeleteNote = async (id: string) => {
    if (!actor) return;
    try {
      await deleteNote(id, actor);
      setNotes((prev) => prev.filter((n) => n.id !== id));
      notify('success', 'Catatan dihapus.');
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    }
  };

  const handleUploadDocument = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !actor || !student) return;
    if (file.size > 5 * 1024 * 1024) {
      notify('error', 'Ukuran dokumen maksimal 5 MB.');
      return;
    }
    try {
      const dataUrl = await fileToDataUrl(file);
      const storageKey = `doc_${student.id}_${makeSafeId('f')}`;
      await saveLocalFile(storageKey, dataUrl, file.name, file.type);
      const id = await addDocumentMeta(
        {
          studentId: student.id,
          docType,
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          storageRef: `idb://${storageKey}`,
        },
        actor
      );
      setDocuments((prev) => [
        ...prev,
        {
          id,
          studentId: student.id,
          docType,
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          storageRef: `idb://${storageKey}`,
          createdBy: actor.uid,
          createdAt: new Date().toISOString(),
        },
      ]);
      notify('success', `Dokumen "${file.name}" disimpan (file lokal IndexedDB, metadata di Firebase).`);
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    }
    e.target.value = '';
  };

  const handleDownloadDoc = async (docItem: StudentDocument) => {
    if (!docItem.storageRef?.startsWith('idb://')) {
      notify('info', 'Dokumen ini tidak tersimpan pada penyimpanan lokal browser ini.');
      return;
    }
    const local = await getLocalFile(docItem.storageRef.replace('idb://', ''));
    if (!local) {
      notify('error', 'Berkas fisik tidak ditemukan di browser ini (hanya metadata di Firebase).');
      return;
    }
    const a = document.createElement('a');
    a.href = local.dataUrl;
    a.download = docItem.fileName;
    a.click();
  };

  const handleDeleteDoc = async (docItem: StudentDocument) => {
    if (!actor) return;
    try {
      await deleteDocumentMeta(docItem.id, actor);
      if (docItem.storageRef?.startsWith('idb://')) {
        await deleteLocalFile(docItem.storageRef.replace('idb://', ''));
      }
      setDocuments((prev) => prev.filter((d) => d.id !== docItem.id));
      notify('success', 'Dokumen dihapus.');
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    }
  };

  const previewPhoto = localPhotoPreview || (isSafeHttpUrl(stu.photoUrl) ? stu.photoUrl : null);

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="2xl"
      title={
        student
          ? effectiveReadOnly
            ? `Detail Buku Induk — ${student.fullName}`
            : `Edit Buku Induk — ${student.fullName}`
          : initialEnrollmentType === 'pindahan'
            ? 'Tambah Siswa Pindahan'
            : 'Penerimaan Siswa Baru'
      }
      subtitle={
        student
          ? `NIS ${student.nis}${student.nisn ? ` · NISN ${student.nisn}` : ''} · Status ${student.status}`
          : 'Lengkapi formulir tujuh tab di bawah. NIS wajib unik; NISN unik jika diisi.'
      }
    >
      <div className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-200 pb-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === t.key
                ? 'bg-navy-900 text-white'
                : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {errorMsg}
        </div>
      )}

      {loadingBundle ? (
        <p className="py-12 text-center text-sm text-slate-500">Memuat berkas buku induk siswa...</p>
      ) : (
        <form onSubmit={handleSubmit}>
          {tab === 'identitas' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              <div className="md:col-span-3 flex flex-col items-center gap-3">
                <div className="h-36 w-28 overflow-hidden rounded-lg border border-slate-300 bg-slate-100 flex items-center justify-center text-xs text-slate-400">
                  {previewPhoto ? (
                    <img src={previewPhoto} alt="Foto siswa" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
                  ) : (
                    <span>Pas Foto 3x4</span>
                  )}
                </div>
                {!effectiveReadOnly && (
                  <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer">
                    <Upload className="h-3.5 w-3.5" />
                    Unggah Foto
                    <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
                  </label>
                )}
              </div>

              <div className="md:col-span-9 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div>
                  <label className={labelCls}>NIS *</label>
                  <input className={inputCls} disabled={effectiveReadOnly} required value={stu.nis || ''} onChange={(e) => setStu({ ...stu, nis: e.target.value })} placeholder="Contoh: 2025001" />
                </div>
                <div>
                  <label className={labelCls}>NISN (Unik jika diisi)</label>
                  <input className={inputCls} disabled={effectiveReadOnly} value={stu.nisn || ''} onChange={(e) => setStu({ ...stu, nisn: e.target.value })} placeholder="10 digit NISN" />
                </div>
                <div>
                  <label className={labelCls}>NIK</label>
                  <input className={inputCls} disabled={effectiveReadOnly} value={stu.nik || ''} onChange={(e) => setStu({ ...stu, nik: e.target.value })} placeholder="16 digit NIK" />
                </div>
                <div className="sm:col-span-2">
                  <label className={labelCls}>Nama Lengkap *</label>
                  <input className={inputCls} disabled={effectiveReadOnly} required value={stu.fullName || ''} onChange={(e) => setStu({ ...stu, fullName: e.target.value })} />
                </div>
                <div>
                  <label className={labelCls}>Nama Panggilan</label>
                  <input className={inputCls} disabled={effectiveReadOnly} value={stu.nickname || ''} onChange={(e) => setStu({ ...stu, nickname: e.target.value })} />
                </div>
                <div>
                  <label className={labelCls}>Jenis Kelamin *</label>
                  <select className={inputCls} disabled={effectiveReadOnly} value={stu.gender || 'L'} onChange={(e) => setStu({ ...stu, gender: e.target.value as 'L' | 'P' })}>
                    <option value="L">Laki-laki</option>
                    <option value="P">Perempuan</option>
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Tempat Lahir</label>
                  <input className={inputCls} disabled={effectiveReadOnly} value={stu.birthPlace || ''} onChange={(e) => setStu({ ...stu, birthPlace: e.target.value })} />
                </div>
                <div>
                  <label className={labelCls}>Tanggal Lahir</label>
                  <input type="date" className={inputCls} disabled={effectiveReadOnly} value={stu.birthDate || ''} onChange={(e) => setStu({ ...stu, birthDate: e.target.value })} />
                </div>
                <div>
                  <label className={labelCls}>Agama</label>
                  <select className={inputCls} disabled={effectiveReadOnly} value={stu.religion || 'Islam'} onChange={(e) => setStu({ ...stu, religion: e.target.value })}>
                    {RELIGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Kewarganegaraan</label>
                  <input className={inputCls} disabled={effectiveReadOnly} value={stu.nationality || 'Indonesia'} onChange={(e) => setStu({ ...stu, nationality: e.target.value })} />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className={labelCls}>Anak ke-</label>
                    <input type="number" min={1} className={inputCls} disabled={effectiveReadOnly} value={stu.childOrder ?? ''} onChange={(e) => setStu({ ...stu, childOrder: e.target.value ? Number(e.target.value) : undefined })} />
                  </div>
                  <div>
                    <label className={labelCls}>Jml Saudara</label>
                    <input type="number" min={0} className={inputCls} disabled={effectiveReadOnly} value={stu.siblingsCount ?? ''} onChange={(e) => setStu({ ...stu, siblingsCount: e.target.value ? Number(e.target.value) : undefined })} />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Telepon / HP</label>
                  <input className={inputCls} disabled={effectiveReadOnly} value={stu.phone || ''} onChange={(e) => setStu({ ...stu, phone: e.target.value })} />
                </div>
                <div>
                  <label className={labelCls}>Email</label>
                  <input type="email" className={inputCls} disabled={effectiveReadOnly} value={stu.email || ''} onChange={(e) => setStu({ ...stu, email: e.target.value })} />
                </div>
                <div>
                  <label className={labelCls}>Status Siswa</label>
                  <select className={inputCls} disabled={effectiveReadOnly} value={stu.status || 'Aktif'} onChange={(e) => setStu({ ...stu, status: e.target.value as Student['status'] })}>
                    <option value="Aktif">Aktif</option>
                    <option value="Pindah">Pindah</option>
                    <option value="Lulus">Lulus</option>
                    <option value="Keluar">Keluar</option>
                  </select>
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className={labelCls}>Alamat Lengkap</label>
                  <textarea rows={2} className={inputCls} disabled={effectiveReadOnly} value={stu.address || ''} onChange={(e) => setStu({ ...stu, address: e.target.value })} />
                </div>
              </div>
            </div>
          )}

          {tab === 'orangtua' && (
            !canReadPII ? (
              <p className="py-10 text-center text-sm text-slate-500">Data orang tua dilindungi. Hanya Administrator, Operator, dan Kepala Sekolah yang dapat mengaksesnya.</p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-navy-900 border-b border-slate-200 pb-1.5">Data Ayah Kandung</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2"><label className={labelCls}>Nama Ayah</label><input className={inputCls} disabled={effectiveReadOnly} value={fam.fatherName || ''} onChange={(e) => setFam({ ...fam, fatherName: e.target.value })} /></div>
                    <div><label className={labelCls}>NIK Ayah</label><input className={inputCls} disabled={effectiveReadOnly} value={fam.fatherNik || ''} onChange={(e) => setFam({ ...fam, fatherNik: e.target.value })} /></div>
                    <div><label className={labelCls}>Status</label><select className={inputCls} disabled={effectiveReadOnly} value={fam.fatherStatus || 'Hidup'} onChange={(e) => setFam({ ...fam, fatherStatus: e.target.value })}><option value="Hidup">Masih Hidup</option><option value="Meninggal">Meninggal Dunia</option></select></div>
                    <div><label className={labelCls}>Tempat Lahir</label><input className={inputCls} disabled={effectiveReadOnly} value={fam.fatherBirthPlace || ''} onChange={(e) => setFam({ ...fam, fatherBirthPlace: e.target.value })} /></div>
                    <div><label className={labelCls}>Tanggal Lahir</label><input type="date" className={inputCls} disabled={effectiveReadOnly} value={fam.fatherBirthDate || ''} onChange={(e) => setFam({ ...fam, fatherBirthDate: e.target.value })} /></div>
                    <div><label className={labelCls}>Pendidikan</label><select className={inputCls} disabled={effectiveReadOnly} value={fam.fatherEducation || ''} onChange={(e) => setFam({ ...fam, fatherEducation: e.target.value })}><option value="">Pilih...</option>{EDUCATION_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}</select></div>
                    <div><label className={labelCls}>Pekerjaan</label><input className={inputCls} disabled={effectiveReadOnly} value={fam.fatherOccupation || ''} onChange={(e) => setFam({ ...fam, fatherOccupation: e.target.value })} /></div>
                    <div><label className={labelCls}>Penghasilan</label><select className={inputCls} disabled={effectiveReadOnly} value={fam.fatherIncome || ''} onChange={(e) => setFam({ ...fam, fatherIncome: e.target.value })}><option value="">Pilih...</option>{INCOME_BRACKETS.map((i) => <option key={i} value={i}>{i}</option>)}</select></div>
                    <div><label className={labelCls}>Telepon</label><input className={inputCls} disabled={effectiveReadOnly} value={fam.fatherPhone || ''} onChange={(e) => setFam({ ...fam, fatherPhone: e.target.value })} /></div>
                    <div className="sm:col-span-2"><label className={labelCls}>Alamat Ayah</label><input className={inputCls} disabled={effectiveReadOnly} value={fam.fatherAddress || ''} onChange={(e) => setFam({ ...fam, fatherAddress: e.target.value })} /></div>
                  </div>
                </div>

                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-navy-900 border-b border-slate-200 pb-1.5">Data Ibu Kandung</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="sm:col-span-2"><label className={labelCls}>Nama Ibu</label><input className={inputCls} disabled={effectiveReadOnly} value={fam.motherName || ''} onChange={(e) => setFam({ ...fam, motherName: e.target.value })} /></div>
                    <div><label className={labelCls}>NIK Ibu</label><input className={inputCls} disabled={effectiveReadOnly} value={fam.motherNik || ''} onChange={(e) => setFam({ ...fam, motherNik: e.target.value })} /></div>
                    <div><label className={labelCls}>Status</label><select className={inputCls} disabled={effectiveReadOnly} value={fam.motherStatus || 'Hidup'} onChange={(e) => setFam({ ...fam, motherStatus: e.target.value })}><option value="Hidup">Masih Hidup</option><option value="Meninggal">Meninggal Dunia</option></select></div>
                    <div><label className={labelCls}>Tempat Lahir</label><input className={inputCls} disabled={effectiveReadOnly} value={fam.motherBirthPlace || ''} onChange={(e) => setFam({ ...fam, motherBirthPlace: e.target.value })} /></div>
                    <div><label className={labelCls}>Tanggal Lahir</label><input type="date" className={inputCls} disabled={effectiveReadOnly} value={fam.motherBirthDate || ''} onChange={(e) => setFam({ ...fam, motherBirthDate: e.target.value })} /></div>
                    <div><label className={labelCls}>Pendidikan</label><select className={inputCls} disabled={effectiveReadOnly} value={fam.motherEducation || ''} onChange={(e) => setFam({ ...fam, motherEducation: e.target.value })}><option value="">Pilih...</option>{EDUCATION_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}</select></div>
                    <div><label className={labelCls}>Pekerjaan</label><input className={inputCls} disabled={effectiveReadOnly} value={fam.motherOccupation || ''} onChange={(e) => setFam({ ...fam, motherOccupation: e.target.value })} /></div>
                    <div><label className={labelCls}>Penghasilan</label><select className={inputCls} disabled={effectiveReadOnly} value={fam.motherIncome || ''} onChange={(e) => setFam({ ...fam, motherIncome: e.target.value })}><option value="">Pilih...</option>{INCOME_BRACKETS.map((i) => <option key={i} value={i}>{i}</option>)}</select></div>
                    <div><label className={labelCls}>Telepon</label><input className={inputCls} disabled={effectiveReadOnly} value={fam.motherPhone || ''} onChange={(e) => setFam({ ...fam, motherPhone: e.target.value })} /></div>
                    <div className="sm:col-span-2"><label className={labelCls}>Alamat Ibu</label><input className={inputCls} disabled={effectiveReadOnly} value={fam.motherAddress || ''} onChange={(e) => setFam({ ...fam, motherAddress: e.target.value })} /></div>
                  </div>
                </div>
              </div>
            )
          )}

          {tab === 'wali' && (
            !canReadPII ? (
              <p className="py-10 text-center text-sm text-slate-500">Data wali dilindungi.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="sm:col-span-2"><label className={labelCls}>Nama Wali</label><input className={inputCls} disabled={effectiveReadOnly} value={fam.guardianName || ''} onChange={(e) => setFam({ ...fam, guardianName: e.target.value })} /></div>
                <div><label className={labelCls}>Hubungan Keluarga</label><input className={inputCls} disabled={effectiveReadOnly} placeholder="Paman / Bibi / Kakak" value={fam.guardianRelation || ''} onChange={(e) => setFam({ ...fam, guardianRelation: e.target.value })} /></div>
                <div><label className={labelCls}>Pendidikan</label><select className={inputCls} disabled={effectiveReadOnly} value={fam.guardianEducation || ''} onChange={(e) => setFam({ ...fam, guardianEducation: e.target.value })}><option value="">Pilih...</option>{EDUCATION_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}</select></div>
                <div><label className={labelCls}>Pekerjaan</label><input className={inputCls} disabled={effectiveReadOnly} value={fam.guardianOccupation || ''} onChange={(e) => setFam({ ...fam, guardianOccupation: e.target.value })} /></div>
                <div><label className={labelCls}>Telepon</label><input className={inputCls} disabled={effectiveReadOnly} value={fam.guardianPhone || ''} onChange={(e) => setFam({ ...fam, guardianPhone: e.target.value })} /></div>
                <div className="sm:col-span-2 lg:col-span-3"><label className={labelCls}>Alamat Wali</label><textarea rows={2} className={inputCls} disabled={effectiveReadOnly} value={fam.guardianAddress || ''} onChange={(e) => setFam({ ...fam, guardianAddress: e.target.value })} /></div>
              </div>
            )
          )}

          {tab === 'pendidikan' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="sm:col-span-2"><label className={labelCls}>Sekolah Asal</label><input className={inputCls} disabled={effectiveReadOnly} value={edu.originSchool || ''} onChange={(e) => setEdu({ ...edu, originSchool: e.target.value })} /></div>
              <div><label className={labelCls}>NPSN Sekolah Asal</label><input className={inputCls} disabled={effectiveReadOnly} value={edu.originNpsn || ''} onChange={(e) => setEdu({ ...edu, originNpsn: e.target.value })} /></div>
              <div><label className={labelCls}>Nomor Ijazah</label><input className={inputCls} disabled={effectiveReadOnly} value={edu.diplomaNumber || ''} onChange={(e) => setEdu({ ...edu, diplomaNumber: e.target.value })} /></div>
              <div><label className={labelCls}>Tanggal Ijazah</label><input type="date" className={inputCls} disabled={effectiveReadOnly} value={edu.diplomaDate || ''} onChange={(e) => setEdu({ ...edu, diplomaDate: e.target.value })} /></div>
              <div><label className={labelCls}>Tanggal Diterima</label><input type="date" className={inputCls} disabled={effectiveReadOnly} value={edu.acceptedDate || ''} onChange={(e) => setEdu({ ...edu, acceptedDate: e.target.value })} /></div>
              <div><label className={labelCls}>Nomor Pendaftaran</label><input className={inputCls} disabled={effectiveReadOnly} value={edu.registrationNumber || ''} onChange={(e) => setEdu({ ...edu, registrationNumber: e.target.value })} /></div>
              <div><label className={labelCls}>Jalur Penerimaan</label><select className={inputCls} disabled={effectiveReadOnly} value={edu.admissionPath || ''} onChange={(e) => setEdu({ ...edu, admissionPath: e.target.value })}><option value="">Pilih...</option>{ADMISSION_PATHS.map((p) => <option key={p} value={p}>{p}</option>)}</select></div>
              <div><label className={labelCls}>Jenis Masuk</label><select className={inputCls} disabled={effectiveReadOnly} value={stu.enrollmentType || 'baru'} onChange={(e) => setStu({ ...stu, enrollmentType: e.target.value as 'baru' | 'pindahan' })}><option value="baru">Siswa Baru</option><option value="pindahan">Pindahan</option></select></div>
              <div><label className={labelCls}>Tahun Masuk</label><input className={inputCls} disabled={effectiveReadOnly} value={stu.entryYear || edu.entryYear || ''} onChange={(e) => { setStu({ ...stu, entryYear: e.target.value }); setEdu({ ...edu, entryYear: e.target.value }); }} placeholder={new Date().getFullYear().toString()} /></div>
              <div>
                <label className={labelCls}>Tahun Pelajaran Aktif</label>
                <select className={inputCls} disabled={effectiveReadOnly} value={stu.currentAcademicYearId || ''} onChange={(e) => setStu({ ...stu, currentAcademicYearId: e.target.value })}>
                  <option value="">{academicYears.length === 0 ? 'Belum ada tahun pelajaran' : 'Pilih tahun pelajaran...'}</option>
                  {academicYears.map((y) => <option key={y.id} value={y.id}>{y.name} ({y.semester})</option>)}
                </select>
                {academicYears.length === 0 && (
                  <p className="mt-1 text-xs text-slate-500">Belum ada tahun pelajaran — buat di menu Tahun Pelajaran.</p>
                )}
              </div>
              <div><label className={labelCls}>Kelas Saat Ini / Awal</label><select className={inputCls} disabled={effectiveReadOnly} value={stu.currentClassId || ''} onChange={(e) => { const c = classes.find((x) => x.id === e.target.value); setStu({ ...stu, currentClassId: e.target.value, initialClassName: stu.initialClassName || c?.name }); setEdu({ ...edu, initialClass: edu.initialClass || c?.name }); }}><option value="">Belum ditempatkan</option>{classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
            </div>
          )}

          {tab === 'kesehatan' && (
            !canReadPII ? (
              <p className="py-10 text-center text-sm text-slate-500">Data kesehatan dilindungi.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div><label className={labelCls}>Golongan Darah</label><select className={inputCls} disabled={effectiveReadOnly} value={hlt.bloodType || ''} onChange={(e) => setHlt({ ...hlt, bloodType: e.target.value })}><option value="">Pilih...</option>{BLOOD_TYPES.map((b) => <option key={b} value={b}>{b}</option>)}</select></div>
                <div><label className={labelCls}>Tinggi Badan (cm)</label><input type="number" className={inputCls} disabled={effectiveReadOnly} value={hlt.heightCm ?? ''} onChange={(e) => setHlt({ ...hlt, heightCm: e.target.value ? Number(e.target.value) : undefined })} /></div>
                <div><label className={labelCls}>Berat Badan (kg)</label><input type="number" className={inputCls} disabled={effectiveReadOnly} value={hlt.weightKg ?? ''} onChange={(e) => setHlt({ ...hlt, weightKg: e.target.value ? Number(e.target.value) : undefined })} /></div>
                <div className="sm:col-span-3"><label className={labelCls}>Riwayat Penyakit</label><input className={inputCls} disabled={effectiveReadOnly} value={hlt.illnessHistory || ''} onChange={(e) => setHlt({ ...hlt, illnessHistory: e.target.value })} /></div>
                <div className="sm:col-span-3"><label className={labelCls}>Kelainan Jasmani</label><input className={inputCls} disabled={effectiveReadOnly} value={hlt.physicalDisability || ''} onChange={(e) => setHlt({ ...hlt, physicalDisability: e.target.value })} /></div>
                <div className="sm:col-span-3"><label className={labelCls}>Kebutuhan Khusus</label><input className={inputCls} disabled={effectiveReadOnly} value={hlt.specialNeeds || ''} onChange={(e) => setHlt({ ...hlt, specialNeeds: e.target.value })} /></div>
                <div className="sm:col-span-3"><label className={labelCls}>Catatan Kesehatan</label><textarea rows={2} className={inputCls} disabled={effectiveReadOnly} value={hlt.notes || ''} onChange={(e) => setHlt({ ...hlt, notes: e.target.value })} /></div>
              </div>
            )
          )}

          {tab === 'prestasi' && (
            !student ? (
              <p className="py-10 text-center text-sm text-slate-500">Simpan data siswa terlebih dahulu untuk menambahkan catatan prestasi.</p>
            ) : (
              <div className="space-y-4">
                {!effectiveReadOnly && (
                  <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <input className={`${inputCls} sm:col-span-2`} placeholder="Nama kegiatan / lomba" value={newAch.activity} onChange={(e) => setNewAch({ ...newAch, activity: e.target.value })} />
                    <input className={inputCls} placeholder="Jenis (Akademik/Olahraga)" value={newAch.category} onChange={(e) => setNewAch({ ...newAch, category: e.target.value })} />
                    <input className={inputCls} placeholder="Tingkat" value={newAch.level} onChange={(e) => setNewAch({ ...newAch, level: e.target.value })} />
                    <input className={inputCls} placeholder="Peringkat" value={newAch.rank} onChange={(e) => setNewAch({ ...newAch, rank: e.target.value })} />
                    <button type="button" onClick={handleAddAchievement} className={primaryBtnCls}><Plus className="h-4 w-4" />Tambah</button>
                  </div>
                )}
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 text-xs text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="px-3 py-2 text-left font-semibold">Kegiatan</th>
                        <th className="px-3 py-2 text-left font-semibold">Jenis</th>
                        <th className="px-3 py-2 text-left font-semibold">Tingkat</th>
                        <th className="px-3 py-2 text-left font-semibold">Peringkat</th>
                        <th className="px-3 py-2 text-left font-semibold">Tahun</th>
                        {!effectiveReadOnly && <th className="px-3 py-2 text-right font-semibold">Aksi</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {achievements.length === 0 ? (
                        <tr><td colSpan={6} className="px-3 py-8 text-center text-slate-500">Belum ada catatan prestasi.</td></tr>
                      ) : achievements.map((a) => (
                        <tr key={a.id}>
                          <td className="px-3 py-2 font-medium text-slate-900">{a.activity}</td>
                          <td className="px-3 py-2 text-slate-600">{a.category || '—'}</td>
                          <td className="px-3 py-2 text-slate-600">{a.level || '—'}</td>
                          <td className="px-3 py-2 text-slate-600">{a.rank || '—'}</td>
                          <td className="px-3 py-2 tabular-nums text-slate-600">{a.year || '—'}</td>
                          {!effectiveReadOnly && (
                            <td className="px-3 py-2 text-right">
                              <button type="button" onClick={() => handleDeleteAchievement(a.id)} className="text-red-600 hover:text-red-800 cursor-pointer"><Trash2 className="h-4 w-4 inline" /></button>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )
          )}

          {tab === 'catatan' && (
            !student ? (
              <p className="py-10 text-center text-sm text-slate-500">Simpan data siswa terlebih dahulu untuk menambah catatan khusus atau dokumen pendukung.</p>
            ) : !canReadPII ? (
              <p className="py-10 text-center text-sm text-slate-500">Catatan khusus dan dokumen pendukung hanya dapat diakses oleh Administrator, Operator, dan Kepala Sekolah.</p>
            ) : (
              <div className="space-y-6">
                <div>
                  <h3 className="text-sm font-semibold text-navy-900 mb-2">Catatan Khusus</h3>
                  {!effectiveReadOnly && (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 mb-3">
                      <input className={`${inputCls} sm:col-span-4`} placeholder="Judul catatan" value={newNote.title} onChange={(e) => setNewNote({ ...newNote, title: e.target.value })} />
                      <input className={`${inputCls} sm:col-span-6`} placeholder="Isi catatan khusus" value={newNote.content} onChange={(e) => setNewNote({ ...newNote, content: e.target.value })} />
                      <button type="button" onClick={handleAddNote} className={`${primaryBtnCls} sm:col-span-2`}><Plus className="h-4 w-4" />Simpan</button>
                    </div>
                  )}
                  <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                    {notes.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-500">Belum ada catatan khusus.</p>
                    ) : notes.map((n) => (
                      <div key={n.id} className="flex items-start justify-between gap-4 px-4 py-3 text-sm">
                        <div>
                          <p className="font-semibold text-slate-900">{n.title}</p>
                          <p className="mt-0.5 text-slate-600">{n.content}</p>
                        </div>
                        {!effectiveReadOnly && (
                          <button type="button" onClick={() => handleDeleteNote(n.id)} className="text-red-600 hover:text-red-800 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-navy-900 mb-2">Dokumen Pendukung</h3>
                  <p className="text-xs text-slate-500 mb-3">
                    Berkas fisik disimpan secara lokal di IndexedDB browser agar kuota gratis Firebase tetap aman; metadata dokumen disinkronkan di Firestore.
                  </p>
                  {!effectiveReadOnly && (
                    <div className="flex flex-wrap items-center gap-2.5 mb-3">
                      <select className={`${inputCls} w-auto`} value={docType} onChange={(e) => setDocType(e.target.value)}>
                        <option>Akta Kelahiran</option>
                        <option>Kartu Keluarga</option>
                        <option>Ijazah / SKL</option>
                        <option>Surat Mutasi</option>
                        <option>KIP / PKH</option>
                        <option>Lainnya</option>
                      </select>
                      <label className={`${secondaryBtnCls} cursor-pointer`}>
                        <Upload className="h-4 w-4" />
                        Pilih & Unggah Berkas
                        <input type="file" onChange={handleUploadDocument} className="hidden" />
                      </label>
                    </div>
                  )}
                  <div className="divide-y divide-slate-200 rounded-lg border border-slate-200">
                    {documents.length === 0 ? (
                      <p className="py-6 text-center text-xs text-slate-500">Belum ada dokumen pendukung.</p>
                    ) : documents.map((d) => (
                      <div key={d.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <FileText className="h-4 w-4 text-navy-700 shrink-0" />
                          <div className="min-w-0">
                            <p className="font-medium text-slate-900 truncate">{d.fileName}</p>
                            <p className="text-xs text-slate-500">{d.docType || 'Dokumen'} · {formatBytes(d.sizeBytes)}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button type="button" onClick={() => handleDownloadDoc(d)} className="text-navy-700 hover:text-navy-900 cursor-pointer" title="Unduh"><Download className="h-4 w-4" /></button>
                          {!effectiveReadOnly && (
                            <button type="button" onClick={() => handleDeleteDoc(d)} className="text-red-600 hover:text-red-800 cursor-pointer" title="Hapus"><Trash2 className="h-4 w-4" /></button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <div className="flex items-center gap-2">
              {student && onPrintStudent && (
                <button type="button" onClick={() => { onClose(); onPrintStudent(student.id); }} className={secondaryBtnCls}>
                  <Printer className="h-4 w-4" />
                  Cetak Buku Induk
                </button>
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <button type="button" onClick={onClose} className={secondaryBtnCls}>
                {effectiveReadOnly ? 'Tutup' : 'Batal'}
              </button>
              {!effectiveReadOnly && (
                <button type="submit" disabled={saving} className={primaryBtnCls}>
                  {saving ? 'Menyimpan...' : student ? 'Simpan Perubahan' : 'Simpan Siswa'}
                </button>
              )}
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
