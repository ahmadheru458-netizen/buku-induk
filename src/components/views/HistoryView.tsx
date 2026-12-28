import React, { useMemo, useState } from 'react';
import { Printer, Search } from 'lucide-react';
import { useAppData } from '../../contexts/AppDataContext';
import { formatDateId } from '../../lib/validation';
import { EmptyState, inputCls, secondaryBtnCls, SectionHeader } from '../ui/Common';

export function HistoryView({ onPrintStudent }: { onPrintStudent: (studentId: string) => void }) {
  const { students, enrollments, transfers, graduations, classes, academicYears } = useAppData();
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');

  const classMap = useMemo(() => new Map(classes.map((c) => [c.id, c.name])), [classes]);
  const yearMap = useMemo(() => new Map(academicYears.map((y) => [y.id, `${y.name} (${y.semester})`])), [academicYears]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (!q) return true;
      return `${s.nis} ${s.nisn || ''} ${s.fullName}`.toLowerCase().includes(q);
    });
  }, [students, search]);

  const activeStudent = useMemo(
    () => students.find((s) => s.id === selectedId) || filteredStudents[0] || null,
    [students, selectedId, filteredStudents]
  );

  const timeline = useMemo(() => {
    if (!activeStudent) return [];
    const items: Array<{ date: string; kind: string; title: string; detail: string }> = [];

    enrollments
      .filter((e) => e.studentId === activeStudent.id)
      .forEach((e) => {
        items.push({
          date: e.startDate || '',
          kind: 'Penempatan Kelas',
          title: `${e.className || classMap.get(e.classId) || e.classId} · ${e.status}`,
          detail: `${e.academicYearName || yearMap.get(e.academicYearId) || ''}${e.notes ? ` — ${e.notes}` : ''}`,
        });
      });

    transfers
      .filter((t) => t.studentId === activeStudent.id)
      .forEach((t) => {
        items.push({
          date: t.transferDate || '',
          kind: `Mutasi ${t.type}`,
          title: t.schoolName,
          detail: `${t.letterNumber ? `Surat: ${t.letterNumber} · ` : ''}${t.reason || ''}`,
        });
      });

    graduations
      .filter((g) => g.studentId === activeStudent.id)
      .forEach((g) => {
        items.push({
          date: g.graduationDate || '',
          kind: 'Kelulusan',
          title: `Lulus Tahun ${g.graduationYear}`,
          detail: `Ijazah: ${g.certificateNumber || '—'} · SKL: ${g.sklNumber || '—'}${g.nextInstitution ? ` · Lanjut: ${g.nextInstitution}` : ''}`,
        });
      });

    return items.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
  }, [activeStudent, enrollments, transfers, graduations, classMap, yearMap]);

  return (
    <div>
      <SectionHeader
        title="Riwayat Pendidikan"
        description="Jejak kronologis penempatan kelas, kenaikan/tinggal kelas, mutasi, hingga kelulusan siswa."
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 rounded-xl border border-slate-200 bg-white p-4">
          <div className="relative mb-3">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari siswa..."
              className={`${inputCls} pl-9`}
            />
          </div>
          <div className="max-h-[520px] overflow-y-auto divide-y divide-slate-100">
            {filteredStudents.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">Siswa tidak ditemukan.</p>
            ) : (
              filteredStudents.map((s) => {
                const selected = activeStudent?.id === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setSelectedId(s.id)}
                    className={`w-full px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      selected ? 'bg-navy-50 text-navy-900' : 'hover:bg-slate-50 text-slate-800'
                    }`}
                  >
                    <p className="text-sm font-medium truncate">{s.fullName}</p>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      {s.nis} · {s.status}
                    </p>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-8 rounded-xl border border-slate-200 bg-white p-6">
          {!activeStudent ? (
            <EmptyState title="Pilih siswa" description="Pilih salah satu siswa dari daftar untuk melihat riwayat pendidikan kronologisnya." />
          ) : (
            <>
              <div className="mb-6 flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-navy-900">{activeStudent.fullName}</h2>
                  <p className="mt-0.5 text-xs text-slate-500 font-mono tabular-nums">
                    NIS {activeStudent.nis}{activeStudent.nisn ? ` · NISN ${activeStudent.nisn}` : ''} · Status: {activeStudent.status}
                  </p>
                </div>
                <button type="button" onClick={() => onPrintStudent(activeStudent.id)} className={secondaryBtnCls}>
                  <Printer className="h-4 w-4" />
                  Cetak Buku Induk
                </button>
              </div>

              {timeline.length === 0 ? (
                <p className="py-10 text-center text-sm text-slate-500">Belum ada riwayat penempatan kelas, mutasi, atau kelulusan tercatat untuk siswa ini.</p>
              ) : (
                <ol className="relative border-l border-slate-200 ml-2 space-y-5 pl-6">
                  {timeline.map((item, idx) => (
                    <li key={idx} className="relative">
                      <span className="absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full bg-navy-900 ring-4 ring-white" />
                      <p className="text-xs text-slate-500">
                        {formatDateId(item.date)} · {item.kind}
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-navy-900">{item.title}</p>
                      {item.detail && <p className="mt-0.5 text-xs text-slate-600 leading-relaxed">{item.detail}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
