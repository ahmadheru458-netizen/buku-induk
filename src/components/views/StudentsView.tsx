import React, { useMemo, useState } from 'react';
import {
  Archive,
  Eye,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { useAppData } from '../../contexts/AppDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { archiveStudent, deleteStudentHard } from '../../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../../lib/firebase';
import type { Student } from '../../types/bisd';
import {
  ConfirmDialog,
  EmptyState,
  inputCls,
  Pagination,
  primaryBtnCls,
  secondaryBtnCls,
  SectionHeader,
} from '../ui/Common';
import { StudentFormModal } from './StudentFormModal';
import { StudentTemplateImportModal } from './StudentTemplateImportModal';
import { getYearFilterOptions } from '../../lib/validation';

const PAGE_SIZE = 12;

export function StudentsView({
  mode = 'all',
  onPrintStudent,
}: {
  mode?: 'all' | 'admissions';
  onPrintStudent: (studentId: string) => void;
}) {
  const { students, classes, academicYears, actor, reloadAll, notify } = useAppData();
  const { canWrite, isAdmin } = useAuth();

  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterGender, setFilterGender] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [templateImportOpen, setTemplateImportOpen] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [readOnlyMode, setReadOnlyMode] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [busy, setBusy] = useState(false);

  const entryYears = useMemo(() => {
    const fromAcademic = academicYears.flatMap((y) => (y.name || '').split('/'));
    return getYearFilterOptions([...students.map((s) => s.entryYear), ...fromAcademic]);
  }, [students, academicYears]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (mode === 'admissions' && s.enrollmentType !== 'baru' && s.enrollmentType !== 'pindahan') return false;
      if (mode === 'all' && !showArchived && s.archived) return false;
      if (mode === 'all' && showArchived && !s.archived) return false;
      if (filterClass && s.currentClassId !== filterClass) return false;
      if (filterStatus && s.status !== filterStatus) return false;
      if (filterGender && s.gender !== filterGender) return false;
      if (filterYear && s.entryYear !== filterYear) return false;
      if (q) {
        const hay = `${s.nis} ${s.nisn || ''} ${s.fullName} ${s.nickname || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [students, mode, showArchived, filterClass, filterStatus, filterGender, filterYear, search]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c.name])), [classes]);

  const openCreate = () => {
    setSelectedStudent(null);
    setReadOnlyMode(false);
    setModalOpen(true);
  };

  const openDetail = (s: Student, ro: boolean) => {
    setSelectedStudent(s);
    setReadOnlyMode(ro);
    setModalOpen(true);
  };

  const handleArchiveToggle = async (s: Student) => {
    if (!actor) return;
    try {
      await archiveStudent(s, !s.archived, actor);
      notify('success', s.archived ? `${s.fullName} dipulihkan dari arsip.` : `${s.fullName} diarsipkan.`);
      await reloadAll();
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    }
  };

  const handleDelete = async () => {
    if (!actor || !deleteTarget) return;
    setBusy(true);
    try {
      await deleteStudentHard(deleteTarget, actor);
      notify('success', `Data ${deleteTarget.fullName} berhasil dihapus permanen.`);
      setDeleteTarget(null);
      await reloadAll();
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <SectionHeader
        title={mode === 'admissions' ? 'Penerimaan Siswa Baru (PPDB)' : 'Data Induk Siswa'}
        description={
          mode === 'admissions'
            ? 'Pendaftaran siswa baru dan siswa pindahan dengan penempatan kelas awal otomatis.'
            : 'Daftar seluruh buku induk siswa dengan pencarian, filter, validasi NIS/NISN unik, dan arsip.'
        }
        actions={
          <>
            {mode === 'all' && (
              <button
                type="button"
                onClick={() => { setShowArchived(!showArchived); setPage(1); }}
                className={secondaryBtnCls}
              >
                <Archive className="h-4 w-4" />
                {showArchived ? 'Tampilkan Aktif' : 'Lihat Arsip'}
              </button>
            )}
            {canWrite && (
              <>
                <button type="button" onClick={() => setTemplateImportOpen(true)} className={secondaryBtnCls}>
                  <Upload className="h-4 w-4" />
                  Impor Template
                </button>
                <button type="button" onClick={openCreate} className={primaryBtnCls}>
                  <Plus className="h-4 w-4" />
                  {mode === 'admissions' ? 'Daftarkan Siswa Baru' : 'Tambah Siswa'}
                </button>
              </>
            )}
          </>
        }
      />

      {/* Filter Bar */}
      <div className="mb-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative sm:col-span-2 lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Cari NIS, NISN, atau nama siswa..."
            className={`${inputCls} pl-9`}
          />
        </div>
        <select value={filterClass} onChange={(e) => { setFilterClass(e.target.value); setPage(1); }} className={inputCls}>
          <option value="">Semua Kelas</option>
          {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={filterStatus} onChange={(e) => { setFilterStatus(e.target.value); setPage(1); }} className={inputCls}>
          <option value="">Semua Status</option>
          <option value="Aktif">Aktif</option>
          <option value="Pindah">Pindah</option>
          <option value="Lulus">Lulus</option>
          <option value="Keluar">Keluar</option>
        </select>
        <div className="flex gap-2">
          <select value={filterGender} onChange={(e) => { setFilterGender(e.target.value); setPage(1); }} className={inputCls}>
            <option value="">JK</option>
            <option value="L">L</option>
            <option value="P">P</option>
          </select>
          <select value={filterYear} onChange={(e) => { setFilterYear(e.target.value); setPage(1); }} className={inputCls}>
            <option value="">Tahun</option>
            {entryYears.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">NIS / NISN</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Nama Lengkap</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">JK</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Kelas</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Masuk</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Status</th>
                <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Lengkap</th>
                <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.length === 0 ? (
                <tr>
                  <td colSpan={8}>
                    <EmptyState
                      title="Belum ada data siswa yang cocok"
                      description="Ubah kata kunci pencarian atau filter, atau tambahkan siswa baru ke buku induk."
                      action={
                        canWrite ? (
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            <button type="button" onClick={() => setTemplateImportOpen(true)} className={secondaryBtnCls}>
                              <Upload className="h-4 w-4" />
                              Impor Template
                            </button>
                            <button type="button" onClick={openCreate} className={primaryBtnCls}>
                              <Plus className="h-4 w-4" />
                              Tambah Siswa
                            </button>
                          </div>
                        ) : undefined
                      }
                    />
                  </td>
                </tr>
              ) : (
                paginated.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap tabular-nums">
                      <div className="font-semibold text-navy-900">{s.nis}</div>
                      <div className="text-slate-400">{s.nisn || '—'}</div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-medium text-slate-900">{s.fullName}</div>
                      <div className="text-xs text-slate-500">
                        {s.birthPlace || '—'}{s.birthDate ? `, ${s.birthDate}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{s.gender}</td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                      {classMap.get(s.currentClassId || '') || s.initialClassName || '—'}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap tabular-nums">
                      {s.entryYear || '—'} · {s.enrollmentType === 'pindahan' ? 'Pindahan' : 'Baru'}
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-slate-800 whitespace-nowrap">
                      {s.status}{s.archived ? ' (Arsip)' : ''}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {s.completenessScore ?? 0}%
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button type="button" onClick={() => openDetail(s, true)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900 cursor-pointer" title="Detail">
                          <Eye className="h-4 w-4" />
                        </button>
                        {canWrite && (
                          <button type="button" onClick={() => openDetail(s, false)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900 cursor-pointer" title="Edit">
                            <Pencil className="h-4 w-4" />
                          </button>
                        )}
                        <button type="button" onClick={() => onPrintStudent(s.id)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900 cursor-pointer" title="Cetak Buku Induk">
                          <Printer className="h-4 w-4" />
                        </button>
                        {canWrite && (
                          <button type="button" onClick={() => handleArchiveToggle(s)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900 cursor-pointer" title={s.archived ? 'Pulihkan' : 'Arsipkan'}>
                            {s.archived ? <RotateCcw className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                          </button>
                        )}
                        {isAdmin && (
                          <button type="button" onClick={() => setDeleteTarget(s)} className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 cursor-pointer" title="Hapus Permanen">
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} totalItems={filtered.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
      </div>

      <StudentFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        student={selectedStudent}
        readOnly={readOnlyMode}
        onSaved={() => reloadAll()}
        onPrintStudent={onPrintStudent}
      />

      <StudentTemplateImportModal
        open={templateImportOpen}
        onClose={() => setTemplateImportOpen(false)}
        onImported={() => reloadAll()}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Data Siswa Permanen?"
        message={`Anda akan menghapus "${deleteTarget?.fullName}" (NIS: ${deleteTarget?.nis}) secara permanen. Untuk arsip sejarah sekolah, disarankan menggunakan fitur Arsipkan atau ubah status menjadi Keluar/Pindah.`}
        confirmLabel="Hapus Permanen"
        danger
        busy={busy}
      />
    </div>
  );
}
