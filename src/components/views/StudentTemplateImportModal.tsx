import React, { useMemo, useRef, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Play,
  Upload,
} from 'lucide-react';
import { useAppData } from '../../contexts/AppDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { saveStudentFull } from '../../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../../lib/firebase';
import { csvCell } from '../../lib/validation';
import {
  inputCls,
  labelCls,
  Modal,
  primaryBtnCls,
  secondaryBtnCls,
} from '../ui/Common';

interface TemplateColumnDef {
  key: keyof ParsedStudentRowData;
  header: string;
  aliases: string[];
  required?: boolean;
}

interface ParsedStudentRowData {
  nis: string;
  nisn: string;
  nik: string;
  fullName: string;
  nickname: string;
  gender: 'L' | 'P';
  birthPlace: string;
  birthDate: string;
  religion: string;
  address: string;
  phone: string;
  email: string;
  enrollmentType: 'baru' | 'pindahan';
  entryYear: string;
  admissionPath: string;
  acceptedDate: string;
  className: string;
  originSchool: string;
  originNpsn: string;
  fatherName: string;
  fatherOccupation: string;
  fatherPhone: string;
  motherName: string;
  motherOccupation: string;
  motherPhone: string;
  guardianName: string;
  guardianRelation: string;
  guardianPhone: string;
  bloodType: string;
  heightCm: string;
  weightKg: string;
}

interface PreviewRow {
  index: number;
  rowNum: number;
  data: ParsedStudentRowData;
  matchedClassId: string;
  matchedClassName: string;
  status: 'valid' | 'duplicate' | 'invalid';
  reason: string;
  selected: boolean;
}

const TEMPLATE_COLUMNS: TemplateColumnDef[] = [
  { key: 'nis', header: 'NIS', aliases: ['nis', 'nipd', 'nomorinduk'], required: true },
  { key: 'nisn', header: 'NISN', aliases: ['nisn'] },
  { key: 'nik', header: 'NIK', aliases: ['nik', 'noktp'] },
  { key: 'fullName', header: 'Nama Lengkap', aliases: ['namalengkap', 'nama', 'namasiswa', 'namapesertadidik'], required: true },
  { key: 'nickname', header: 'Nama Panggilan', aliases: ['namapanggilan', 'panggilan'] },
  { key: 'gender', header: 'Jenis Kelamin', aliases: ['jeniskelamin', 'jk', 'kelamin', 'gender'] },
  { key: 'birthPlace', header: 'Tempat Lahir', aliases: ['tempatlahir', 'tmplahir'] },
  { key: 'birthDate', header: 'Tanggal Lahir', aliases: ['tanggallahir', 'tgllahir', 'birthdate'] },
  { key: 'religion', header: 'Agama', aliases: ['agama', 'religion'] },
  { key: 'address', header: 'Alamat', aliases: ['alamat', 'alamatlengkap'] },
  { key: 'phone', header: 'Telepon', aliases: ['telepon', 'telp', 'hp', 'nohp', 'nowa'] },
  { key: 'email', header: 'Email', aliases: ['email', 'surel'] },
  { key: 'enrollmentType', header: 'Jenis Masuk', aliases: ['jenismasuk', 'statusmasuk', 'tipependaftaran'] },
  { key: 'entryYear', header: 'Tahun Masuk', aliases: ['tahunmasuk', 'angkatan', 'entryyear'] },
  { key: 'admissionPath', header: 'Jalur Penerimaan', aliases: ['jalurpenerimaan', 'jalur', 'jalurppdb'] },
  { key: 'acceptedDate', header: 'Tanggal Diterima', aliases: ['tanggalditerima', 'tglditerima', 'tglmasuk'] },
  { key: 'className', header: 'Kelas', aliases: ['kelas', 'rombel', 'rombelsaatini', 'namakelas'] },
  { key: 'originSchool', header: 'Sekolah Asal', aliases: ['sekolahasal', 'asalsekolah', 'smpasal', 'sdasal'] },
  { key: 'originNpsn', header: 'NPSN Sekolah Asal', aliases: ['npsnsekolahasal', 'npsnasal'] },
  { key: 'fatherName', header: 'Nama Ayah', aliases: ['namaayah', 'ayah'] },
  { key: 'fatherOccupation', header: 'Pekerjaan Ayah', aliases: ['pekerjaanayah'] },
  { key: 'fatherPhone', header: 'Telepon Ayah', aliases: ['teleponayah', 'hpayah', 'noayah'] },
  { key: 'motherName', header: 'Nama Ibu', aliases: ['namaibu', 'ibu'] },
  { key: 'motherOccupation', header: 'Pekerjaan Ibu', aliases: ['pekerjaanibu'] },
  { key: 'motherPhone', header: 'Telepon Ibu', aliases: ['teleponibu', 'hpibu', 'noibu'] },
  { key: 'guardianName', header: 'Nama Wali', aliases: ['namawali', 'wali'] },
  { key: 'guardianRelation', header: 'Hubungan Wali', aliases: ['hubunganwali'] },
  { key: 'guardianPhone', header: 'Telepon Wali', aliases: ['teleponwali', 'hpwali'] },
  { key: 'bloodType', header: 'Golongan Darah', aliases: ['golongandarah', 'goldarah', 'goldar'] },
  { key: 'heightCm', header: 'Tinggi (cm)', aliases: ['tinggicm', 'tinggi', 'tinggibadan'] },
  { key: 'weightKg', header: 'Berat (kg)', aliases: ['beratkg', 'berat', 'beratbadan'] },
];

function normKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizeDateCell(raw: unknown): string {
  if (raw === null || raw === undefined || raw === '') return '';
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 1000 && raw < 100000) {
    // Excel serial date
    const parsed = XLSX.SSF.parse_date_code(raw);
    if (parsed && parsed.y && parsed.m && parsed.d) {
      const mm = String(parsed.m).padStart(2, '0');
      const dd = String(parsed.d).padStart(2, '0');
      return `${parsed.y}-${mm}-${dd}`;
    }
  }
  const str = String(raw).trim();
  if (!str) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(str);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  return str;
}

function normalizeGender(raw: string): 'L' | 'P' {
  const v = raw.trim().toLowerCase();
  if (v === 'p' || v.startsWith('perempuan') || v.startsWith('wanita') || v === 'f') {
    return 'P';
  }
  return 'L';
}

function normalizeEnrollmentType(raw: string, fallback: 'baru' | 'pindahan'): 'baru' | 'pindahan' {
  const v = raw.trim().toLowerCase();
  if (v.includes('pindah') || v.includes('mutasi')) return 'pindahan';
  if (v.includes('baru') || v.includes('ppdb') || v.includes('reguler')) return 'baru';
  return fallback;
}

export function StudentTemplateImportModal({
  open,
  onClose,
  defaultMode = 'baru',
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  defaultMode?: 'baru' | 'pindahan';
  onImported: () => void | Promise<void>;
}) {
  const { students, classes, academicYears, actor, notify } = useAppData();
  const { canWrite } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeYearId = useMemo(
    () => academicYears.find((y) => y.isActive)?.id || academicYears[0]?.id || '',
    [academicYears]
  );

  const [defaultYearId, setDefaultYearId] = useState(activeYearId);
  const [defaultClassId, setDefaultClassId] = useState('');
  const [defaultEnrollment, setDefaultEnrollment] = useState<'baru' | 'pindahan'>(defaultMode);
  const [defaultEntryYear, setDefaultEntryYear] = useState(new Date().getFullYear().toString());
  const [fileName, setFileName] = useState('');
  const [rawRows, setRawRows] = useState<Array<{ rowNum: number; data: ParsedStudentRowData }>>([]);
  const [deselected, setDeselected] = useState<Set<number>>(new Set());
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [report, setReport] = useState<{
    success: number;
    skipped: number;
    failed: number;
    errors: string[];
  } | null>(null);

  const effectiveYearId = defaultYearId || activeYearId;

  const sampleRows = useMemo(() => {
    const sampleClass = classes[0]?.name || 'X RPL 1';
    const yearStr = new Date().getFullYear().toString();
    const todayStr = new Date().toISOString().slice(0, 10);
    return [
      [
        `${yearStr}101`,
        `0101${yearStr}01`,
        `3273010101100001`,
        'Contoh Siswa Pertama',
        'Budi',
        'L',
        'Bandung',
        '2010-05-12',
        'Islam',
        'Jl. Pendidikan No. 10, Bandung',
        '081234567890',
        '',
        'baru',
        yearStr,
        'Zonasi',
        todayStr,
        sampleClass,
        'SMPN 1 Nusantara',
        '20200001',
        'Ahmad Hidayat',
        'Karyawan Swasta',
        '081200000001',
        'Siti Aminah',
        'Ibu Rumah Tangga',
        '081200000002',
        '',
        '',
        '',
        'O',
        '165',
        '52',
      ],
      [
        `${yearStr}102`,
        `0101${yearStr}02`,
        `3273010202100002`,
        'Contoh Siswa Kedua',
        'Rina',
        'P',
        'Surabaya',
        '2010-08-24',
        'Islam',
        'Jl. Merdeka No. 25, Bandung',
        '081298765432',
        '',
        'baru',
        yearStr,
        'Prestasi',
        todayStr,
        sampleClass,
        'MTsN 2 Nusantara',
        '20200002',
        'Darmawan',
        'Wiraswasta',
        '081200000003',
        'Lestari',
        'Guru',
        '081200000004',
        '',
        '',
        '',
        'A',
        '158',
        '47',
      ],
    ];
  }, [classes]);

  const handleDownloadXlsx = () => {
    const wb = XLSX.utils.book_new();
    const headers = TEMPLATE_COLUMNS.map((c) => c.header);
    const ws = XLSX.utils.aoa_to_sheet([headers, ...sampleRows]);
    ws['!cols'] = headers.map((h) => ({ wch: Math.max(14, h.length + 4) }));
    XLSX.utils.book_append_sheet(wb, ws, 'Template Siswa');

    const guide = [
      ['Panduan Pengisian Template Siswa Baru (BISD)'],
      [''],
      ['1. Kolom wajib diisi: NIS dan Nama Lengkap.'],
      ['2. Hapus atau timpa 2 baris contoh sebelum mengimpor data siswa asli.'],
      ['3. Format tanggal: YYYY-MM-DD (contoh: 2010-05-12) atau DD/MM/YYYY.'],
      ['4. Jenis Kelamin: isi L (Laki-laki) atau P (Perempuan).'],
      ['5. Jenis Masuk: isi baru atau pindahan (jika kosong, mengikuti pilihan default di aplikasi).'],
      ['6. Kolom Kelas: tulis nama kelas yang sama dengan menu Kelas/Rombel agar siswa langsung ditempatkan otomatis.'],
      ['7. NIS dan NISN yang sudah terdaftar di database akan otomatis dilewati untuk mencegah duplikasi.'],
    ];
    const wsGuide = XLSX.utils.aoa_to_sheet(guide);
    wsGuide['!cols'] = [{ wch: 90 }];
    XLSX.utils.book_append_sheet(wb, wsGuide, 'Petunjuk');

    XLSX.writeFile(wb, `Template-Siswa-Baru-BISD-${new Date().toISOString().slice(0, 10)}.xlsx`);
    notify('success', 'Template Excel (.xlsx) berhasil diunduh.');
  };

  const handleDownloadCsv = () => {
    const headers = TEMPLATE_COLUMNS.map((c) => csvCell(c.header)).join(',');
    const body = sampleRows.map((row) => row.map((cell) => csvCell(cell)).join(',')).join('\n');
    const bom = '\uFEFF';
    const blob = new Blob([`${bom}${headers}\n${body}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Template-Siswa-Baru-BISD-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('success', 'Template CSV berhasil diunduh.');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReport(null);
    setDeselected(new Set());
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheetName =
        wb.SheetNames.find((n) => n.toLowerCase().includes('template')) ||
        wb.SheetNames.find((n) => n.toLowerCase().includes('siswa')) ||
        wb.SheetNames[0];
      const ws = wb.Sheets[sheetName];
      const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
      if (aoa.length < 2) {
        notify('error', 'File template kosong atau tidak memiliki baris data.');
        return;
      }

      const headerRow = aoa[0].map((h) => normKey(String(h || '')));
      const colIndexMap = new Map<keyof ParsedStudentRowData, number>();
      for (const def of TEMPLATE_COLUMNS) {
        const idx = headerRow.findIndex(
          (h) => h && (h === normKey(def.header) || def.aliases.includes(h))
        );
        if (idx >= 0) colIndexMap.set(def.key, idx);
      }

      if (!colIndexMap.has('nis') && !colIndexMap.has('fullName')) {
        notify('error', 'Kolom NIS dan Nama Lengkap tidak ditemukan. Gunakan template BISD yang disediakan.');
        return;
      }

      const getCell = (row: unknown[], key: keyof ParsedStudentRowData): string => {
        const idx = colIndexMap.get(key);
        if (idx === undefined) return '';
        const val = row[idx];
        if (val === null || val === undefined) return '';
        return String(val).trim();
      };

      const parsed: Array<{ rowNum: number; data: ParsedStudentRowData }> = [];
      for (let i = 1; i < aoa.length; i++) {
        const row = aoa[i];
        const hasAnyContent = row.some((c) => String(c ?? '').trim() !== '');
        if (!hasAnyContent) continue;

        const birthIdx = colIndexMap.get('birthDate');
        const acceptedIdx = colIndexMap.get('acceptedDate');

        parsed.push({
          rowNum: i + 1,
          data: {
            nis: getCell(row, 'nis'),
            nisn: getCell(row, 'nisn'),
            nik: getCell(row, 'nik'),
            fullName: getCell(row, 'fullName'),
            nickname: getCell(row, 'nickname'),
            gender: normalizeGender(getCell(row, 'gender')),
            birthPlace: getCell(row, 'birthPlace'),
            birthDate: birthIdx !== undefined ? normalizeDateCell(row[birthIdx]) : '',
            religion: getCell(row, 'religion'),
            address: getCell(row, 'address'),
            phone: getCell(row, 'phone'),
            email: getCell(row, 'email'),
            enrollmentType: normalizeEnrollmentType(getCell(row, 'enrollmentType'), defaultEnrollment),
            entryYear: getCell(row, 'entryYear'),
            admissionPath: getCell(row, 'admissionPath'),
            acceptedDate: acceptedIdx !== undefined ? normalizeDateCell(row[acceptedIdx]) : '',
            className: getCell(row, 'className'),
            originSchool: getCell(row, 'originSchool'),
            originNpsn: getCell(row, 'originNpsn'),
            fatherName: getCell(row, 'fatherName'),
            fatherOccupation: getCell(row, 'fatherOccupation'),
            fatherPhone: getCell(row, 'fatherPhone'),
            motherName: getCell(row, 'motherName'),
            motherOccupation: getCell(row, 'motherOccupation'),
            motherPhone: getCell(row, 'motherPhone'),
            guardianName: getCell(row, 'guardianName'),
            guardianRelation: getCell(row, 'guardianRelation'),
            guardianPhone: getCell(row, 'guardianPhone'),
            bloodType: getCell(row, 'bloodType'),
            heightCm: getCell(row, 'heightCm'),
            weightKg: getCell(row, 'weightKg'),
          },
        });
      }

      if (parsed.length === 0) {
        notify('error', 'Tidak ditemukan baris data siswa pada file tersebut.');
        return;
      }

      setFileName(file.name);
      setRawRows(parsed);
      notify('success', `${parsed.length} baris siswa berhasil dibaca dari ${file.name}.`);
    } catch (err) {
      notify('error', `Gagal membaca file: ${formatFriendlyFirebaseError(err)}`);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const previewRows = useMemo<PreviewRow[]>(() => {
    const existingNis = new Set(students.map((s) => s.nis.trim().toLowerCase()));
    const existingNisn = new Set(
      students.map((s) => (s.nisn || '').trim().toLowerCase()).filter(Boolean)
    );
    const seenNis = new Set<string>();
    const seenNisn = new Set<string>();

    const classByName = new Map(
      classes.map((c) => [c.name.trim().toLowerCase(), c])
    );
    const fallbackClass = classes.find((c) => c.id === defaultClassId);

    return rawRows.map((entry, idx) => {
      const d = entry.data;
      const nisKey = d.nis.trim().toLowerCase();
      const nisnKey = d.nisn.trim().toLowerCase();
      const matchedCls = d.className
        ? classByName.get(d.className.trim().toLowerCase())
        : fallbackClass;

      let status: PreviewRow['status'] = 'valid';
      let reason = 'Siap diimpor';

      if (!d.nis) {
        status = 'invalid';
        reason = 'NIS kosong';
      } else if (d.fullName.trim().length < 2) {
        status = 'invalid';
        reason = 'Nama lengkap wajib diisi';
      } else if (existingNis.has(nisKey)) {
        status = 'duplicate';
        reason = 'NIS sudah terdaftar';
      } else if (seenNis.has(nisKey)) {
        status = 'duplicate';
        reason = 'NIS ganda di file';
      } else if (nisnKey && existingNisn.has(nisnKey)) {
        status = 'duplicate';
        reason = 'NISN sudah terdaftar';
      } else if (nisnKey && seenNisn.has(nisnKey)) {
        status = 'duplicate';
        reason = 'NISN ganda di file';
      }

      if (nisKey) seenNis.add(nisKey);
      if (nisnKey) seenNisn.add(nisnKey);

      return {
        index: idx,
        rowNum: entry.rowNum,
        data: d,
        matchedClassId: matchedCls?.id || '',
        matchedClassName: matchedCls?.name || d.className || '',
        status,
        reason,
        selected: status === 'valid' && !deselected.has(idx),
      };
    });
  }, [rawRows, students, classes, defaultClassId, deselected]);

  const counts = useMemo(() => {
    const valid = previewRows.filter((r) => r.status === 'valid').length;
    const duplicate = previewRows.filter((r) => r.status === 'duplicate').length;
    const invalid = previewRows.filter((r) => r.status === 'invalid').length;
    const selected = previewRows.filter((r) => r.selected).length;
    return { total: previewRows.length, valid, duplicate, invalid, selected };
  }, [previewRows]);

  const toggleRow = (index: number) => {
    setDeselected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const handleImport = async () => {
    if (!actor || !canWrite) return;
    const targets = previewRows.filter((r) => r.selected);
    if (targets.length === 0) {
      notify('error', 'Tidak ada baris valid yang dipilih untuk diimpor.');
      return;
    }

    const selectedYear = academicYears.find((y) => y.id === effectiveYearId);
    setImporting(true);
    setProgress({ done: 0, total: targets.length });
    let success = 0;
    let failed = 0;
    const errors: string[] = [];

    for (let i = 0; i < targets.length; i++) {
      const row = targets[i];
      const d = row.data;
      const entryYear = d.entryYear || defaultEntryYear || new Date().getFullYear().toString();
      try {
        await saveStudentFull(
          {
            student: {
              nis: d.nis,
              nisn: d.nisn || undefined,
              nik: d.nik || undefined,
              fullName: d.fullName,
              nickname: d.nickname || undefined,
              gender: d.gender,
              birthPlace: d.birthPlace || undefined,
              birthDate: d.birthDate || undefined,
              religion: d.religion || undefined,
              nationality: 'Indonesia',
              address: d.address || undefined,
              phone: d.phone || undefined,
              email: d.email || undefined,
              status: 'Aktif',
              enrollmentType: d.enrollmentType || defaultEnrollment,
              entryYear,
              initialClassName: row.matchedClassName || undefined,
              currentClassId: row.matchedClassId || undefined,
              currentAcademicYearId: effectiveYearId || undefined,
              archived: false,
            },
            family: {
              fatherName: d.fatherName || undefined,
              fatherOccupation: d.fatherOccupation || undefined,
              fatherPhone: d.fatherPhone || undefined,
              fatherStatus: 'Hidup',
              motherName: d.motherName || undefined,
              motherOccupation: d.motherOccupation || undefined,
              motherPhone: d.motherPhone || undefined,
              motherStatus: 'Hidup',
              guardianName: d.guardianName || undefined,
              guardianRelation: d.guardianRelation || undefined,
              guardianPhone: d.guardianPhone || undefined,
            },
            education: {
              originSchool: d.originSchool || undefined,
              originNpsn: d.originNpsn || undefined,
              admissionPath: d.admissionPath || undefined,
              acceptedDate: d.acceptedDate || new Date().toISOString().slice(0, 10),
              initialClass: row.matchedClassName || undefined,
              entryYear,
            },
            health: {
              bloodType: d.bloodType || undefined,
              heightCm: d.heightCm ? Number(d.heightCm) : undefined,
              weightKg: d.weightKg ? Number(d.weightKg) : undefined,
            },
            className: row.matchedClassName || undefined,
            academicYearName: selectedYear ? `${selectedYear.name} ${selectedYear.semester}` : undefined,
          },
          actor,
          undefined,
          canWrite
        );
        success++;
      } catch (err) {
        failed++;
        errors.push(`Baris ${row.rowNum} (${d.fullName || d.nis}): ${formatFriendlyFirebaseError(err)}`);
      }
      setProgress({ done: i + 1, total: targets.length });
    }

    const skipped = previewRows.length - targets.length;
    setReport({ success, skipped, failed, errors });
    setImporting(false);
    await onImported();
    if (success > 0) {
      notify('success', `${success} siswa baru berhasil diimpor sekaligus.`);
    } else if (failed > 0) {
      notify('error', `Impor gagal untuk ${failed} baris. Lihat detail laporan di bawah.`);
    }
  };

  const resetModalState = () => {
    setRawRows([]);
    setFileName('');
    setDeselected(new Set());
    setReport(null);
    setProgress({ done: 0, total: 0 });
  };

  return (
    <Modal
      open={open}
      onClose={() => {
        if (importing) return;
        onClose();
      }}
      title="Impor Siswa Baru dari Template"
      subtitle="Unduh template Excel/CSV, isi data banyak siswa sekaligus, lalu unggah untuk disimpan ke Buku Induk dalam satu proses."
      size="2xl"
    >
      <div className="space-y-5">
        {/* Step 1: Download Template */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="mt-0.5 h-5 w-5 text-navy-900 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-navy-900">1. Unduh Template Pengisian</p>
              <p className="mt-0.5 text-xs text-slate-600">
                Mencakup identitas, penerimaan, kelas, orang tua/wali, sekolah asal, dan kesehatan beserta panduan singkat.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={handleDownloadCsv} className={secondaryBtnCls}>
              <Download className="h-4 w-4" />
              Template CSV
            </button>
            <button type="button" onClick={handleDownloadXlsx} className={primaryBtnCls}>
              <Download className="h-4 w-4" />
              Template Excel (.xlsx)
            </button>
          </div>
        </div>

        {/* Step 2: Defaults & Upload */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
          <p className="text-sm font-semibold text-navy-900">2. Pengaturan Default &amp; Unggah File</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className={labelCls}>Tahun Pelajaran Default</label>
              <select
                value={effectiveYearId}
                onChange={(e) => setDefaultYearId(e.target.value)}
                className={inputCls}
              >
                <option value="">{academicYears.length === 0 ? 'Belum ada tahun' : 'Tanpa tahun'}</option>
                {academicYears.map((y) => (
                  <option key={y.id} value={y.id}>{y.name} ({y.semester})</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Kelas Default (jika kosong)</label>
              <select
                value={defaultClassId}
                onChange={(e) => setDefaultClassId(e.target.value)}
                className={inputCls}
              >
                <option value="">Belum ditempatkan</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className={labelCls}>Jenis Masuk Default</label>
              <select
                value={defaultEnrollment}
                onChange={(e) => setDefaultEnrollment(e.target.value as 'baru' | 'pindahan')}
                className={inputCls}
              >
                <option value="baru">Siswa Baru</option>
                <option value="pindahan">Pindahan</option>
              </select>
            </div>
            <div>
              <label className={labelCls}>Tahun Masuk Default</label>
              <input
                type="text"
                value={defaultEntryYear}
                onChange={(e) => setDefaultEntryYear(e.target.value)}
                placeholder={new Date().getFullYear().toString()}
                className={inputCls}
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <label className={`${primaryBtnCls} cursor-pointer`}>
              <Upload className="h-4 w-4" />
              Pilih File Template (.xlsx / .csv)
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            {fileName && (
              <span className="text-xs text-slate-600">
                File aktif: <strong className="text-navy-900">{fileName}</strong>
              </span>
            )}
            {rawRows.length > 0 && !importing && (
              <button
                type="button"
                onClick={resetModalState}
                className="text-xs font-medium text-slate-500 underline hover:text-navy-900 cursor-pointer"
              >
                Ganti / bersihkan
              </button>
            )}
          </div>
        </div>

        {/* Step 3: Preview */}
        {previewRows.length > 0 && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5">
                <p className="text-slate-500">Total Baris</p>
                <p className="mt-0.5 text-lg font-bold text-navy-900 tabular-nums">{counts.total}</p>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                <p className="text-emerald-700">Siap Diimpor</p>
                <p className="mt-0.5 text-lg font-bold text-emerald-900 tabular-nums">{counts.selected}</p>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5">
                <p className="text-amber-700">Duplikat (Lewati)</p>
                <p className="mt-0.5 text-lg font-bold text-amber-900 tabular-nums">{counts.duplicate}</p>
              </div>
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5">
                <p className="text-red-700">Tidak Valid</p>
                <p className="mt-0.5 text-lg font-bold text-red-900 tabular-nums">{counts.invalid}</p>
              </div>
            </div>

            <div className="max-h-72 overflow-auto rounded-lg border border-slate-200">
              <table className="w-full text-xs">
                <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-2.5 py-2 text-center w-10">Impor</th>
                    <th className="px-2.5 py-2 text-left font-semibold whitespace-nowrap">NIS / NISN</th>
                    <th className="px-2.5 py-2 text-left font-semibold whitespace-nowrap">Nama Lengkap</th>
                    <th className="px-2.5 py-2 text-left font-semibold whitespace-nowrap">JK</th>
                    <th className="px-2.5 py-2 text-left font-semibold whitespace-nowrap">Kelas</th>
                    <th className="px-2.5 py-2 text-left font-semibold whitespace-nowrap">Masuk</th>
                    <th className="px-2.5 py-2 text-left font-semibold whitespace-nowrap">Keterangan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {previewRows.map((row) => (
                    <tr
                      key={row.index}
                      className={row.status === 'valid' ? 'hover:bg-slate-50/70' : 'bg-slate-50/60 text-slate-500'}
                    >
                      <td className="px-2.5 py-2 text-center">
                        <input
                          type="checkbox"
                          disabled={row.status !== 'valid' || importing}
                          checked={row.selected}
                          onChange={() => toggleRow(row.index)}
                          className="rounded border-slate-300"
                        />
                      </td>
                      <td className="px-2.5 py-2 font-mono tabular-nums whitespace-nowrap">
                        <span className="font-semibold text-navy-900">{row.data.nis || '—'}</span>
                        {row.data.nisn ? <span className="text-slate-400"> · {row.data.nisn}</span> : null}
                      </td>
                      <td className="px-2.5 py-2 font-medium text-slate-900 whitespace-nowrap">
                        {row.data.fullName || '—'}
                      </td>
                      <td className="px-2.5 py-2 whitespace-nowrap">{row.data.gender}</td>
                      <td className="px-2.5 py-2 whitespace-nowrap">{row.matchedClassName || 'Belum ditempatkan'}</td>
                      <td className="px-2.5 py-2 whitespace-nowrap tabular-nums">
                        {row.data.entryYear || defaultEntryYear} · {row.data.enrollmentType === 'pindahan' ? 'Pindahan' : 'Baru'}
                      </td>
                      <td className="px-2.5 py-2 whitespace-nowrap">
                        {row.status === 'valid' ? (
                          <span className="text-emerald-700 font-medium">{row.reason}</span>
                        ) : row.status === 'duplicate' ? (
                          <span className="text-amber-700 font-medium">{row.reason}</span>
                        ) : (
                          <span className="text-red-700 font-medium">{row.reason}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Progress */}
        {importing && (
          <div className="rounded-lg border border-navy-200 bg-navy-50 px-4 py-3 text-xs text-navy-900 space-y-2">
            <div className="flex items-center justify-between font-semibold">
              <span>Menyimpan data siswa ke Firebase...</span>
              <span className="tabular-nums">{progress.done} / {progress.total}</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-navy-200">
              <div
                className="h-full bg-navy-900 transition-all"
                style={{ width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%` }}
              />
            </div>
          </div>
        )}

        {/* Final report */}
        {report && (
          <div
            className={`rounded-lg border px-4 py-3 text-xs space-y-1.5 ${
              report.failed > 0
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : 'border-emerald-200 bg-emerald-50 text-emerald-900'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold text-sm">
              {report.failed > 0 ? <AlertCircle className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
              <span>
                Hasil Impor: {report.success} berhasil · {report.skipped} dilewati · {report.failed} gagal
              </span>
            </div>
            {report.errors.length > 0 && (
              <ul className="list-disc pl-5 space-y-0.5 text-slate-700 max-h-28 overflow-auto">
                {report.errors.map((errMsg, idx) => (
                  <li key={idx}>{errMsg}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-3">
          <button
            type="button"
            disabled={importing}
            onClick={onClose}
            className={secondaryBtnCls}
          >
            {report ? 'Tutup' : 'Batal'}
          </button>
          <button
            type="button"
            disabled={importing || counts.selected === 0}
            onClick={handleImport}
            className={primaryBtnCls}
          >
            <Play className="h-4 w-4" />
            {importing ? 'Mengimpor...' : `Impor ${counts.selected} Siswa`}
          </button>
        </div>
      </div>
    </Modal>
  );
}
