import React, { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { useAppData } from '../../contexts/AppDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { processMassPromotion } from '../../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../../lib/firebase';
import {
  ConfirmDialog,
  EmptyState,
  inputCls,
  labelCls,
  primaryBtnCls,
  SectionHeader,
} from '../ui/Common';

export function PromotionsView() {
  const { students, classes, academicYears, enrollments, actor, reloadAll, notify } = useAppData();
  const { canWrite } = useAuth();

  const [sourceClassId, setSourceClassId] = useState('');
  const [targetYearId, setTargetYearId] = useState('');
  const [targetClassId, setTargetClassId] = useState('');
  const [decisions, setDecisions] = useState<Record<string, 'Naik' | 'Tinggal'>>({});
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [lastResult, setLastResult] = useState<{ success: number; skipped: number; errors: string[] } | null>(null);

  const sourceStudents = useMemo(() => {
    if (!sourceClassId) return [];
    return students.filter(
      (s) => !s.archived && s.status === 'Aktif' && s.currentClassId === sourceClassId
    );
  }, [students, sourceClassId]);

  const activeRows = useMemo(() => {
    return sourceStudents.filter((s) => selected[s.id] !== false);
  }, [sourceStudents, selected]);

  const sourceClass = classes.find((c) => c.id === sourceClassId);
  const targetClass = classes.find((c) => c.id === targetClassId);
  const targetYear = academicYears.find((y) => y.id === targetYearId);

  const canSubmit = canWrite && sourceClass && targetClass && targetYear && activeRows.length > 0;

  const handleConfirm = async () => {
    if (!actor || !targetClass || !targetYear) return;
    setProcessing(true);
    try {
      const payload = activeRows.map((student) => {
        const activeEnr = enrollments.find((e) => e.studentId === student.id && e.status === 'Aktif');
        return {
          student,
          decision: decisions[student.id] || 'Naik',
          targetClass,
          targetYear,
          fromClassName: sourceClass?.name,
          activeEnrollmentId: activeEnr?.id,
        };
      });
      const res = await processMassPromotion(payload, actor);
      setLastResult(res);
      setConfirmOpen(false);
      if (res.success > 0) {
        notify('success', `${res.success} siswa berhasil diproses kenaikan kelasnya.`);
      } else {
        notify('info', `Tidak ada siswa yang diproses (${res.skipped} dilewati).`);
      }
      await reloadAll();
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div>
      <SectionHeader
        title="Kenaikan Kelas (Massal)"
        description="Proses kenaikan atau tinggal kelas massal dengan pratinjau dan pencegahan duplikasi kelas aktif di periode yang sama."
      />

      {!canWrite && (
        <div className="mb-5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          Akun Anda hanya memiliki akses baca. Proses kenaikan kelas memerlukan hak Administrator atau Operator.
        </div>
      )}

      <div className="mb-5 grid grid-cols-1 md:grid-cols-3 gap-4 rounded-xl border border-slate-200 bg-white p-5">
        <div>
          <label className={labelCls}>Kelas Asal</label>
          <select value={sourceClassId} onChange={(e) => { setSourceClassId(e.target.value); setLastResult(null); }} className={inputCls}>
            <option value="">Pilih kelas asal...</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls}>Tahun Pelajaran Tujuan</label>
          <select value={targetYearId} onChange={(e) => setTargetYearId(e.target.value)} className={inputCls}>
            <option value="">{academicYears.length === 0 ? 'Belum ada tahun pelajaran' : 'Pilih tahun tujuan...'}</option>
            {academicYears.map((y) => <option key={y.id} value={y.id}>{y.name} ({y.semester})</option>)}
          </select>
          {academicYears.length === 0 && (
            <p className="mt-1 text-xs text-slate-500">Belum ada tahun pelajaran — buat di menu Tahun Pelajaran.</p>
          )}
        </div>
        <div>
          <label className={labelCls}>Kelas Tujuan</label>
          <select value={targetClassId} onChange={(e) => setTargetClassId(e.target.value)} className={inputCls}>
            <option value="">Pilih kelas tujuan...</option>
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
      </div>

      {lastResult && (
        <div className="mb-5 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-sm text-emerald-900">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="h-4 w-4" />
            Hasil Proses: {lastResult.success} berhasil · {lastResult.skipped} dilewati
          </div>
          {lastResult.errors.length > 0 && (
            <ul className="mt-2 list-disc pl-5 text-xs text-slate-700 space-y-0.5">
              {lastResult.errors.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          )}
        </div>
      )}

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 text-left font-semibold w-10">Pilih</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">NIS</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Nama Siswa</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Keputusan</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Pratinjau Tujuan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!sourceClassId ? (
                <tr><td colSpan={5}><EmptyState title="Pilih kelas asal" description="Pilih kelas asal untuk menampilkan daftar siswa aktif yang siap diproses." /></td></tr>
              ) : sourceStudents.length === 0 ? (
                <tr><td colSpan={5}><EmptyState title="Tidak ada siswa aktif" description="Kelas yang dipilih belum memiliki siswa berstatus Aktif." /></td></tr>
              ) : (
                sourceStudents.map((s) => {
                  const isChecked = selected[s.id] !== false;
                  const decision = decisions[s.id] || 'Naik';
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => setSelected({ ...selected, [s.id]: e.target.checked })}
                          className="rounded border-slate-300"
                        />
                      </td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-700">{s.nis}</td>
                      <td className="px-4 py-3 font-medium text-slate-900">{s.fullName}</td>
                      <td className="px-4 py-3">
                        <select
                          value={decision}
                          onChange={(e) => setDecisions({ ...decisions, [s.id]: e.target.value as 'Naik' | 'Tinggal' })}
                          className={`${inputCls} w-36 py-1.5`}
                        >
                          <option value="Naik">Naik Kelas</option>
                          <option value="Tinggal">Tinggal Kelas</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {isChecked && targetClass && targetYear
                          ? `${sourceClass?.name} → ${targetClass.name} (${targetYear.name} ${targetYear.semester})`
                          : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {sourceStudents.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 px-5 py-4 bg-slate-50/60">
            <p className="text-sm text-slate-600 tabular-nums">
              {activeRows.length} siswa dipilih untuk diproses
            </p>
            <button type="button" disabled={!canSubmit} onClick={() => setConfirmOpen(true)} className={primaryBtnCls}>
              Pratinjau & Konfirmasi
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleConfirm}
        title="Konfirmasi Kenaikan Kelas Massal"
        message={`Sebanyak ${activeRows.length} siswa dari kelas ${sourceClass?.name} akan dipindahkan ke ${targetClass?.name} pada tahun pelajaran ${targetYear?.name} (${targetYear?.semester}). Riwayat kelas sebelumnya tetap tersimpan kronologis.`}
        confirmLabel="Proses Sekarang"
        busy={processing}
      />
    </div>
  );
}
