import React, { useMemo, useState } from 'react';
import { GraduationCap, Printer, Search } from 'lucide-react';
import { useAppData } from '../../contexts/AppDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { recordGraduation } from '../../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../../lib/firebase';
import { formatDateId, getYearFilterOptions } from '../../lib/validation';
import {
  EmptyState,
  inputCls,
  labelCls,
  Modal,
  Pagination,
  primaryBtnCls,
  secondaryBtnCls,
  SectionHeader,
} from '../ui/Common';

export function GraduationsView() {
  const { students, graduations, classes, actor, reloadAll, notify } = useAppData();
  const { canWrite } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    studentId: '',
    graduationYear: new Date().getFullYear().toString(),
    graduationDate: new Date().toISOString().slice(0, 10),
    certificateNumber: '',
    sklNumber: '',
    nextInstitution: '',
    notes: '',
  });

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);
  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c.name])), [classes]);
  const activeStudents = useMemo(() => students.filter((s) => !s.archived && s.status === 'Aktif'), [students]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor) return;
    const stu = studentMap.get(form.studentId);
    if (!stu) {
      notify('error', 'Pilih siswa yang akan diluluskan.');
      return;
    }
    setSaving(true);
    try {
      await recordGraduation(
        {
          student: stu,
          graduationYear: form.graduationYear,
          graduationDate: form.graduationDate,
          certificateNumber: form.certificateNumber,
          sklNumber: form.sklNumber,
          nextInstitution: form.nextInstitution,
          notes: form.notes,
        },
        actor
      );
      notify('success', `${stu.fullName} resmi dicatat lulus dan masuk daftar alumni.`);
      setModalOpen(false);
      setForm({
        studentId: '',
        graduationYear: new Date().getFullYear().toString(),
        graduationDate: new Date().toISOString().slice(0, 10),
        certificateNumber: '',
        sklNumber: '',
        nextInstitution: '',
        notes: '',
      });
      await reloadAll();
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <SectionHeader
        title="Kelulusan"
        description="Catat tahun kelulusan, tanggal, nomor ijazah, dan nomor SKL. Seluruh data siswa lulus tetap tersimpan abadi."
        actions={canWrite && <button type="button" onClick={() => setModalOpen(true)} className={primaryBtnCls}><GraduationCap className="h-4 w-4" />Catat Kelulusan</button>}
      />

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Siswa / NIS</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Tahun / Tanggal</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">No. Ijazah</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">No. SKL</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Tujuan Lanjut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {graduations.length === 0 ? (
                <tr><td colSpan={5}><EmptyState title="Belum ada data kelulusan" description="Klik Catat Kelulusan untuk meluluskan siswa dan menerbitkan catatan alumni." /></td></tr>
              ) : graduations.map((g) => {
                const stu = studentMap.get(g.studentId);
                return (
                  <tr key={g.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-medium text-slate-900">{stu?.fullName || 'Siswa'}</p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">{stu?.nis || g.studentId} · {classMap.get(stu?.currentClassId || '') || ''}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap tabular-nums">
                      <p className="font-semibold text-navy-900">{g.graduationYear}</p>
                      <p className="text-slate-500">{formatDateId(g.graduationDate)}</p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">{g.certificateNumber || '—'}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">{g.sklNumber || '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">{g.nextInstitution || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Catat Kelulusan Siswa" size="lg">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={labelCls}>Pilih Siswa Aktif *</label>
            <select required value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} className={inputCls}>
              <option value="">Pilih siswa...</option>
              {activeStudents.map((s) => <option key={s.id} value={s.id}>{s.nis} — {s.fullName}</option>)}
            </select>
          </div>
          <div><label className={labelCls}>Tahun Lulus *</label><input required value={form.graduationYear} onChange={(e) => setForm({ ...form, graduationYear: e.target.value })} className={inputCls} /></div>
          <div><label className={labelCls}>Tanggal Lulus</label><input type="date" value={form.graduationDate} onChange={(e) => setForm({ ...form, graduationDate: e.target.value })} className={inputCls} /></div>
          <div><label className={labelCls}>Nomor Ijazah</label><input value={form.certificateNumber} onChange={(e) => setForm({ ...form, certificateNumber: e.target.value })} className={inputCls} /></div>
          <div><label className={labelCls}>Nomor SKL</label><input value={form.sklNumber} onChange={(e) => setForm({ ...form, sklNumber: e.target.value })} className={inputCls} /></div>
          <div className="sm:col-span-2"><label className={labelCls}>Instansi / Sekolah Lanjutan</label><input value={form.nextInstitution} onChange={(e) => setForm({ ...form, nextInstitution: e.target.value })} className={inputCls} /></div>
          <div className="sm:col-span-2"><label className={labelCls}>Catatan</label><textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className={inputCls} /></div>
          <div className="sm:col-span-2 flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnCls}>Batal</button>
            <button type="submit" disabled={saving} className={primaryBtnCls}>{saving ? 'Menyimpan...' : 'Simpan Kelulusan'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function AlumniView({ onPrintStudent }: { onPrintStudent: (studentId: string) => void }) {
  const { students, graduations, academicYears } = useAppData();
  const [search, setSearch] = useState('');
  const [filterYear, setFilterYear] = useState('');
  const [page, setPage] = useState(1);

  const gradMap = useMemo(() => new Map(graduations.map((g) => [g.studentId, g])), [graduations]);
  const years = useMemo(() => {
    const fromAcademic = academicYears.flatMap((y) => (y.name || '').split('/'));
    return getYearFilterOptions([...graduations.map((g) => g.graduationYear), ...fromAcademic]);
  }, [graduations, academicYears]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => s.status === 'Lulus')
      .map((s) => ({ student: s, grad: gradMap.get(s.id) }))
      .filter(({ student, grad }) => {
        if (filterYear && grad?.graduationYear !== filterYear) return false;
        if (q) {
          const hay = `${student.fullName} ${student.nis} ${student.nisn || ''} ${grad?.certificateNumber || ''} ${grad?.nextInstitution || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      });
  }, [students, gradMap, search, filterYear]);

  const paginated = rows.slice((page - 1) * 12, page * 12);

  return (
    <div>
      <SectionHeader
        title="Alumni"
        description="Direktori siswa yang telah lulus beserta informasi nomor ijazah dan tujuan lanjutan."
      />
      <div className="mb-4 flex flex-wrap gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input type="text" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Cari alumni, NIS, ijazah..." className={`${inputCls} pl-9`} />
        </div>
        <select value={filterYear} onChange={(e) => { setFilterYear(e.target.value); setPage(1); }} className={`${inputCls} w-auto min-w-[160px]`}>
          <option value="">Semua Tahun Lulus</option>
          {years.map((y) => <option key={y} value={y}>Angkatan {y}</option>)}
        </select>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">NIS / NISN</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Nama Alumni</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Tahun Lulus</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">No. Ijazah</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Kontak</th>
                <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Buku Induk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.length === 0 ? (
                <tr><td colSpan={6}><EmptyState title="Belum ada alumni" description="Siswa yang diproses pada menu Kelulusan otomatis tampil di sini." /></td></tr>
              ) : paginated.map(({ student, grad }) => (
                <tr key={student.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">{student.nis} · {student.nisn || '—'}</td>
                  <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">{student.fullName}</td>
                  <td className="px-4 py-3 font-mono text-xs text-navy-900 tabular-nums whitespace-nowrap">{grad?.graduationYear || '—'}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-700 whitespace-nowrap">{grad?.certificateNumber || '—'}</td>
                  <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">{student.phone || student.email || '—'}</td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => onPrintStudent(student.id)} className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium text-navy-900 hover:bg-navy-50 cursor-pointer">
                      <Printer className="h-3.5 w-3.5" />Cetak
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Pagination page={page} totalItems={rows.length} pageSize={12} onPageChange={setPage} />
      </div>
    </div>
  );
}
