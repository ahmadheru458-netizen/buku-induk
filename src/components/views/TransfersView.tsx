import React, { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useAppData } from '../../contexts/AppDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { recordTransfer } from '../../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../../lib/firebase';
import { formatDateId } from '../../lib/validation';
import {
  EmptyState,
  inputCls,
  labelCls,
  Modal,
  primaryBtnCls,
  secondaryBtnCls,
  SectionHeader,
} from '../ui/Common';

export function TransfersView() {
  const { students, transfers, actor, reloadAll, notify } = useAppData();
  const { canWrite } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    studentId: '',
    type: 'Keluar' as 'Masuk' | 'Keluar',
    schoolName: '',
    npsn: '',
    transferDate: new Date().toISOString().slice(0, 10),
    letterNumber: '',
    reason: '',
    notes: '',
  });

  const studentMap = useMemo(() => new Map(students.map((s) => [s.id, s])), [students]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor) return;
    const stu = studentMap.get(form.studentId);
    if (!stu) {
      notify('error', 'Pilih siswa terlebih dahulu.');
      return;
    }
    setSaving(true);
    try {
      await recordTransfer(
        {
          student: stu,
          type: form.type,
          schoolName: form.schoolName,
          npsn: form.npsn,
          transferDate: form.transferDate,
          letterNumber: form.letterNumber,
          reason: form.reason,
          notes: form.notes,
        },
        actor
      );
      notify('success', `Mutasi ${form.type} untuk ${stu.fullName} berhasil dicatat.`);
      setModalOpen(false);
      setForm({
        studentId: '',
        type: 'Keluar',
        schoolName: '',
        npsn: '',
        transferDate: new Date().toISOString().slice(0, 10),
        letterNumber: '',
        reason: '',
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
        title="Mutasi Siswa"
        description="Pencatatan mutasi masuk dan mutasi keluar lengkap dengan NPSN, nomor surat, alasan, dan riwayat permanen."
        actions={canWrite && <button type="button" onClick={() => setModalOpen(true)} className={primaryBtnCls}><Plus className="h-4 w-4" />Catat Mutasi</button>}
      />

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Tanggal</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Jenis</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Siswa / NIS</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Sekolah Asal / Tujuan</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">No. Surat</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Alasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transfers.length === 0 ? (
                <tr><td colSpan={6}><EmptyState title="Belum ada catatan mutasi" description="Catat mutasi masuk atau keluar siswa. Data siswa pindah tetap tersimpan dalam arsip sekolah." /></td></tr>
              ) : transfers.map((t) => {
                const stu = studentMap.get(t.studentId);
                return (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 text-xs text-slate-600 whitespace-nowrap tabular-nums">{formatDateId(t.transferDate)}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-navy-900 whitespace-nowrap">Mutasi {t.type}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-medium text-slate-900">{stu?.fullName || 'Siswa'}</p>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">{stu?.nis || t.studentId}</p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="text-slate-800">{t.schoolName}</p>
                      {t.npsn && <p className="text-xs text-slate-500 font-mono tabular-nums">NPSN {t.npsn}</p>}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700 font-mono whitespace-nowrap">{t.letterNumber || '—'}</td>
                    <td className="px-4 py-3 text-xs text-slate-600 max-w-xs truncate">{t.reason || '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Catat Mutasi Siswa" size="lg">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className={labelCls}>Pilih Siswa *</label>
            <select required value={form.studentId} onChange={(e) => setForm({ ...form, studentId: e.target.value })} className={inputCls}>
              <option value="">Pilih siswa...</option>
              {students.map((s) => <option key={s.id} value={s.id}>{s.nis} — {s.fullName} ({s.status})</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Jenis Mutasi *</label>
            <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as 'Masuk' | 'Keluar' })} className={inputCls}>
              <option value="Keluar">Mutasi Keluar</option>
              <option value="Masuk">Mutasi Masuk</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Tanggal Mutasi *</label>
            <input type="date" required value={form.transferDate} onChange={(e) => setForm({ ...form, transferDate: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Sekolah {form.type === 'Masuk' ? 'Asal' : 'Tujuan'} *</label>
            <input required value={form.schoolName} onChange={(e) => setForm({ ...form, schoolName: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>NPSN Sekolah</label>
            <input value={form.npsn} onChange={(e) => setForm({ ...form, npsn: e.target.value })} className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Nomor Surat Mutasi</label>
            <input value={form.letterNumber} onChange={(e) => setForm({ ...form, letterNumber: e.target.value })} className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Alasan Mutasi</label>
            <textarea rows={2} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} className={inputCls} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button type="button" onClick={() => setModalOpen(false)} className={secondaryBtnCls}>Batal</button>
            <button type="submit" disabled={saving} className={primaryBtnCls}>{saving ? 'Menyimpan...' : 'Simpan Mutasi'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
