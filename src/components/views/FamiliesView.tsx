import React, { useMemo, useState } from 'react';
import { Pencil, Search } from 'lucide-react';
import { useAppData } from '../../contexts/AppDataContext';
import { useAuth } from '../../contexts/AuthContext';
import type { Student } from '../../types/bisd';
import { EmptyState, inputCls, Pagination, SectionHeader } from '../ui/Common';
import { StudentFormModal } from './StudentFormModal';

const PAGE_SIZE = 12;

export function FamiliesView({ onPrintStudent }: { onPrintStudent: (studentId: string) => void }) {
  const { students, families, classes, reloadAll } = useAppData();
  const { canReadPII, canWrite } = useAuth();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);

  const familyMap = useMemo(() => new Map(families.map((f) => [f.studentId, f])), [families]);
  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c.name])), [classes]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => !s.archived)
      .map((s) => ({ student: s, family: familyMap.get(s.id) }))
      .filter(({ student, family }) => {
        if (!q) return true;
        const hay = `${student.fullName} ${student.nis} ${family?.fatherName || ''} ${family?.motherName || ''} ${family?.guardianName || ''} ${family?.fatherPhone || ''} ${family?.motherPhone || ''}`.toLowerCase();
        return hay.includes(q);
      });
  }, [students, familyMap, search]);

  const paginated = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  if (!canReadPII) {
    return (
      <div>
        <SectionHeader title="Orang Tua / Wali" description="Direktori data ayah, ibu, dan wali siswa." />
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
          Data pribadi orang tua/wali dibatasi untuk Administrator, Operator, dan Kepala Sekolah.
        </div>
      </div>
    );
  }

  return (
    <div>
      <SectionHeader
        title="Orang Tua / Wali"
        description="Direktori terhubung dengan data induk siswa. Klik Edit untuk memperbarui tab Ayah/Ibu atau Wali."
      />

      <div className="mb-4 rounded-xl border border-slate-200 bg-white p-4">
        <div className="relative max-w-md">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Cari nama siswa, ayah, ibu, wali, atau nomor telepon..."
            className={`${inputCls} pl-9`}
          />
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Siswa / Kelas</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Ayah Kandung</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Ibu Kandung</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Wali</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Kontak</th>
                {canWrite && <th className="px-4 py-3 text-right font-semibold whitespace-nowrap">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {paginated.length === 0 ? (
                <tr><td colSpan={6}><EmptyState title="Belum ada data keluarga" description="Tambahkan siswa dan lengkapi tab Ayah/Ibu & Wali pada formulir buku induk." /></td></tr>
              ) : (
                paginated.map(({ student, family }) => (
                  <tr key={student.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-medium text-slate-900">{student.fullName}</p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        {student.nis} · {classMap.get(student.currentClassId || '') || student.initialClassName || '—'}
                      </p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="text-slate-800">{family?.fatherName || '—'}</p>
                      <p className="text-xs text-slate-500">{family?.fatherOccupation || '—'}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="text-slate-800">{family?.motherName || '—'}</p>
                      <p className="text-xs text-slate-500">{family?.motherOccupation || '—'}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="text-slate-800">{family?.guardianName || '—'}</p>
                      <p className="text-xs text-slate-500">{family?.guardianRelation || ''}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-600 font-mono tabular-nums whitespace-nowrap">
                      {family?.fatherPhone || family?.motherPhone || family?.guardianPhone || '—'}
                    </td>
                    {canWrite && (
                      <td className="px-4 py-3 text-right">
                        <button type="button" onClick={() => setEditingStudent(student)} className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy-900 cursor-pointer" title="Edit Keluarga">
                          <Pencil className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination page={page} totalItems={rows.length} pageSize={PAGE_SIZE} onPageChange={setPage} />
      </div>

      <StudentFormModal
        open={Boolean(editingStudent)}
        onClose={() => setEditingStudent(null)}
        student={editingStudent}
        onSaved={() => reloadAll()}
        onPrintStudent={onPrintStudent}
      />
    </div>
  );
}
