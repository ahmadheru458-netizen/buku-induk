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
import { saveTeacher } from '../../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../../lib/firebase';
import { csvCell } from '../../lib/validation';
import {
  inputCls,
  labelCls,
  Modal,
  primaryBtnCls,
  secondaryBtnCls,
} from '../ui/Common';

interface ParsedTeacherRowData {
  fullName: string;
  nip: string;
  nuptk: string;
  gender: 'L' | 'P';
  subject: string;
  position: string;
  phone: string;
  email: string;
  status: 'Aktif' | 'Nonaktif';
}

interface TemplateColumnDef {
  key: keyof ParsedTeacherRowData;
  header: string;
  aliases: string[];
  required?: boolean;
}

interface PreviewRow {
  index: number;
  rowNum: number;
  data: ParsedTeacherRowData;
  status: 'valid' | 'duplicate' | 'invalid';
  reason: string;
  selected: boolean;
}

const TEMPLATE_COLUMNS: TemplateColumnDef[] = [
  { key: 'fullName', header: 'Nama Lengkap', aliases: ['namalengkap', 'nama', 'namaguru', 'namaptk'], required: true },
  { key: 'nip', header: 'NIP', aliases: ['nip'] },
  { key: 'nuptk', header: 'NUPTK', aliases: ['nuptk'] },
  { key: 'gender', header: 'Jenis Kelamin', aliases: ['jeniskelamin', 'jk', 'kelamin', 'gender'] },
  { key: 'subject', header: 'Mata Pelajaran', aliases: ['matapelajaran', 'mapel', 'bidangstudi', 'subject'] },
  { key: 'position', header: 'Jabatan', aliases: ['jabatan', 'tugastambahan', 'posisi', 'position'] },
  { key: 'phone', header: 'Telepon', aliases: ['telepon', 'telp', 'hp', 'nohp', 'nowa'] },
  { key: 'email', header: 'Email', aliases: ['email', 'surel'] },
  { key: 'status', header: 'Status', aliases: ['status', 'statuskeaktifan'] },
];

const SAMPLE_ROWS = [
  [
    'Contoh Guru Pertama, S.Pd.',
    '198501012010011001',
    '1234567890123456',
    'L',
    'Matematika',
    'Wali Kelas X',
    '081234567801',
    'guru1@sekolah.sch.id',
    'Aktif',
  ],
  [
    'Contoh Guru Kedua, S.Pd., M.Pd.',
    '199002022015022002',
    '2345678901234567',
    'P',
    'Bahasa Indonesia',
    'Guru Mapel',
    '081234567802',
    'guru2@sekolah.sch.id',
    'Aktif',
  ],
];

function normKey(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizeGender(raw: string): 'L' | 'P' {
  const v = raw.trim().toLowerCase();
  if (v === 'p' || v.startsWith('perempuan') || v.startsWith('wanita') || v === 'f') {
    return 'P';
  }
  return 'L';
}

function normalizeStatus(raw: string, fallback: 'Aktif' | 'Nonaktif'): 'Aktif' | 'Nonaktif' {
  const v = raw.trim().toLowerCase();
  if (v.includes('non') || v.includes('tidak') || v.includes('keluar') || v.includes('pensiun')) {
    return 'Nonaktif';
  }
  if (v.includes('aktif')) return 'Aktif';
  return fallback;
}

export function TeacherTemplateImportModal({
  open,
  onClose,
  onImported,
}: {
  open: boolean;
  onClose: () => void;
  onImported: () => void | Promise<void>;
}) {
  const { teachers, actor, notify } = useAppData();
  const { canWrite } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [defaultStatus, setDefaultStatus] = useState<'Aktif' | 'Nonaktif'>('Aktif');
  const [fileName, setFileName] = useState('');
  const [rawRows, setRawRows] = useState<Array<{ rowNum: number; data: ParsedTeacherRowData }>>([]);
  const [deselected, setDeselected] = useState<Set<number>>(new Set());
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const [report, setReport] = useState<{
    success: number;
    skipped: number;
    failed: number;
    errors: string[];
  } | null>(null);

  const handleDownloadXlsx = () => {
    const wb = XLSX.utils.book_new();
    const headers = TEMPLATE_COLUMNS.map((c) => c.header);
    const ws = XLSX.utils.aoa_to_sheet([headers, ...SAMPLE_ROWS]);
    ws['!cols'] = headers.map((h) => ({ wch: Math.max(16, h.length + 6) }));
    XLSX.utils.book_append_sheet(wb, ws, 'Template Guru');

    const guide = [
      ['Panduan Pengisian Template Guru & PTK (BISD)'],
      [''],
      ['1. Kolom wajib diisi: Nama Lengkap (minimal 2 karakter).'],
      ['2. Hapus atau timpa 2 baris contoh sebelum mengimpor data guru asli.'],
      ['3. Jenis Kelamin: isi L (Laki-laki) atau P (Perempuan).'],
      ['4. Status: isi Aktif atau Nonaktif (jika kosong, mengikuti pilihan default di aplikasi).'],
      ['5. Duplikasi dideteksi otomatis berdasarkan NIP dan NUPTK (tidak menimpa berdasarkan nama saja).'],
    ];
    const wsGuide = XLSX.utils.aoa_to_sheet(guide);
    wsGuide['!cols'] = [{ wch: 84 }];
    XLSX.utils.book_append_sheet(wb, wsGuide, 'Petunjuk');

    XLSX.writeFile(wb, `Template-Guru-PTK-BISD-${new Date().toISOString().slice(0, 10)}.xlsx`);
    notify('success', 'Template Excel guru (.xlsx) berhasil diunduh.');
  };

  const handleDownloadCsv = () => {
    const headers = TEMPLATE_COLUMNS.map((c) => csvCell(c.header)).join(',');
    const body = SAMPLE_ROWS.map((row) => row.map((cell) => csvCell(cell)).join(',')).join('\n');
    const bom = '\uFEFF';
    const blob = new Blob([`${bom}${headers}\n${body}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Template-Guru-PTK-BISD-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('success', 'Template CSV guru berhasil diunduh.');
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
        wb.SheetNames.find((n) => n.toLowerCase().includes('guru') || n.toLowerCase().includes('ptk')) ||
        wb.SheetNames[0];
      const ws = wb.Sheets[sheetName];
      const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
      if (aoa.length < 2) {
        notify('error', 'File template kosong atau tidak memiliki baris data.');
        return;
      }

      const headerRow = aoa[0].map((h) => normKey(String(h || '')));
      const colIndexMap = new Map<keyof ParsedTeacherRowData, number>();
      for (const def of TEMPLATE_COLUMNS) {
        const idx = headerRow.findIndex(
          (h) => h && (h === normKey(def.header) || def.aliases.includes(h))
        );
        if (idx >= 0) colIndexMap.set(def.key, idx);
      }

      if (!colIndexMap.has('fullName')) {
        notify('error', 'Kolom Nama Lengkap tidak ditemukan. Gunakan template Guru & PTK yang disediakan.');
        return;
      }

      const getCell = (row: unknown[], key: keyof ParsedTeacherRowData): string => {
        const idx = colIndexMap.get(key);
        if (idx === undefined) return '';
        const val = row[idx];
        if (val === null || val === undefined) return '';
        return String(val).trim();
      };

      const parsed: Array<{ rowNum: number; data: ParsedTeacherRowData }> = [];
      for (let i = 1; i < aoa.length; i++) {
        const row = aoa[i];
        const hasAnyContent = row.some((c) => String(c ?? '').trim() !== '');
        if (!hasAnyContent) continue;

        parsed.push({
          rowNum: i + 1,
          data: {
            fullName: getCell(row, 'fullName'),
            nip: getCell(row, 'nip'),
            nuptk: getCell(row, 'nuptk'),
            gender: normalizeGender(getCell(row, 'gender')),
            subject: getCell(row, 'subject'),
            position: getCell(row, 'position'),
            phone: getCell(row, 'phone'),
            email: getCell(row, 'email'),
            status: normalizeStatus(getCell(row, 'status'), defaultStatus),
          },
        });
      }

      if (parsed.length === 0) {
        notify('error', 'Tidak ditemukan baris data guru pada file tersebut.');
        return;
      }

      setFileName(file.name);
      setRawRows(parsed);
      notify('success', `${parsed.length} baris guru berhasil dibaca dari ${file.name}.`);
    } catch (err) {
      notify('error', `Gagal membaca file: ${formatFriendlyFirebaseError(err)}`);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const previewRows = useMemo<PreviewRow[]>(() => {
    const existingNip = new Set(
      teachers.map((t) => (t.nip || '').trim().toLowerCase()).filter(Boolean)
    );
    const existingNuptk = new Set(
      teachers.map((t) => (t.nuptk || '').trim().toLowerCase()).filter(Boolean)
    );
    const seenNip = new Set<string>();
    const seenNuptk = new Set<string>();

    return rawRows.map((entry, idx) => {
      const d = entry.data;
      const nipKey = d.nip.trim().toLowerCase();
      const nuptkKey = d.nuptk.trim().toLowerCase();

      let status: PreviewRow['status'] = 'valid';
      let reason = 'Siap diimpor';

      if (d.fullName.trim().length < 2) {
        status = 'invalid';
        reason = 'Nama lengkap wajib diisi';
      } else if (nipKey && existingNip.has(nipKey)) {
        status = 'duplicate';
        reason = 'NIP sudah terdaftar';
      } else if (nipKey && seenNip.has(nipKey)) {
        status = 'duplicate';
        reason = 'NIP ganda di file';
      } else if (nuptkKey && existingNuptk.has(nuptkKey)) {
        status = 'duplicate';
        reason = 'NUPTK sudah terdaftar';
      } else if (nuptkKey && seenNuptk.has(nuptkKey)) {
        status = 'duplicate';
        reason = 'NUPTK ganda di file';
      }

      if (nipKey) seenNip.add(nipKey);
      if (nuptkKey) seenNuptk.add(nuptkKey);

      return {
        index: idx,
        rowNum: entry.rowNum,
        data: d,
        status,
        reason,
        selected: status === 'valid' && !deselected.has(idx),
      };
    });
  }, [rawRows, teachers, deselected]);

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

    setImporting(true);
    setProgress({ done: 0, total: targets.length });
    let success = 0;
    let failed = 0;
    const errors: string[] = [];

    for (let i = 0; i < targets.length; i++) {
      const row = targets[i];
      const d = row.data;
      try {
        await saveTeacher(
          {
            fullName: d.fullName,
            nip: d.nip || undefined,
            nuptk: d.nuptk || undefined,
            gender: d.gender,
            subject: d.subject || undefined,
            position: d.position || undefined,
            phone: d.phone || undefined,
            email: d.email || undefined,
            status: d.status || defaultStatus,
          },
          actor
        );
        success++;
      } catch (err) {
        failed++;
        errors.push(`Baris ${row.rowNum} (${d.fullName}): ${formatFriendlyFirebaseError(err)}`);
      }
      setProgress({ done: i + 1, total: targets.length });
    }

    const skipped = previewRows.length - targets.length;
    setReport({ success, skipped, failed, errors });
    setImporting(false);
    await onImported();
    if (success > 0) {
      notify('success', `${success} data guru/PTK berhasil diimpor sekaligus.`);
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
      title="Impor Guru & PTK dari Template"
      subtitle="Unduh template Excel/CSV, isi data banyak guru sekaligus, lalu unggah untuk disimpan ke sistem."
      size="2xl"
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="mt-0.5 h-5 w-5 text-navy-900 shrink-0" />
            <div>
              <p className="text-sm font-semibold text-navy-900">1. Unduh Template Pengisian Guru</p>
              <p className="mt-0.5 text-xs text-slate-600">
                Mencakup nama lengkap, NIP, NUPTK, jenis kelamin, mata pelajaran, jabatan, telepon, email, dan status.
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

        <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-4">
          <p className="text-sm font-semibold text-navy-900">2. Pengaturan Default &amp; Unggah File</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
            <div>
              <label className={labelCls}>Status Default (jika kosong)</label>
              <select
                value={defaultStatus}
                onChange={(e) => setDefaultStatus(e.target.value as 'Aktif' | 'Nonaktif')}
                className={inputCls}
              >
                <option value="Aktif">Aktif</option>
                <option value="Nonaktif">Nonaktif</option>
              </select>
            </div>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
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
        </div>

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
                    <th className="px-2.5 py-2 text-left font-semibold whitespace-nowrap">Nama Lengkap</th>
                    <th className="px-2.5 py-2 text-left font-semibold whitespace-nowrap">NIP / NUPTK</th>
                    <th className="px-2.5 py-2 text-left font-semibold whitespace-nowrap">JK</th>
                    <th className="px-2.5 py-2 text-left font-semibold whitespace-nowrap">Mapel / Jabatan</th>
                    <th className="px-2.5 py-2 text-left font-semibold whitespace-nowrap">Status</th>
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
                      <td className="px-2.5 py-2 font-medium text-slate-900 whitespace-nowrap">
                        {row.data.fullName || '—'}
                      </td>
                      <td className="px-2.5 py-2 font-mono tabular-nums whitespace-nowrap">
                        {row.data.nip || row.data.nuptk || '—'}
                      </td>
                      <td className="px-2.5 py-2 whitespace-nowrap">{row.data.gender}</td>
                      <td className="px-2.5 py-2 whitespace-nowrap">
                        {row.data.subject || '—'}{row.data.position ? ` · ${row.data.position}` : ''}
                      </td>
                      <td className="px-2.5 py-2 whitespace-nowrap">{row.data.status}</td>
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

        {importing && (
          <div className="rounded-lg border border-navy-200 bg-navy-50 px-4 py-3 text-xs text-navy-900 space-y-2">
            <div className="flex items-center justify-between font-semibold">
              <span>Menyimpan data guru ke Firebase...</span>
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
            {importing ? 'Mengimpor...' : `Impor ${counts.selected} Guru`}
          </button>
        </div>
      </div>
    </Modal>
  );
}
