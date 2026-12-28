import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useAppData } from '../../contexts/AppDataContext';
import { useAuth } from '../../contexts/AuthContext';
import {
  deleteAcademicYear,
  deleteClass,
  deleteTeacher,
  saveAcademicYear,
  saveClass,
  saveTeacher,
} from '../../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../../lib/firebase';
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

export function TeachersView() {
  const { teachers, actor, reloadAll, notify } = useAppData();
  const { canWrite, isAdmin } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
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
        actions={canWrite && <button type="button" onClick={() => openModal()} className={primaryBtnCls}><Plus className="h-4 w-4" />Tambah Guru</button>}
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
                <tr><td colSpan={6}><EmptyState title="Belum ada data guru" description="Tambahkan guru/PTK secara manual atau impor dari Dapodik." /></td></tr>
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
          <div><label className={labelCls}>Tahun Pelajaran *</label><select className={inputCls} required value={form.academicYearId || ''} onChange={(e) => setForm({ ...form, academicYearId: e.target.value })}><option value="">Pilih...</option>{academicYears.map((y) => <option key={y.id} value={y.id}>{y.name} ({y.semester})</option>)}</select></div>
          <div><label className={labelCls}>Wali Kelas</label><select className={inputCls} value={form.homeroomTeacherId || ''} onChange={(e) => setForm({ ...form, homeroomTeacherId: e.target.value })}><option value="">Pilih guru...</option>{teachers.map((t) => <option key={t.id} value={t.id}>{t.fullName}</option>)}</select></div>
          <div className="sm:col-span-2 flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnCls}>Batal</button>
            <button type="submit" disabled={saving} className={primaryBtnCls}>{saving ? 'Menyimpan...' : 'Simpan'}</button>
          </div>
        </form>
      </Modal>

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

export function AcademicYearsView() {
  const { academicYears, actor, reloadAll, notify } = useAppData();
  const { canWrite, isAdmin } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AcademicYear | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AcademicYear | null>(null);
  const [form, setForm] = useState<Partial<AcademicYear>>({});
  const [saving, setSaving] = useState(false);

  const openModal = (y?: AcademicYear) => {
    setEditing(y || null);
    setForm(y ? { ...y } : { name: '2025/2026', semester: 'Ganjil', isActive: false });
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
        actions={canWrite && <button type="button" onClick={() => openModal()} className={primaryBtnCls}><Plus className="h-4 w-4" />Tambah Tahun</button>}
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
                <tr><td colSpan={5}><EmptyState title="Belum ada tahun pelajaran" description="Tambahkan tahun pelajaran seperti 2025/2026 semester Ganjil." /></td></tr>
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

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Tahun Pelajaran' : 'Tambah Tahun Pelajaran'} size="md">
        <form onSubmit={handleSave} className="space-y-4">
          <div><label className={labelCls}>Tahun Pelajaran *</label><input className={inputCls} required placeholder="Contoh: 2025/2026" value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className={labelCls}>Semester</label><select className={inputCls} value={form.semester || 'Ganjil'} onChange={(e) => setForm({ ...form, semester: e.target.value as 'Ganjil' | 'Genap' })}><option value="Ganjil">Ganjil</option><option value="Genap">Genap</option></select></div>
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
