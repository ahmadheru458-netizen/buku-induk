import React, { useEffect, useState } from 'react';
import {
  Download,
  FileCode2,
  FolderArchive,
  Save,
  Trash2,
  Upload,
  UserPlus,
} from 'lucide-react';
import { useAppData } from '../../contexts/AppDataContext';
import { useAuth } from '../../contexts/AuthContext';
import {
  createUserInvite,
  deleteInvite,
  exportAllDataSnapshot,
  fetchUsersAndInvites,
  logActivity,
  saveAcademicYear,
  saveClass,
  saveSchool,
  saveStudentFull,
  saveTeacher,
  updateUserRoleStatus,
} from '../../lib/firestoreService';
import { formatFriendlyFirebaseError, FIREBASE_META } from '../../lib/firebase';
import { formatTimestampId } from '../../lib/validation';
import {
  downloadCanvasStandaloneHtml,
  downloadPhpMysqlZip,
} from '../../utils/exportBundles';
import {
  ROLE_LABELS,
  STATUS_LABELS,
  type School,
  type SchoolLevel,
  type SchoolStatus,
  type SemesterType,
  type PrintFormat,
  type UserInvite,
  type UserProfile,
  type UserRole,
  type UserStatus,
} from '../../types/bisd';
import {
  ConfirmDialog,
  EmptyState,
  inputCls,
  labelCls,
  primaryBtnCls,
  secondaryBtnCls,
  SectionHeader,
} from '../ui/Common';

export function SettingsView() {
  const { school, academicYears, actor, reloadAll, notify } = useAppData();
  const { isAdmin } = useAuth();
  const [form, setForm] = useState<School>(school);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm(school);
  }, [school]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !isAdmin) return;
    setSaving(true);
    try {
      await saveSchool(form, actor);
      notify('success', 'Pengaturan sekolah berhasil disimpan.');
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
        title="Pengaturan Sekolah"
        description="Identitas sekolah ini otomatis dipakai pada dashboard, kop surat, dan seluruh hasil cetak buku induk."
      />

      {!isAdmin && (
        <div className="mb-5 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          Hanya Administrator yang dapat mengubah pengaturan sekolah.
        </div>
      )}

      <form onSubmit={handleSave} className="rounded-xl border border-slate-200 bg-white p-6 space-y-5 max-w-4xl">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="sm:col-span-2"><label className={labelCls}>Nama Sekolah *</label><input className={inputCls} disabled={!isAdmin} required value={form.name || ''} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
          <div><label className={labelCls}>NPSN</label><input className={inputCls} disabled={!isAdmin} value={form.npsn || ''} onChange={(e) => setForm({ ...form, npsn: e.target.value })} /></div>
          <div><label className={labelCls}>Jenjang</label><select className={inputCls} disabled={!isAdmin} value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value as SchoolLevel })}><option value="SD/MI">SD/MI</option><option value="SMP/MTs">SMP/MTs</option><option value="SMA/MA">SMA/MA</option><option value="SMK">SMK</option></select></div>
          <div><label className={labelCls}>Status</label><select className={inputCls} disabled={!isAdmin} value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as SchoolStatus })}><option value="Negeri">Negeri</option><option value="Swasta">Swasta</option></select></div>
          <div><label className={labelCls}>Yayasan / Dinas Induk</label><input className={inputCls} disabled={!isAdmin} value={form.foundationName || ''} onChange={(e) => setForm({ ...form, foundationName: e.target.value })} /></div>
          <div className="sm:col-span-2 lg:col-span-3"><label className={labelCls}>Alamat Lengkap</label><input className={inputCls} disabled={!isAdmin} value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} /></div>
          <div><label className={labelCls}>Kabupaten / Kota</label><input className={inputCls} disabled={!isAdmin} value={form.districtCity || ''} onChange={(e) => setForm({ ...form, districtCity: e.target.value })} /></div>
          <div><label className={labelCls}>Provinsi</label><input className={inputCls} disabled={!isAdmin} value={form.province || ''} onChange={(e) => setForm({ ...form, province: e.target.value })} /></div>
          <div><label className={labelCls}>Telepon</label><input className={inputCls} disabled={!isAdmin} value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></div>
          <div><label className={labelCls}>Email</label><input type="email" className={inputCls} disabled={!isAdmin} value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
          <div><label className={labelCls}>Website</label><input className={inputCls} disabled={!isAdmin} value={form.website || ''} onChange={(e) => setForm({ ...form, website: e.target.value })} /></div>
          <div><label className={labelCls}>URL Logo (Opsional https://)</label><input className={inputCls} disabled={!isAdmin} placeholder="Kosongkan untuk logo default" value={form.logoUrl || ''} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} /></div>
          <div><label className={labelCls}>Nama Kepala Sekolah</label><input className={inputCls} disabled={!isAdmin} value={form.principalName || ''} onChange={(e) => setForm({ ...form, principalName: e.target.value })} /></div>
          <div><label className={labelCls}>NIP Kepala Sekolah</label><input className={inputCls} disabled={!isAdmin} value={form.principalNip || ''} onChange={(e) => setForm({ ...form, principalNip: e.target.value })} /></div>
          <div>
            <label className={labelCls}>Tahun Pelajaran Aktif</label>
            <select className={inputCls} disabled={!isAdmin} value={form.activeAcademicYearId || ''} onChange={(e) => setForm({ ...form, activeAcademicYearId: e.target.value })}>
              <option value="">{academicYears.length === 0 ? 'Belum ada tahun pelajaran' : 'Pilih...'}</option>
              {academicYears.map((y) => <option key={y.id} value={y.id}>{y.name} ({y.semester})</option>)}
            </select>
            {academicYears.length === 0 && (
              <p className="mt-1 text-xs text-slate-500">Belum ada tahun pelajaran — buat di menu Tahun Pelajaran.</p>
            )}
          </div>
          <div><label className={labelCls}>Semester Aktif</label><select className={inputCls} disabled={!isAdmin} value={form.activeSemester} onChange={(e) => setForm({ ...form, activeSemester: e.target.value as SemesterType })}><option value="Ganjil">Ganjil</option><option value="Genap">Genap</option></select></div>
          <div><label className={labelCls}>Format Kertas Default</label><select className={inputCls} disabled={!isAdmin} value={form.printFormat} onChange={(e) => setForm({ ...form, printFormat: e.target.value as PrintFormat })}><option value="A4">A4</option><option value="F4">F4 (Folio)</option></select></div>
        </div>

        {isAdmin && (
          <div className="flex justify-end border-t border-slate-200 pt-4">
            <button type="submit" disabled={saving} className={primaryBtnCls}>
              <Save className="h-4 w-4" />
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

export function UsersView() {
  const { actor, notify } = useAppData();
  const { isAdmin, user } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [invites, setInvites] = useState<UserInvite[]>([]);
  const [loading, setLoading] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteName, setInviteName] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('operator');

  const load = async () => {
    if (!isAdmin) return;
    setLoading(true);
    try {
      const res = await fetchUsersAndInvites();
      setUsers(res.users);
      setInvites(res.invites);
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [isAdmin]);

  const handleRoleChange = async (target: UserProfile, role: UserRole, status: UserStatus) => {
    if (!actor) return;
    try {
      await updateUserRoleStatus(target.uid, role, status, actor);
      notify('success', `Hak akses ${target.displayName} diperbarui.`);
      await load();
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actor || !inviteEmail.trim()) return;
    try {
      await createUserInvite({ email: inviteEmail, displayName: inviteName, role: inviteRole }, actor);
      setInviteEmail('');
      setInviteName('');
      notify('success', `Undangan untuk ${inviteEmail} berhasil dicatat.`);
      await load();
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    }
  };

  if (!isAdmin) {
    return (
      <div>
        <SectionHeader title="Manajemen Pengguna" description="Kelola akun dan hak akses RBAC." />
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
          Hanya Administrator yang dapat mengelola pengguna dan hak akses.
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Manajemen Pengguna & Hak Akses"
        description="Pengguna masuk dengan Google Sign-In. Pengguna tidak dapat mengubah role sendiri."
      />

      <form onSubmit={handleInvite} className="grid grid-cols-1 sm:grid-cols-4 gap-3 rounded-xl border border-slate-200 bg-white p-4">
        <input className={inputCls} required type="email" placeholder="Email Google pengguna" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} />
        <input className={inputCls} placeholder="Nama lengkap (opsional)" value={inviteName} onChange={(e) => setInviteName(e.target.value)} />
        <select className={inputCls} value={inviteRole} onChange={(e) => setInviteRole(e.target.value as UserRole)}>
          <option value="operator">Operator</option>
          <option value="kepala_sekolah">Kepala Sekolah</option>
          <option value="viewer">Viewer</option>
          <option value="admin">Administrator</option>
        </select>
        <button type="submit" className={primaryBtnCls}><UserPlus className="h-4 w-4" />Catat Undangan</button>
      </form>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 text-left font-semibold">Nama / Email</th>
                <th className="px-4 py-3 text-left font-semibold">Role</th>
                <th className="px-4 py-3 text-left font-semibold">Status</th>
                <th className="px-4 py-3 text-left font-semibold">Login Terakhir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={4} className="py-8 text-center text-slate-500">Memuat daftar pengguna...</td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={4}><EmptyState title="Belum ada pengguna lain" description="Pengguna yang login akan muncul di sini untuk disetujui." /></td></tr>
              ) : users.map((u) => {
                const isSelf = u.uid === user?.uid;
                return (
                  <tr key={u.uid}>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-900">{u.displayName}{isSelf ? ' (Anda)' : ''}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        disabled={isSelf}
                        value={u.role}
                        onChange={(e) => handleRoleChange(u, e.target.value as UserRole, u.status)}
                        className={`${inputCls} w-44 py-1.5 text-xs`}
                      >
                        {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        disabled={isSelf}
                        value={u.status}
                        onChange={(e) => handleRoleChange(u, u.role, e.target.value as UserStatus)}
                        className={`${inputCls} w-44 py-1.5 text-xs`}
                      >
                        {(Object.keys(STATUS_LABELS) as UserStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500 tabular-nums">{formatTimestampId(u.lastLoginAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {invites.length > 0 && (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-4 py-3 text-sm font-semibold text-navy-900">Daftar Undangan</div>
          <div className="divide-y divide-slate-100">
            {invites.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <div>
                  <p className="font-medium text-slate-900">{inv.email}</p>
                  <p className="text-xs text-slate-500">{ROLE_LABELS[inv.role]} · {inv.status}</p>
                </div>
                <button type="button" onClick={async () => { if (actor) { await deleteInvite(inv.id, actor); await load(); } }} className="text-red-600 hover:text-red-800 cursor-pointer"><Trash2 className="h-4 w-4" /></button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function LogsView() {
  const { activityLogs } = useAppData();
  const { canReadPII } = useAuth();

  if (!canReadPII) {
    return (
      <div>
        <SectionHeader title="Aktivitas" description="Log audit seluruh perubahan data." />
        <div className="rounded-xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-600">
          Log aktivitas hanya dapat diakses oleh Administrator, Operator, dan Kepala Sekolah.
        </div>
      </div>
    );
  }

  return (
    <div>
      <SectionHeader
        title="Riwayat Aktivitas (Audit Log)"
        description="Catatan permanen (append-only) untuk setiap penambahan, perubahan, impor, mutasi, kelulusan, dan cadangan."
      />
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Waktu</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Pengguna</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">Modul / Aksi</th>
                <th className="px-4 py-3 text-left font-semibold">Ringkasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {activityLogs.length === 0 ? (
                <tr><td colSpan={4}><EmptyState title="Belum ada aktivitas" description="Seluruh aksi pengguna akan tercatat secara otomatis di sini." /></td></tr>
              ) : activityLogs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2.5 text-xs text-slate-500 whitespace-nowrap tabular-nums">{formatTimestampId(l.createdAt)}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-800 whitespace-nowrap">{l.actorName || l.actorEmail || l.actorUid}</td>
                  <td className="px-4 py-2.5 text-xs font-mono text-navy-900 whitespace-nowrap">{l.module} · {l.action}</td>
                  <td className="px-4 py-2.5 text-xs text-slate-700">{l.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function BackupView() {
  const { school, academicYears, teachers, classes, students, actor, reloadAll, notify } = useAppData();
  const { isAdmin, canReadPII } = useAuth();
  const [exporting, setExporting] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [pendingRestore, setPendingRestore] = useState<Record<string, unknown> | null>(null);

  const handleExportJson = async () => {
    setExporting(true);
    try {
      const snap = await exportAllDataSnapshot();
      const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `BISD_Backup_Firebase_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      if (actor) await logActivity(actor, 'BACKUP', 'backup', 'Mengunduh cadangan JSON Firebase.');
      notify('success', 'Cadangan JSON berhasil diunduh.');
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    } finally {
      setExporting(false);
    }
  };

  const handlePickRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed?.data || !Array.isArray(parsed.data.students)) {
        throw new Error('Struktur JSON backup tidak valid.');
      }
      setPendingRestore(parsed.data);
    } catch {
      notify('error', 'File JSON tidak valid atau tidak sesuai format backup BISD.');
    }
    e.target.value = '';
  };

  const confirmRestore = async () => {
    if (!actor || !pendingRestore) return;
    setRestoring(true);
    try {
      const data = pendingRestore as {
        school?: School;
        academic_years?: Array<Record<string, unknown>>;
        teachers?: Array<Record<string, unknown>>;
        classes?: Array<Record<string, unknown>>;
        students?: Array<Record<string, unknown>>;
      };
      if (data.school) {
        await saveSchool(data.school, actor);
      }
      for (const y of (data.academic_years || []).slice(0, 30)) {
        await saveAcademicYear({
          name: String(y.name || '2025/2026'),
          semester: y.semester === 'Genap' ? 'Genap' : 'Ganjil',
          startDate: y.startDate ? String(y.startDate) : undefined,
          endDate: y.endDate ? String(y.endDate) : undefined,
          isActive: Boolean(y.isActive),
        }, actor, typeof y.id === 'string' ? y.id : undefined);
      }
      for (const t of (data.teachers || []).slice(0, 100)) {
        await saveTeacher({
          nip: t.nip ? String(t.nip) : undefined,
          nuptk: t.nuptk ? String(t.nuptk) : undefined,
          fullName: String(t.fullName || 'Guru'),
          gender: t.gender === 'P' ? 'P' : 'L',
          subject: t.subject ? String(t.subject) : undefined,
          position: t.position ? String(t.position) : undefined,
          phone: t.phone ? String(t.phone) : undefined,
          email: t.email ? String(t.email) : undefined,
          status: t.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif',
        }, actor, typeof t.id === 'string' ? t.id : undefined);
      }
      for (const c of (data.classes || []).slice(0, 100)) {
        await saveClass({
          name: String(c.name || 'Kelas'),
          level: c.level ? String(c.level) : undefined,
          major: c.major ? String(c.major) : undefined,
          academicYearId: String(c.academicYearId || ''),
          homeroomTeacherId: c.homeroomTeacherId ? String(c.homeroomTeacherId) : undefined,
          capacity: Number(c.capacity) || 36,
        }, actor, typeof c.id === 'string' ? c.id : undefined);
      }
      for (const s of (data.students || []).slice(0, 100)) {
        await saveStudentFull({
          student: {
            nis: String(s.nis || ''),
            nisn: s.nisn ? String(s.nisn) : undefined,
            fullName: String(s.fullName || 'Siswa'),
            gender: s.gender === 'P' ? 'P' : 'L',
            birthPlace: s.birthPlace ? String(s.birthPlace) : undefined,
            birthDate: s.birthDate ? String(s.birthDate) : undefined,
            religion: s.religion ? String(s.religion) : undefined,
            address: s.address ? String(s.address) : undefined,
            phone: s.phone ? String(s.phone) : undefined,
            status: (s.status as 'Aktif' | 'Lulus' | 'Pindah' | 'Keluar') || 'Aktif',
            enrollmentType: s.enrollmentType === 'pindahan' ? 'pindahan' : 'baru',
            entryYear: s.entryYear ? String(s.entryYear) : undefined,
            currentClassId: s.currentClassId ? String(s.currentClassId) : undefined,
            currentAcademicYearId: s.currentAcademicYearId ? String(s.currentAcademicYearId) : undefined,
            archived: Boolean(s.archived),
          },
        }, actor, undefined, canReadPII);
      }
      await logActivity(actor, 'RESTORE', 'backup', 'Melakukan pemulihan data dari berkas JSON backup.');
      notify('success', 'Pemulihan backup JSON selesai.');
      setPendingRestore(null);
      await reloadAll();
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    } finally {
      setRestoring(false);
    }
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Backup, Restore & Paket Unduhan"
        description="Kelola cadangan JSON Firebase serta unduh dua versi distribusi wajib BISD (Canvas satu file HTML & Paket PHP Native 8.2+ / MySQL siap cPanel)."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-base font-semibold text-navy-900">Cadangan Database Firebase (JSON)</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Proyek Firebase: <span className="font-mono">{FIREBASE_META.projectId}</span> · Database:{' '}
            <span className="font-mono">{FIREBASE_META.databaseId}</span>
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={handleExportJson} disabled={exporting || !canReadPII} className={primaryBtnCls}>
              <Download className="h-4 w-4" />
              {exporting ? 'Menyiapkan...' : 'Export Backup JSON'}
            </button>
            {isAdmin && (
              <label className={`${secondaryBtnCls} cursor-pointer`}>
                <Upload className="h-4 w-4" />
                Restore dari JSON
                <input type="file" accept=".json" onChange={handlePickRestoreFile} className="hidden" />
              </label>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 space-y-4">
          <h2 className="text-base font-semibold text-navy-900">Unduh Versi Distribusi BISD</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Dapatkan versi mandiri satu file <code>index.html</code> (localStorage) atau paket produksi PHP Native 8.2+ & MySQL lengkap dengan <code>schema.sql</code> dan panduan cPanel.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
                downloadCanvasStandaloneHtml({ school, academicYears, teachers, classes, students });
                notify('success', 'File BISD-Canvas-Offline.html berhasil diunduh.');
              }}
              className={secondaryBtnCls}
            >
              <FileCode2 className="h-4 w-4" />
              Unduh Canvas (index.html)
            </button>
            <button
              type="button"
              onClick={async () => {
                await downloadPhpMysqlZip();
                notify('success', 'Paket BISD-PHP82-MySQL-cPanel.zip berhasil diunduh.');
              }}
              className={primaryBtnCls}
            >
              <FolderArchive className="h-4 w-4" />
              Unduh PHP 8.2+ & MySQL (.zip)
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(pendingRestore)}
        onClose={() => setPendingRestore(null)}
        onConfirm={confirmRestore}
        title="Konfirmasi Restore Database"
        message="Data sekolah, tahun pelajaran, guru, kelas, dan siswa dari file JSON akan dipulihkan ke Firebase Firestore. Pastikan file cadangan sudah benar."
        confirmLabel="Jalankan Restore"
        busy={restoring}
      />
    </div>
  );
}
