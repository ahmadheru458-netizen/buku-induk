import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import { CheckCircle2, FileSpreadsheet, Play, Upload } from 'lucide-react';
import { useAppData } from '../../contexts/AppDataContext';
import { useAuth } from '../../contexts/AuthContext';
import {
  logActivity,
  saveClass,
  saveSchool,
  saveStudentFull,
  saveTeacher,
} from '../../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../../lib/firebase';
import type { Student } from '../../types/bisd';
import {
  ConfirmDialog,
  inputCls,
  labelCls,
  primaryBtnCls,
  secondaryBtnCls,
  SectionHeader,
} from '../ui/Common';

type ImportTarget = 'students' | 'teachers' | 'classes' | 'school';
type RowAction = 'create' | 'update' | 'skip';

const TARGET_FIELDS: Record<ImportTarget, Array<{ key: string; label: string; required?: boolean }>> = {
  students: [
    { key: 'nis', label: 'NIS / NIPD', required: true },
    { key: 'nisn', label: 'NISN' },
    { key: 'nik', label: 'NIK' },
    { key: 'fullName', label: 'Nama Lengkap', required: true },
    { key: 'gender', label: 'Jenis Kelamin (L/P)' },
    { key: 'birthPlace', label: 'Tempat Lahir' },
    { key: 'birthDate', label: 'Tanggal Lahir' },
    { key: 'religion', label: 'Agama' },
    { key: 'address', label: 'Alamat' },
    { key: 'phone', label: 'Telepon / HP' },
    { key: 'className', label: 'Rombel / Kelas Saat Ini' },
    { key: 'fatherName', label: 'Nama Ayah' },
    { key: 'motherName', label: 'Nama Ibu' },
    { key: 'originSchool', label: 'Sekolah Asal' },
  ],
  teachers: [
    { key: 'fullName', label: 'Nama Lengkap', required: true },
    { key: 'nip', label: 'NIP' },
    { key: 'nuptk', label: 'NUPTK' },
    { key: 'gender', label: 'Jenis Kelamin (L/P)' },
    { key: 'subject', label: 'Mata Pelajaran' },
    { key: 'position', label: 'Jabatan / Tugas Tambahan' },
    { key: 'phone', label: 'Telepon' },
    { key: 'email', label: 'Email' },
  ],
  classes: [
    { key: 'name', label: 'Nama Rombel / Kelas', required: true },
    { key: 'level', label: 'Tingkat' },
    { key: 'major', label: 'Jurusan / Program' },
    { key: 'capacity', label: 'Kapasitas' },
    { key: 'homeroomName', label: 'Nama Wali Kelas' },
  ],
  school: [
    { key: 'name', label: 'Nama Sekolah', required: true },
    { key: 'npsn', label: 'NPSN' },
    { key: 'address', label: 'Alamat' },
    { key: 'phone', label: 'Telepon' },
    { key: 'email', label: 'Email' },
    { key: 'website', label: 'Website' },
    { key: 'principalName', label: 'Kepala Sekolah' },
    { key: 'principalNip', label: 'NIP Kepala Sekolah' },
  ],
};

function guessColumn(headers: string[], key: string): string {
  const lower = headers.map((h) => ({ raw: h, l: h.toLowerCase().replace(/[^a-z0-9]/g, '') }));
  const patterns: Record<string, string[]> = {
    nis: ['nipd', 'nis', 'nomorinduk'],
    nisn: ['nisn'],
    nik: ['nik', 'noktp'],
    fullName: ['nama', 'namalengkap', 'namapesertadidik', 'namaguru', 'namaptk'],
    gender: ['jk', 'jeniskelamin', 'kelamin', 'gender'],
    birthPlace: ['tempatlahir', 'tmplahir'],
    birthDate: ['tanggallahir', 'tgllahir'],
    religion: ['agama'],
    address: ['alamat', 'alamatjalan'],
    phone: ['hp', 'nohp', 'telepon', 'telp', 'notelp'],
    email: ['email', 'surel'],
    className: ['rombel', 'rombelsaatini', 'kelas', 'namakelas'],
    fatherName: ['namaayah', 'ayah'],
    motherName: ['namaibu', 'ibu'],
    originSchool: ['sekolahasal', 'asalsekolah'],
    nip: ['nip'],
    nuptk: ['nuptk'],
    subject: ['mapel', 'matapelajaran', 'bidangstudi'],
    position: ['jabatan', 'jenisptk'],
    name: ['namarombel', 'rombel', 'kelas', 'namasekolah', 'nama'],
    level: ['tingkat', 'tingkatpendidikan'],
    major: ['jurusan', 'program', 'kompetensi'],
    capacity: ['kapasitas', 'dayatampung'],
    homeroomName: ['walikelas', 'ptk', 'gurukelas'],
    npsn: ['npsn'],
    website: ['website', 'situs'],
    principalName: ['kepalasekolah', 'namakepsek'],
    principalNip: ['nipkepalasekolah', 'nipkepsek'],
  };
  const candidates = patterns[key] || [key.toLowerCase()];
  for (const c of candidates) {
    const exact = lower.find((h) => h.l === c);
    if (exact) return exact.raw;
  }
  for (const c of candidates) {
    const partial = lower.find((h) => h.l.includes(c));
    if (partial) return partial.raw;
  }
  return '';
}

export function DapodikImportView() {
  const { school, students, teachers, classes, academicYears, actor, reloadAll, notify } = useAppData();
  const { canWrite, canReadPII } = useAuth();

  const [target, setTarget] = useState<ImportTarget>('students');
  const [workbook, setWorkbook] = useState<XLSX.WorkBook | null>(null);
  const [fileName, setFileName] = useState('');
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [rowActions, setRowActions] = useState<Record<number, RowAction>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState(0);
  const [report, setReport] = useState<{
    valid: number;
    invalid: number;
    baru: number;
    cocok: number;
    duplikat: number;
    berhasil: number;
    gagal: number;
    notes: string[];
  } | null>(null);

  const loadSheetData = (wb: XLSX.WorkBook, sheet: string, currentTarget: ImportTarget) => {
    const ws = wb.Sheets[sheet];
    if (!ws) return;
    const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
    const detectedHeaders = raw.length > 0 ? Object.keys(raw[0]) : [];
    setSelectedSheet(sheet);
    setHeaders(detectedHeaders);
    setRows(raw.slice(0, 500));
    const autoMap: Record<string, string> = {};
    TARGET_FIELDS[currentTarget].forEach((f) => {
      autoMap[f.key] = guessColumn(detectedHeaders, f.key);
    });
    setMapping(autoMap);
    setRowActions({});
    setReport(null);
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      setWorkbook(wb);
      setFileName(file.name);
      setSheetNames(wb.SheetNames);
      if (wb.SheetNames.length > 0) {
        loadSheetData(wb, wb.SheetNames[0], target);
      }
      notify('success', `Berkas "${file.name}" terbaca (${wb.SheetNames.length} sheet).`);
    } catch {
      notify('error', 'Gagal membaca berkas. Pastikan format XLSX, XLS, atau CSV valid.');
    }
    e.target.value = '';
  };

  const evaluated = useMemo(() => {
    return rows.map((row, idx) => {
      const getVal = (k: string) => {
        const col = mapping[k];
        return col ? String(row[col] ?? '').trim() : '';
      };

      if (target === 'students') {
        const nis = getVal('nis');
        const nisn = getVal('nisn');
        const nik = getVal('nik');
        const fullName = getVal('fullName');
        const valid = Boolean(fullName && (nis || nisn));
        let matched: Student | undefined;
        let matchReason = '';
        if (nisn) {
          matched = students.find((s) => s.nisn && s.nisn === nisn);
          if (matched) matchReason = 'Cocok NISN';
        }
        if (!matched && nik) {
          matched = students.find((s) => s.nik && s.nik === nik);
          if (matched) matchReason = 'Cocok NIK';
        }
        // Name alone is NEVER used for automatic matching!
        const nameOnlyWarn =
          !matched && fullName && students.some((s) => s.fullName.toLowerCase() === fullName.toLowerCase());
        const defaultAction: RowAction = !valid ? 'skip' : matched ? 'skip' : nameOnlyWarn ? 'skip' : 'create';
        const action = rowActions[idx] || defaultAction;
        return {
          idx,
          valid,
          matched,
          matchReason,
          nameOnlyWarn,
          action,
          summary: `${nis || nisn || '—'} · ${fullName || 'Tanpa Nama'}`,
          note: !valid
            ? 'NIS/NISN & Nama wajib'
            : matched
              ? `${matchReason} (${matched.nis})`
              : nameOnlyWarn
                ? 'Nama sama — periksa manual'
                : 'Data baru',
        };
      }

      if (target === 'teachers') {
        const fullName = getVal('fullName');
        const nip = getVal('nip');
        const nuptk = getVal('nuptk');
        const valid = Boolean(fullName);
        const matched = (nip && teachers.find((t) => t.nip === nip)) || (nuptk && teachers.find((t) => t.nuptk === nuptk)) || undefined;
        const defaultAction: RowAction = !valid ? 'skip' : matched ? 'update' : 'create';
        return {
          idx,
          valid,
          matched,
          matchReason: matched ? 'Cocok NIP/NUPTK' : '',
          nameOnlyWarn: false,
          action: rowActions[idx] || defaultAction,
          summary: `${nip || nuptk || '—'} · ${fullName || 'Tanpa Nama'}`,
          note: !valid ? 'Nama wajib' : matched ? 'Cocok NIP/NUPTK' : 'Guru baru',
        };
      }

      if (target === 'classes') {
        const name = getVal('name');
        const valid = Boolean(name);
        const matched = classes.find((c) => c.name.toLowerCase() === name.toLowerCase());
        const defaultAction: RowAction = !valid ? 'skip' : matched ? 'update' : 'create';
        return {
          idx,
          valid,
          matched,
          matchReason: matched ? 'Cocok nama kelas' : '',
          nameOnlyWarn: false,
          action: rowActions[idx] || defaultAction,
          summary: name || 'Tanpa Nama Kelas',
          note: !valid ? 'Nama kelas wajib' : matched ? 'Kelas sudah ada' : 'Kelas baru',
        };
      }

      const name = getVal('name');
      return {
        idx,
        valid: Boolean(name),
        matched: undefined,
        matchReason: '',
        nameOnlyWarn: false,
        action: rowActions[idx] || (name ? 'update' : 'skip'),
        summary: name || 'Tanpa Nama Sekolah',
        note: name ? 'Memperbarui profil sekolah' : 'Nama sekolah wajib',
      };
    });
  }, [rows, mapping, target, students, teachers, classes, rowActions]);

  const counts = useMemo(() => {
    const valid = evaluated.filter((e) => e.valid).length;
    const invalid = evaluated.length - valid;
    const cocok = evaluated.filter((e) => Boolean(e.matched)).length;
    const duplikat = evaluated.filter((e) => e.nameOnlyWarn).length;
    const baru = evaluated.filter((e) => e.valid && !e.matched && e.action === 'create').length;
    const toProcess = evaluated.filter((e) => e.valid && e.action !== 'skip').length;
    return { valid, invalid, cocok, duplikat, baru, toProcess };
  }, [evaluated]);

  const executeImport = async () => {
    if (!actor) return;
    setConfirmOpen(false);
    setRunning(true);
    setProgress(0);
    let berhasil = 0;
    let gagal = 0;
    const notes: string[] = [];
    const activeYear = academicYears.find((y) => y.isActive) || academicYears[0];
    const items = evaluated.filter((e) => e.valid && e.action !== 'skip');

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const row = rows[item.idx];
      const getVal = (k: string) => (mapping[k] ? String(row[mapping[k]] ?? '').trim() : '');

      try {
        if (target === 'students') {
          const clsName = getVal('className');
          const matchedClass = classes.find((c) => c.name.toLowerCase() === clsName.toLowerCase());
          const rawGender = getVal('gender').toUpperCase();
          const gender: 'L' | 'P' = rawGender.startsWith('P') || rawGender.startsWith('W') ? 'P' : 'L';
          const nis = getVal('nis') || getVal('nisn');
          await saveStudentFull(
            {
              student: {
                nis,
                nisn: getVal('nisn') || undefined,
                nik: getVal('nik') || undefined,
                fullName: getVal('fullName'),
                gender,
                birthPlace: getVal('birthPlace') || undefined,
                birthDate: getVal('birthDate') || undefined,
                religion: getVal('religion') || 'Islam',
                address: getVal('address') || undefined,
                phone: getVal('phone') || undefined,
                status: 'Aktif',
                enrollmentType: 'baru',
                entryYear: new Date().getFullYear().toString(),
                currentClassId: matchedClass?.id,
                currentAcademicYearId: activeYear?.id,
                initialClassName: clsName || undefined,
                archived: false,
              },
              family: {
                fatherName: getVal('fatherName') || undefined,
                motherName: getVal('motherName') || undefined,
              },
              education: {
                originSchool: getVal('originSchool') || undefined,
                initialClass: clsName || undefined,
              },
              className: matchedClass?.name || clsName || undefined,
              academicYearName: activeYear ? `${activeYear.name} ${activeYear.semester}` : undefined,
            },
            actor,
            item.action === 'update' && item.matched ? (item.matched as Student) : undefined,
            canReadPII
          );
          berhasil++;
        } else if (target === 'teachers') {
          const rawGender = getVal('gender').toUpperCase();
          await saveTeacher(
            {
              fullName: getVal('fullName'),
              nip: getVal('nip') || undefined,
              nuptk: getVal('nuptk') || undefined,
              gender: rawGender.startsWith('P') ? 'P' : 'L',
              subject: getVal('subject') || undefined,
              position: getVal('position') || undefined,
              phone: getVal('phone') || undefined,
              email: getVal('email') || undefined,
              status: 'Aktif',
            },
            actor,
            item.action === 'update' && item.matched ? item.matched.id : undefined
          );
          berhasil++;
        } else if (target === 'classes') {
          const homeroomName = getVal('homeroomName');
          const matchedTeacher = teachers.find((t) => t.fullName.toLowerCase().includes(homeroomName.toLowerCase()));
          await saveClass(
            {
              name: getVal('name'),
              level: getVal('level') || undefined,
              major: getVal('major') || undefined,
              capacity: Number(getVal('capacity')) || 36,
              academicYearId: activeYear?.id || '',
              homeroomTeacherId: homeroomName ? matchedTeacher?.id : undefined,
            },
            actor,
            item.action === 'update' && item.matched ? item.matched.id : undefined
          );
          berhasil++;
        } else if (target === 'school') {
          await saveSchool(
            {
              ...school,
              name: getVal('name') || school.name,
              npsn: getVal('npsn') || school.npsn,
              address: getVal('address') || school.address,
              phone: getVal('phone') || school.phone,
              email: getVal('email') || school.email,
              website: getVal('website') || school.website,
              principalName: getVal('principalName') || school.principalName,
              principalNip: getVal('principalNip') || school.principalNip,
            },
            actor
          );
          berhasil++;
        }
      } catch (err) {
        gagal++;
        notes.push(`Baris ${item.idx + 1} (${item.summary}): ${formatFriendlyFirebaseError(err)}`);
      }
      setProgress(Math.round(((i + 1) / Math.max(1, items.length)) * 100));
    }

    const summary = {
      valid: counts.valid,
      invalid: counts.invalid,
      baru: counts.baru,
      cocok: counts.cocok,
      duplikat: counts.duplikat,
      berhasil,
      gagal,
      notes,
    };
    setReport(summary);
    setRunning(false);
    await logActivity(
      actor,
      'IMPORT',
      'dapodik',
      `Import Dapodik (${target}) dari ${fileName}: ${berhasil} berhasil, ${gagal} gagal.`
    );
    notify(gagal === 0 ? 'success' : 'info', `Import selesai: ${berhasil} berhasil, ${gagal} gagal.`);
    await reloadAll();
  };

  return (
    <div>
      <SectionHeader
        title="Import Dapodik (XLSX / XLS / CSV)"
        description="Deteksi sheet dan kolom otomatis dengan pemetaan manual. Pencocokan duplikasi memakai NISN/NIK — nama saja tidak menimpa data otomatis."
      />

      {!canWrite && (
        <div className="mb-5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          Import Dapodik hanya tersedia untuk Administrator dan Operator.
        </div>
      )}

      <div className="mb-5 grid grid-cols-1 md:grid-cols-3 gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <label className={labelCls}>Jenis Data Target</label>
          <select
            value={target}
            onChange={(e) => {
              const t = e.target.value as ImportTarget;
              setTarget(t);
              if (workbook && selectedSheet) loadSheetData(workbook, selectedSheet, t);
            }}
            className={inputCls}
          >
            <option value="students">Peserta Didik (Siswa & Keluarga)</option>
            <option value="teachers">Guru / PTK</option>
            <option value="classes">Rombongan Belajar (Kelas)</option>
            <option value="school">Profil Sekolah</option>
          </select>
        </div>

        <div>
          <label className={labelCls}>Unggah File Dapodik (.xlsx, .xls, .csv)</label>
          <label className={`${secondaryBtnCls} w-full cursor-pointer`}>
            <Upload className="h-4 w-4" />
            {fileName || 'Pilih Berkas...'}
            <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} className="hidden" />
          </label>
        </div>

        <div>
          <label className={labelCls}>Pilih Sheet</label>
          <select
            disabled={sheetNames.length === 0}
            value={selectedSheet}
            onChange={(e) => workbook && loadSheetData(workbook, e.target.value, target)}
            className={inputCls}
          >
            {sheetNames.length === 0 ? (
              <option value="">Belum ada berkas</option>
            ) : (
              sheetNames.map((n) => <option key={n} value={n}>{n}</option>)
            )}
          </select>
        </div>
      </div>

      {headers.length > 0 && (
        <div className="mb-5 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-navy-900 mb-3">Pemetaan Kolom Manual</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {TARGET_FIELDS[target].map((f) => (
              <div key={f.key}>
                <label className={labelCls}>{f.label}{f.required ? ' *' : ''}</label>
                <select
                  value={mapping[f.key] || ''}
                  onChange={(e) => setMapping({ ...mapping, [f.key]: e.target.value })}
                  className={inputCls}
                >
                  <option value="">(Abaikan)</option>
                  {headers.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
              </div>
            ))}
          </div>
        </div>
      )}

      {running && (
        <div className="mb-5 rounded-xl border border-navy-200 bg-navy-50 px-5 py-4">
          <div className="flex items-center justify-between text-xs font-semibold text-navy-900 mb-2">
            <span>Memproses impor ke Firebase...</span>
            <span className="tabular-nums">{progress}%</span>
          </div>
          <div className="h-2 w-full rounded-full bg-white overflow-hidden">
            <div className="h-full bg-navy-900 transition-all" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {report && (
        <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-950">
          <div className="flex items-center gap-2 font-semibold mb-1.5">
            <CheckCircle2 className="h-4 w-4" />
            Laporan Hasil Import Dapodik
          </div>
          <p className="text-xs tabular-nums">
            Valid: <strong>{report.valid}</strong> · Tidak Valid: <strong>{report.invalid}</strong> · Baru: <strong>{report.baru}</strong> · Cocok: <strong>{report.cocok}</strong> · Duplikat Nama: <strong>{report.duplikat}</strong> · Berhasil: <strong>{report.berhasil}</strong> · Gagal: <strong>{report.gagal}</strong>
          </p>
          {report.notes.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-xs text-red-800 space-y-0.5 max-h-36 overflow-y-auto">
              {report.notes.map((n, i) => <li key={i}>{n}</li>)}
            </ul>
          )}
        </div>
      )}

      {rows.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5 bg-slate-50/70">
            <div className="text-xs text-slate-600 tabular-nums">
              Total baris: <strong>{rows.length}</strong> · Valid: <strong>{counts.valid}</strong> · Tidak valid: <strong>{counts.invalid}</strong> · Cocok NISN/NIK: <strong>{counts.cocok}</strong> · Siap diproses: <strong>{counts.toProcess}</strong>
            </div>
            <button
              type="button"
              disabled={!canWrite || running || counts.toProcess === 0}
              onClick={() => setConfirmOpen(true)}
              className={primaryBtnCls}
            >
              <Play className="h-4 w-4" />
              Konfirmasi & Jalankan Import
            </button>
          </div>
          <div className="overflow-x-auto max-h-[420px]">
            <table className="w-full text-sm">
              <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 text-left font-semibold">#</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Ringkasan Data</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Status Validasi</th>
                  <th className="px-4 py-2.5 text-left font-semibold">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {evaluated.slice(0, 100).map((item) => (
                  <tr key={item.idx} className={!item.valid ? 'bg-red-50/40' : ''}>
                    <td className="px-4 py-2 text-xs text-slate-500 tabular-nums">{item.idx + 1}</td>
                    <td className="px-4 py-2 text-slate-800 whitespace-nowrap">{item.summary}</td>
                    <td className="px-4 py-2 text-xs text-slate-600 whitespace-nowrap">{item.note}</td>
                    <td className="px-4 py-2">
                      <select
                        disabled={!item.valid}
                        value={item.action}
                        onChange={(e) => setRowActions({ ...rowActions, [item.idx]: e.target.value as RowAction })}
                        className={`${inputCls} w-36 py-1 text-xs`}
                      >
                        <option value="skip">Lewati</option>
                        <option value="create">Tambah Baru</option>
                        {item.matched && <option value="update">Update Lama</option>}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {rows.length === 0 && (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
          <FileSpreadsheet className="mx-auto h-10 w-10 text-slate-300 mb-3" />
          <p className="text-sm font-semibold text-navy-900">Belum ada berkas yang diunggah</p>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
            Pilih jenis data target (Peserta Didik, Guru/PTK, Rombel, atau Sekolah) lalu unggah berkas Excel/CSV ekspor Dapodik.
          </p>
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={executeImport}
        title="Konfirmasi Import Data Dapodik"
        message={`Sebanyak ${counts.toProcess} baris akan diproses ke Firebase Firestore tanpa menghapus data lama. Data yang ditandai "Lewati" tidak akan diubah.`}
        confirmLabel="Mulai Import"
      />
    </div>
  );
}
