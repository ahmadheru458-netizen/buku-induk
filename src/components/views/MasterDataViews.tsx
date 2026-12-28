import React, { useMemo, useState } from 'react';
import { CalendarPlus, Pencil, Plus, RotateCcw, Trash2, Upload } from 'lucide-react';
import { useAppData } from '../../contexts/AppDataContext';
import { useAuth } from '../../contexts/AuthContext';
import {
  buildAcademicYearItems,
  deleteAcademicYear,
  deleteClass,
  deleteTeacher,
  saveAcademicYear,
  saveClass,
  saveTeacher,
  seedDefaultAcademicYears,
  type GeneratedAcademicYearItem,
} from '../../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../../lib/firebase';
import { getAcademicYearPresets } from '../../lib/validation';
import type { AcademicYear, SchoolClass, Teacher } from '../../types/bisd';
import {
  ConfirmDialog,
  EmptyState,
  inputCls,
  labelCls,
  Modal,
  primaryBtnCls,
  secondaryBtnCls,
  SectionHeader,
} from '../ui/Common';
import { TeacherTemplateImportModal } from './TeacherTemplateImportModal';

export function TeachersView() {
  const { teachers, actor, reloadAll, notify } = useAppData();
  const { canWrite, isAdmin } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [templateImportOpen, setTemplateImportOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Teacher | null>(null);
  const [form, setForm] = useState<Partial<Teacher>>({});
  const [saving, setSaving] = useState(false);

  const openModal = (t?: Teacher) => {
    setEditing(t || null);
    setForm(t ? { ...t } : { fullName: '', gender: 'L', status: 'Aktif' });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !form.fullName?.trim()) return;
    setSaving(true);
    try {
      await saveTeacher(
        {
          nip: form.nip,
          nuptk: form.nuptk,
          fullName: form.fullName,
          gender: form.gender === 'P' ? 'P' : 'L',
          subject: form.subject,
          position: form.position,
          phone: form.phone,
          email: form.email,
          status: form.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif',
        },
        actor,
        editing?.id
      );
      notify('success', editing ? 'Data guru diperbarui.' : 'Guru baru ditambahkan.');
      setModalOpen(false);
      await reloadAll();
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!actor || !deleteTarget) return;
    try {
      await deleteTeacher(deleteTarget.id, deleteTarget.fullName, actor);
      notify('success', 'Data guru dihapus.');
      setDeleteTarget(null);
      await reloadAll();
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    }
  };

  return (
    <div>
      <SectionHeader
        title="Guru & PTK"
        description="Kelola data guru dan tenaga kependidikan yang terhubung sebagai wali kelas."
        actions={
          canWrite && (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setTemplateImportOpen(true)} className={secondaryBtnCls}>
                <Upload className="h-4 w-4" />
                Impor Template
              </button>
              <button type="button" onClick={() => openModal()} className={primaryBtnCls}>
                <Plus className="h-4 w-4" />
                Tambah Guru
              </button>
            </div>
          )
        }
      />
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Nama Lengkap</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">NIP / NUPTK</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Mapel / Jabatan</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Telepon</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Status</th>
                {canWrite && <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {teachers.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <EmptyState
                      title="Belum ada data guru"
                      description="Tambahkan guru/PTK secara manual, impor dari template Excel/CSV, atau impor dari Dapodik."
                      action={
                        canWrite ? (
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            <button type="button" onClick={() => setTemplateImportOpen(true)} className={secondaryBtnCls}>
                              <Upload className="h-4 w-4" />
                              Impor Template
                            </button>
                            <button type="button" onClick={() => openModal()} className={primaryBtnCls}>
                              <Plus className="h-4 w-4" />
                              Tambah Guru
                            </button>
                          </div>
                        ) : undefined
                      }
                    />
                  </td>
                </tr>
              ) : teachers.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">{t.fullName}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">{t.nip || t.nuptk || '—'}</td>
                  <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{t.subject || '—'}{t.position ? ` · ${t.position}` : ''}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">{t.phone || '—'}</td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-800 whitespace-nowrap">{t.status}</td>
                  {canWrite && (
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button type="button" onClick={() => openModal(t)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900 cursor-pointer"><Pencil className="h-4 w-4" /></button>
                      {isAdmin && <button type="button" onClick={() => setDeleteTarget(t)} className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"><Trash2 className="h-4 w-4" /></button>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Data Guru' : 'Tambah Guru / PTK'} size="lg">
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2"><label className={labelCls}>Nama Lengkap *</label><input className={inputCls} required value={form.fullName || ''} onChange={(e) => setForm({ ...form, fullName: e.target.value })} /></div>
          <div><label className={labelCls}>NIP</label><input className={inputCls} value={form.nip || ''} onChange={(e) => setForm({ ...form, nip: e.target.value })} /></div>
          <div><label className={labelCls}>NUPTK</label><input className={inputCls} value={form.nuptk || ''} onChange={(e) => setForm({ ...form, nuptk: e.target.value })} /></div>
          <div><label className={labelCls}>Jenis Kelamin</label><select className={inputCls} value={form.gender || 'L'} onChange={(e) => setForm({ ...form, gender: e.target.value as 'L' | 'P' })}><option value="L">Laki-laki</option><option value="P">Perempuan</option></select></div>
          <div><label className={labelCls}>Status</label><select className={inputCls} value={form.status || 'Aktif'} onChange={(e) => setForm({ ...form, status: e.target.value as 'Aktif' | 'Nonaktif' })}><option value="Aktif">Aktif</option><option value="Nonaktif">Nonaktif</option></select></div>
          <div><label className={labelCls}>Mata Pelajaran</label><input className={inputCls} value={form.subject || ''} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></div>
          <div><label className={labelCls}>Jabatan</label><input className={inputCls} value={form.position || ''} onChange={(e) => setForm({ ...form, position: e.target.value })} /></div>
          <div><label className={labelCls}>Telepon</label><input className={inputCls} value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div><label className={labelCls}>Email</label><input type="email" className={inputCls} value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div className="sm:col-span-2 flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnCls}>Batal</button>
            <button type="submit" disabled={saving} className={primaryBtnCls}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        </form>
      </Modal>

      <TeacherTemplateImportModal
        open={templateImportOpen}
        onClose={() => setTemplateImportOpen(false)}
        onImported={() => reloadAll()}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Data Guru?"
        message={`Hapus "${deleteTarget?.fullName}" dari daftar guru?`}
        confirmLabel="Hapus"
        danger
      />
    </div>
  );
}

export function ClassesView() {
  const { classes, teachers, academicYears, students, actor, reloadAll, notify } = useAppData();
  const { canWrite, isAdmin } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SchoolClass | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SchoolClass | null>(null);
  const [form, setForm] = useState<Partial<SchoolClass>>({});
  const [saving, setSaving] = useState(false);
  const [autoYearModalOpen, setAutoYearModalOpen] = useState(false);

  const teacherMap = useMemo(() => new Map(teachers.map((t) => [t.id, t.fullName])), [teachers]);
  const yearMap = useMemo(() => new Map(academicYears.map((y) => [y.id, `${y.name} (${y.semester})`])), [academicYears]);
  const studentCount = useMemo(() => {
    const m = new Map<string, number>();
    students.forEach((s) => {
      if (!s.archived && s.status === 'Aktif' && s.currentClassId) {
        m.set(s.currentClassId, (m.get(s.currentClassId) || 0) + 1);
      }
    });
    return m;
  }, [students]);

  const openModal = (c?: SchoolClass) => {
    setEditing(c || null);
    const defaultYear = academicYears.find((y) => y.isActive)?.id || academicYears[0]?.id || '';
    setForm(c ? { ...c } : { name: '', level: '10', major: '', academicYearId: defaultYear, capacity: 36 });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !form.name?.trim() || !form.academicYearId) return;
    setSaving(true);
    try {
      await saveClass(
        {
          name: form.name,
          level: form.level,
          major: form.major,
          academicYearId: form.academicYearId,
          homeroomTeacherId: form.homeroomTeacherId,
          capacity: Number(form.capacity) || 36,
        },
        actor,
        editing?.id
      );
      notify('success', editing ? 'Data kelas diperbarui.' : 'Kelas baru ditambahkan.');
      setModalOpen(false);
      await reloadAll();
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!actor || !deleteTarget) return;
    try {
      await deleteClass(deleteTarget.id, deleteTarget.name, actor);
      notify('success', 'Kelas dihapus.');
      setDeleteTarget(null);
      await reloadAll();
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    }
  };

  return (
    <div>
      <SectionHeader
        title="Kelas / Rombel"
        description="Kelola rombongan belajar, tingkat, jurusan, wali kelas, dan kapasitas."
        actions={canWrite && <button type="button" onClick={() => openModal()} className={primaryBtnCls}><Plus className="h-4 w-4" />Tambah Kelas</button>}
      />
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Nama Kelas</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Tingkat / Jurusan</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Tahun Pelajaran</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Wali Kelas</th>
                <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Siswa / Kapasitas</th>
                {canWrite && <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {classes.length === 0 ? (
                <tr><td colSpan={6}><EmptyState title="Belum ada kelas" description="Buat tahun pelajaran terlebih dahulu, lalu tambahkan rombongan belajar." /></td></tr>
              ) : classes.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-navy-900 whitespace-nowrap">{c.name}</td>
                  <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{c.level || '—'}{c.major ? ` · ${c.major}` : ''}</td>
                  <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{yearMap.get(c.academicYearId) || '—'}</td>
                  <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{teacherMap.get(c.homeroomTeacherId || '') || 'Belum diatur'}</td>
                  <td className="px-4 py-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">{studentCount.get(c.id) || 0} / {c.capacity}</td>
                  {canWrite && (
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button type="button" onClick={() => openModal(c)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900 cursor-pointer"><Pencil className="h-4 w-4" /></button>
                      {isAdmin && <button type="button" onClick={() => setDeleteTarget(c)} className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"><Trash2 className="h-4 w-4" /></button>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Kelas' : 'Tambah Kelas / Rombel'} size="lg">
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div><label className={labelCls}>Nama Kelas *</label><input className={inputCls} required placeholder="Contoh: X RPL 1" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className={labelCls}>Tingkat</label><input className={inputCls} placeholder="Contoh: 10 / VII / 1" value={form.level || ''} onChange={(e) => setForm({ ...form, level: e.target.value })} /></div>
          <div><label className={labelCls}>Jurusan / Peminatan</label><input className={inputCls} value={form.major || ''} onChange={(e) => setForm({ ...form, major: e.target.value })} /></div>
          <div><label className={labelCls}>Kapasitas</label><input type="number" min={1} max={200} className={inputCls} value={form.capacity ?? 36} onChange={(e) => setForm({ ...form, capacity: Number(e.target.value) })} /></div>
          <div>
            <label className={labelCls}>Tahun Pelajaran *</label>
            <select className={inputCls} required value={form.academicYearId || ''} onChange={(e) => setForm({ ...form, academicYearId: e.target.value })}>
              <option value="">{academicYears.length === 0 ? 'Belum ada tahun pelajaran' : 'Pilih...'}</option>
              {academicYears.map((y) => <option key={y.id} value={y.id}>{y.name} ({y.semester})</option>)}
            </select>
            {academicYears.length === 0 && (
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span>Tambahkan di menu Tahun Pelajaran</span>
                {canWrite && (
                  <button
                    type="button"
                    onClick={() => setAutoYearModalOpen(true)}
                    className="font-semibold text-navy-900 underline hover:text-navy-700 cursor-pointer"
                  >
                    atau buat otomatis
                  </button>
                )}
              </div>
            )}
          </div>
          <div><label className={labelCls}>Wali Kelas</label><select className={inputCls} value={form.homeroomTeacherId || ''} onChange={(e) => setForm({ ...form, homeroomTeacherId: e.target.value })}><option value="">Pilih guru...</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}</select></div>
          <div className="sm:col-span-2 flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnCls}>Batal</button>
            <button type="submit" disabled={saving} className={primaryBtnCls}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        </form>
      </Modal>

      <AutoGenerateYearsModal
        open={autoYearModalOpen}
        onClose={() => setAutoYearModalOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Kelas?"
        message={`Hapus rombongan belajar "${deleteTarget?.name}"?`}
        confirmLabel="Hapus"
        danger
      />
    </div>
  );
}

interface DraftYearRow extends GeneratedAcademicYearItem {
  rowKey: string;
  selected: boolean;
}

function AutoGenerateYearsModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { academicYears, actor, reloadAll, notify } = useAppData();
  const currentYear = new Date().getFullYear();

  const [startYear, setStartYear] = useState(currentYear - 1);
  const [countYears, setCountYears] = useState(3);
  const [semesterMode, setSemesterMode] = useState<'both' | 'Ganjil' | 'Genap'>('both');
  const [overwriteExisting, setOverwriteExisting] = useState(false);
  const [exclusiveActive, setExclusiveActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rows, setRows] = useState<DraftYearRow[]>(() =>
    buildAcademicYearItems({
      startYear: currentYear - 1,
      countYears: 3,
      semesterMode: 'both',
    }).map((item, idx) => ({
      ...item,
      rowKey: `${item.id}_${idx}`,
      selected: true,
    }))
  );

  const existingKeys = useMemo(
    () => new Set(academicYears.map((y) => `${y.name.trim().toLowerCase()}|${y.semester}`)),
    [academicYears]
  );

  const regenerateRows = (
    nextStart = startYear,
    nextCount = countYears,
    nextMode = semesterMode
  ) => {
    const generated = buildAcademicYearItems({
      startYear: nextStart,
      countYears: nextCount,
      semesterMode: nextMode,
    });
    setRows(
      generated.map((item, idx) => ({
        ...item,
        rowKey: `${item.id}_${Date.now()}_${idx}`,
        selected: true,
      }))
    );
  };

  const updateRow = (rowKey: string, patch: Partial<DraftYearRow>) => {
    setRows((prev) =>
      prev.map((row) => {
        if (patch.isActive === true) {
          return row.rowKey === rowKey
            ? { ...row, ...patch, isActive: true }
            : { ...row, isActive: false };
        }
        return row.rowKey === rowKey ? { ...row, ...patch } : row;
      })
    );
  };

  const removeRow = (rowKey: string) => {
    setRows((prev) => prev.filter((row) => row.rowKey !== rowKey));
  };

  const addCustomRow = () => {
    const y = Math.min(2100, Math.max(2000, Number(startYear) || currentYear));
    setRows((prev) => [
      ...prev,
      {
        rowKey: `custom_${Date.now()}_${prev.length}`,
        id: `ay_custom_${Date.now()}_${prev.length}`,
        name: `${y}/${y + 1}`,
        semester: 'Ganjil',
        startDate: `${y}-07-14`,
        endDate: `${y}-12-19`,
        isActive: false,
        selected: true,
      },
    ]);
  };

  const selectedRows = rows.filter((r) => r.selected);
  const existingSelectedCount = selectedRows.filter((r) =>
    existingKeys.has(`${r.name.trim().toLowerCase()}|${r.semester}`)
  ).length;
  const newSelectedCount = selectedRows.length - existingSelectedCount;

  const handleApply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor) return;
    if (selectedRows.length === 0) {
      notify('error', 'Pilih minimal satu baris tahun pelajaran.');
      return;
    }
    const invalid = selectedRows.find((r) => r.name.trim().length < 4);
    if (invalid) {
      notify('error', 'Nama tahun pelajaran minimal 4 karakter (contoh: 2025/2026).');
      return;
    }

    setSaving(true);
    try {
      const payload: GeneratedAcademicYearItem[] = selectedRows.map((r) => ({
        id: r.id,
        name: r.name.trim(),
        semester: r.semester,
        startDate: r.startDate,
        endDate: r.endDate,
        isActive: r.isActive,
      }));
      const res = await seedDefaultAcademicYears(actor, payload, {
        overwriteExisting,
        exclusiveActive,
      });
      await reloadAll();
      if (res.created > 0 || res.updated > 0) {
        notify(
          'success',
          `Tersimpan: ${res.created} baru, ${res.updated} diperbarui${res.skipped > 0 ? `, ${res.skipped} dilewati` : ''}.`
        );
        onClose();
      } else {
        notify(
          'info',
          `Tidak ada perubahan (${res.skipped} sudah ada). Centang "Perbarui data yang sudah ada" jika ingin mengubahnya.`
        );
      }
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Buat & Ubah Tahun Pelajaran Otomatis"
      subtitle="Sesuaikan tahun awal, jumlah tahun, semester, tanggal, dan periode aktif sebelum disimpan."
      size="2xl"
    >
      <form onSubmit={handleApply} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 items-end">
          <div>
            <label className={labelCls}>Tahun Awal</label>
            <input
              type="number"
              min={2000}
              max={2100}
              value={startYear}
              onChange={(e) => {
                const v = Number(e.target.value);
                setStartYear(v);
              }}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Jumlah Tahun</label>
            <input
              type="number"
              min={1}
              max={20}
              value={countYears}
              onChange={(e) => {
                const v = Number(e.target.value);
                setCountYears(v);
              }}
              className={inputCls}
            />
          </div>
          <div>
            <label className={labelCls}>Semester</label>
            <select
              value={semesterMode}
              onChange={(e) => setSemesterMode(e.target.value as 'both' | 'Ganjil' | 'Genap')}
              className={inputCls}
            >
              <option value="both">Ganjil & Genap</option>
              <option value="Ganjil">Hanya Ganjil</option>
              <option value="Genap">Hanya Genap</option>
            </select>
          </div>
          <button
            type="button"
            onClick={() => regenerateRows(startYear, countYears, semesterMode)}
            className={`${secondaryBtnCls} w-full justify-center`}
          >
            <RotateCcw className="h-4 w-4" />
            Terapkan Rentang
          </button>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-2.5 py-2.5 text-center w-8">Pilih</th>
                <th className="px-2.5 py-2.5 text-left font-semibold min-w-[130px]">Tahun Pelajaran</th>
                <th className="px-2.5 py-2.5 text-left font-semibold min-w-[96px]">Semester</th>
                <th className="px-2.5 py-2.5 text-left font-semibold min-w-[135px]">Tanggal Mulai</th>
                <th className="px-2.5 py-2.5 text-left font-semibold min-w-[135px]">Tanggal Selesai</th>
                <th className="px-2.5 py-2.5 text-center font-semibold w-14">Aktif</th>
                <th className="px-2.5 py-2.5 text-left font-semibold whitespace-nowrap">Status</th>
                <th className="px-2.5 py-2.5 text-right w-10">Hapus</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-6 text-center text-slate-500">
                    Daftar kosong. Klik <strong>Terapkan Rentang</strong> atau <strong>Tambah Baris</strong>.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const exists = existingKeys.has(`${row.name.trim().toLowerCase()}|${row.semester}`);
                  return (
                    <tr key={row.rowKey} className={row.selected ? '' : 'opacity-50'}>
                      <td className="px-2.5 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          onChange={(e) => updateRow(row.rowKey, { selected: e.target.checked })}
                          className="rounded border-slate-300"
                        />
                      </td>
                      <td className="px-2.5 py-2">
                        <input
                          type="text"
                          value={row.name}
                          onChange={(e) => updateRow(row.rowKey, { name: e.target.value })}
                          placeholder="2025/2026"
                          className="w-full rounded border border-slate-300 px-2 py-1 text-xs font-medium text-navy-900 tabular-nums focus:border-navy-700 focus:outline-none"
                        />
                      </td>
                      <td className="px-2.5 py-2">
                        <select
                          value={row.semester}
                          onChange={(e) =>
                            updateRow(row.rowKey, { semester: e.target.value as 'Ganjil' | 'Genap' })
                          }
                          className="w-full rounded border border-slate-300 px-2 py-1 text-xs text-slate-800 focus:border-navy-700 focus:outline-none"
                        >
                          <option value="Ganjil">Ganjil</option>
                          <option value="Genap">Genap</option>
                        </select>
                      </td>
                      <td className="px-2.5 py-2">
                        <input
                          type="date"
                          value={row.startDate}
                          onChange={(e) => updateRow(row.rowKey, { startDate: e.target.value })}
                          className="w-full rounded border border-slate-300 px-2 py-1 text-xs tabular-nums focus:border-navy-700 focus:outline-none"
                        />
                      </td>
                      <td className="px-2.5 py-2">
                        <input
                          type="date"
                          value={row.endDate}
                          onChange={(e) => updateRow(row.rowKey, { endDate: e.target.value })}
                          className="w-full rounded border border-slate-300 px-2 py-1 text-xs tabular-nums focus:border-navy-700 focus:outline-none"
                        />
                      </td>
                      <td className="px-2.5 py-2 text-center">
                        <input
                          type="radio"
                          name="auto-active-year"
                          checked={row.isActive}
                          onChange={() => updateRow(row.rowKey, { isActive: true, selected: true })}
                          className="border-slate-300 cursor-pointer"
                        />
                      </td>
                      <td className="px-2.5 py-2 whitespace-nowrap text-slate-600">
                        {exists ? 'Sudah ada' : 'Baru'}
                      </td>
                      <td className="px-2.5 py-2 text-right">
                        <button
                          type="button"
                          onClick={() => removeRow(row.rowKey)}
                          className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-700 cursor-pointer"
                          title="Hapus baris"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={addCustomRow}
            className={secondaryBtnCls}
          >
            <Plus className="h-4 w-4" />
            Tambah Baris
          </button>
          <p className="text-xs text-slate-600">
            Dipilih: <strong>{selectedRows.length}</strong> ({newSelectedCount} baru, {existingSelectedCount} sudah ada)
          </p>
        </div>

        <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-3 text-xs text-slate-700">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={overwriteExisting}
              onChange={(e) => setOverwriteExisting(e.target.checked)}
              className="rounded border-slate-300"
            />
            Perbarui data yang sudah ada jika nama tahun &amp; semester sama
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={exclusiveActive}
              onChange={(e) => setExclusiveActive(e.target.checked)}
              className="rounded border-slate-300"
            />
            Jadikan hanya periode yang ditandai Aktif sebagai tahun pelajaran aktif
          </label>
        </div>

        <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-3">
          <button type="button" onClick={onClose} className={secondaryBtnCls}>
            Batal
          </button>
          <button type="submit" disabled={saving || selectedRows.length === 0} className={primaryBtnCls}>
            {saving ? 'Menyimpan...' : `Simpan ${selectedRows.length} Tahun`}
          </button>
        </div>
      </form>
    </Modal>
  );
}

export function AcademicYearsView() {
  const { academicYears, actor, reloadAll, notify } = useAppData();
  const { canWrite, isAdmin } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [autoModalOpen, setAutoModalOpen] = useState(false);
  const [editing, setEditing] = useState<AcademicYear | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AcademicYear | null>(null);
  const [form, setForm] = useState<Partial<AcademicYear>>({});
  const [saving, setSaving] = useState(false);
  const yearPresets = useMemo(() => getAcademicYearPresets(), []);

  const computeDefaultDates = (name: string, semester: 'Ganjil' | 'Genap') => {
    const match = /^(\d{4})/.exec((name || '').trim());
    if (!match) return { startDate: '', endDate: '' };
    const sy = Number(match[1]);
    return semester === 'Ganjil'
      ? { startDate: `${sy}-07-14`, endDate: `${sy}-12-19` }
      : { startDate: `${sy + 1}-01-05`, endDate: `${sy + 1}-06-19` };
  };

  const openModal = (y?: AcademicYear) => {
    const now = new Date();
    const curYear = now.getFullYear();
    const isGanjil = now.getMonth() + 1 >= 7;
    const startYear = isGanjil ? curYear : curYear - 1;
    const defaultName = `${startYear}/${startYear + 1}`;
    const defaultSemester: 'Ganjil' | 'Genap' = isGanjil ? 'Ganjil' : 'Genap';
    setEditing(y || null);
    setForm(
      y
        ? { ...y }
        : {
            name: defaultName,
            semester: defaultSemester,
            ...computeDefaultDates(defaultName, defaultSemester),
            isActive: academicYears.length === 0,
          }
    );
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !form.name?.trim()) return;
    setSaving(true);
    try {
      await saveAcademicYear(
        {
          name: form.name,
          semester: form.semester === 'Genap' ? 'Genap' : 'Ganjil',
          startDate: form.startDate,
          endDate: form.endDate,
          isActive: Boolean(form.isActive),
        },
        actor,
        editing?.id
      );
      notify('success', editing ? 'Tahun pelajaran diperbarui.' : 'Tahun pelajaran ditambahkan.');
      setModalOpen(false);
      await reloadAll();
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!actor || !deleteTarget) return;
    try {
      await deleteAcademicYear(deleteTarget.id, `${deleteTarget.name} ${deleteTarget.semester}`, actor);
      notify('success', 'Tahun pelajaran dihapus.');
      setDeleteTarget(null);
      await reloadAll();
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    }
  };

  return (
    <div>
      <SectionHeader
        title="Tahun Pelajaran"
        description="Atur periode akademik dan semester aktif sekolah."
        actions={
          canWrite && (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => setAutoModalOpen(true)} className={secondaryBtnCls}>
                <CalendarPlus className="h-4 w-4" />
                Buat Tahun Otomatis
              </button>
              <button type="button" onClick={() => openModal()} className={primaryBtnCls}>
                <Plus className="h-4 w-4" />
                Tambah Tahun
              </button>
            </div>
          )
        }
      />
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Tahun Pelajaran</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Semester</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Periode</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Status</th>
                {canWrite && <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {academicYears.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <EmptyState
                      title="Belum ada tahun pelajaran"
                      description="Tambahkan tahun pelajaran secara manual atau sesuaikan daftar otomatis sesuai kebutuhan sekolah."
                      action={
                        canWrite && (
                          <button type="button" onClick={() => setAutoModalOpen(true)} className={primaryBtnCls}>
                            <CalendarPlus className="h-4 w-4" />
                            Buat Tahun Otomatis
                          </button>
                        )
                      }
                    />
                  </td>
                </tr>
              ) : academicYears.map((y) => (
                <tr key={y.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-semibold text-navy-900 tabular-nums whitespace-nowrap">{y.name}</td>
                  <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{y.semester}</td>
                  <td className="px-4 py-3 text-xs text-slate-600 tabular-nums whitespace-nowrap">{y.startDate || '—'} s.d. {y.endDate || '—'}</td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-800 whitespace-nowrap">{y.isActive ? 'Aktif' : 'Nonaktif'}</td>
                  {canWrite && (
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button type="button" onClick={() => openModal(y)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900 cursor-pointer"><Pencil className="h-4 w-4" /></button>
                      {isAdmin && <button type="button" onClick={() => setDeleteTarget(y)} className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700 cursor-pointer"><Trash2 className="h-4 w-4" /></button>}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <AutoGenerateYearsModal
        open={autoModalOpen}
        onClose={() => setAutoModalOpen(false)}
      />

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Tahun Pelajaran' : 'Tambah Tahun Pelajaran'} size="md">
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className={labelCls}>Pilih Cepat Saran Tahun</label>
            <select
              className={inputCls}
              value={yearPresets.includes(form.name || '') ? form.name || '' : ''}
              onChange={(e) => {
                const chosen = e.target.value;
                if (!chosen) return;
                const sem: 'Ganjil' | 'Genap' = form.semester === 'Genap' ? 'Genap' : 'Ganjil';
                setForm({
                  ...form,
                  name: chosen,
                  ...(editing ? {} : computeDefaultDates(chosen, sem)),
                });
              }}
            >
              <option value="">-- Pilih saran ({yearPresets[0]} s.d. {yearPresets[yearPresets.length - 1]}) --</option>
              {yearPresets.map((preset) => (
                <option key={preset} value={preset}>{preset}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={labelCls}>Tahun Pelajaran * (bisa ketik manual bebas)</label>
            <input
              list="academic-year-presets"
              className={inputCls}
              required
              placeholder={`Contoh: ${new Date().getFullYear()}/${new Date().getFullYear() + 1}`}
              value={form.name || ''}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <datalist id="academic-year-presets">
              {yearPresets.map((preset) => (
                <option key={preset} value={preset} />
              ))}
            </datalist>
          </div>
          <div>
            <label className={labelCls}>Semester</label>
            <select
              className={inputCls}
              value={form.semester || 'Ganjil'}
              onChange={(e) => {
                const nextSem = e.target.value as 'Ganjil' | 'Genap';
                setForm({
                  ...form,
                  semester: nextSem,
                  ...(editing ? {} : computeDefaultDates(form.name || '', nextSem)),
                });
              }}
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className={labelCls}>Tanggal Mulai</label><input type="date" className={inputCls} value={form.startDate || ''} onChange={(e) => setForm({ ...form, startDate: e.target.value })} /></div>
            <div><label className={labelCls}>Tanggal Selesai</label><input type="date" className={inputCls} value={form.endDate || ''} onChange={(e) => setForm({ ...form, endDate: e.target.value })} /></div>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input type="checkbox" checked={Boolean(form.isActive)} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="rounded border-slate-300" />
            Jadikan periode aktif
          </label>
          <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnCls}>Batal</button>
            <button type="submit" disabled={saving} className={primaryBtnCls}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Hapus Tahun Pelajaran?"
        message={`Hapus periode "${deleteTarget?.name} (${deleteTarget?.semester})"?`}
        confirmLabel="Hapus"
        danger
      />
    </div>
  );
}
