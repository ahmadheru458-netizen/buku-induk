import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Database, RefreshCw, RotateCcw, UserPlus } from 'lucide-react';
import { useAppData } from '../../contexts/AppDataContext';
import { useAuth } from '../../contexts/AuthContext';
import {
  DEMO_CLASS_IDS,
  DEMO_STUDENT_IDS,
  DEMO_TEACHER_IDS,
  resetDemoData,
  seedInitialDemoData,
} from '../../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../../lib/firebase';
import { formatTimestampId } from '../../lib/validation';
import type { MenuKey } from '../../types/bisd';
import { ConfirmDialog, primaryBtnCls, secondaryBtnCls, SectionHeader } from '../ui/Common';

const NAVY_PALETTE = ['#0f294d', '#2965b3', '#5c8fd6', '#94b8e6'];

export function DashboardView({ onNavigate }: { onNavigate: (menu: MenuKey) => void }) {
  const {
    school,
    students,
    classes,
    teachers,
    graduations,
    activityLogs,
    loading,
    reloadAll,
    actor,
    notify,
  } = useAppData();
  const { canWrite, isAdmin } = useAuth();
  const [seeding, setSeeding] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const hasDemoData = useMemo(
    () =>
      students.some((s) => DEMO_STUDENT_IDS.has(s.id)) ||
      classes.some((c) => DEMO_CLASS_IDS.includes(c.id)) ||
      teachers.some((t) => DEMO_TEACHER_IDS.includes(t.id)),
    [students, classes, teachers]
  );

  const visibleStudents = useMemo(() => students.filter((s) => !s.archived), [students]);

  const stats = useMemo(() => {
    const total = visibleStudents.length;
    const aktif = visibleStudents.filter((s) => s.status === 'Aktif').length;
    const laki = visibleStudents.filter((s) => s.gender === 'L').length;
    const perempuan = visibleStudents.filter((s) => s.gender === 'P').length;
    const baru = visibleStudents.filter((s) => s.enrollmentType === 'baru').length;
    const pindahan = visibleStudents.filter((s) => s.enrollmentType === 'pindahan' || s.status === 'Pindah').length;
    const lulus = visibleStudents.filter((s) => s.status === 'Lulus').length;
    const keluar = visibleStudents.filter((s) => s.status === 'Keluar').length;
    const avgCompleteness =
      total > 0
        ? Math.round(visibleStudents.reduce((acc, s) => acc + (s.completenessScore ?? 0), 0) / total)
        : 0;
    return { total, aktif, laki, perempuan, baru, pindahan, lulus, keluar, avgCompleteness };
  }, [visibleStudents]);

  const classChartData = useMemo(() => {
    const map = new Map<string, number>();
    classes.forEach((c) => map.set(c.name, 0));
    visibleStudents.forEach((s) => {
      if (s.status !== 'Aktif') return;
      const cls = classes.find((c) => c.id === s.currentClassId);
      const label = cls?.name || s.initialClassName || 'Belum Ditempatkan';
      map.set(label, (map.get(label) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, jumlah]) => ({ name, jumlah }));
  }, [classes, visibleStudents]);

  const genderChartData = useMemo(
    () => [
      { name: 'Laki-laki', value: stats.laki },
      { name: 'Perempuan', value: stats.perempuan },
    ],
    [stats.laki, stats.perempuan]
  );

  const yearTrendData = useMemo(() => {
    const years = new Map<string, { tahun: string; masuk: number; lulus: number }>();
    visibleStudents.forEach((s) => {
      const y = s.entryYear || 'Lainnya';
      const entry = years.get(y) || { tahun: y, masuk: 0, lulus: 0 };
      entry.masuk += 1;
      years.set(y, entry);
    });
    graduations.forEach((g) => {
      const y = g.graduationYear || 'Lainnya';
      const entry = years.get(y) || { tahun: y, masuk: 0, lulus: 0 };
      entry.lulus += 1;
      years.set(y, entry);
    });
    return Array.from(years.values()).sort((a, b) => a.tahun.localeCompare(b.tahun));
  }, [visibleStudents, graduations]);

  const handleSeed = async () => {
    if (!actor) return;
    setSeeding(true);
    try {
      const res = await seedInitialDemoData(actor);
      notify(res.seeded ? 'success' : 'info', res.message);
      await reloadAll();
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    } finally {
      setSeeding(false);
    }
  };

  const handleResetDemo = async () => {
    if (!actor) return;
    setResetting(true);
    try {
      const res = await resetDemoData(actor);
      notify('success', res.message);
      setResetOpen(false);
      await reloadAll();
    } catch (err) {
      notify('error', formatFriendlyFirebaseError(err));
    } finally {
      setResetting(false);
    }
  };

  const kpis = [
    { label: 'Total Siswa', value: stats.total, sub: `${stats.avgCompleteness}% kelengkapan` },
    { label: 'Siswa Aktif', value: stats.aktif, sub: 'terdaftar aktif' },
    { label: 'Laki-laki', value: stats.laki, sub: 'peserta didik' },
    { label: 'Perempuan', value: stats.perempuan, sub: 'peserta didik' },
    { label: 'Siswa Baru', value: stats.baru, sub: 'jalur reguler/PPDB' },
    { label: 'Pindahan', value: stats.pindahan, sub: 'masuk / pindah' },
    { label: 'Lulus / Alumni', value: stats.lulus, sub: 'tercatat lulus' },
    { label: 'Keluar', value: stats.keluar, sub: 'berhenti / keluar' },
  ];

  return (
    <div>
      <SectionHeader
        title="Dashboard"
        description={`${school.name} · Jenjang ${school.level} (${school.status}) · NPSN ${school.npsn || 'Belum diatur'}`}
        actions={
          <>
            {isAdmin && hasDemoData && !(stats.total === 0 && !loading) && (
              <button
                type="button"
                onClick={() => setResetOpen(true)}
                disabled={resetting || loading}
                className={secondaryBtnCls}
              >
                <RotateCcw className="h-4 w-4" />
                Reset Data Contoh
              </button>
            )}
            <button type="button" onClick={() => reloadAll()} disabled={loading} className={secondaryBtnCls}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Segarkan Data
            </button>
            {canWrite && (
              <button type="button" onClick={() => onNavigate('admissions')} className={primaryBtnCls}>
                <UserPlus className="h-4 w-4" />
                Tambah Siswa Baru
              </button>
            )}
          </>
        }
      />

      {stats.total === 0 && !loading && isAdmin && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-navy-200 bg-navy-50 px-5 py-4">
          <div>
            <p className="text-sm font-semibold text-navy-900">Database Firebase masih kosong</p>
            <p className="mt-0.5 text-xs text-slate-600">
              Muat data contoh (8 siswa, 3 kelas, 3 guru, 2 tahun pelajaran) untuk langsung menguji seluruh fitur,
              atau mulai tambahkan data sekolah asli.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setResetOpen(true)}
              disabled={resetting || seeding}
              className={secondaryBtnCls}
            >
              <RotateCcw className="h-4 w-4" />
              Reset Data Contoh
            </button>
            <button type="button" onClick={handleSeed} disabled={seeding || resetting} className={primaryBtnCls}>
              <Database className="h-4 w-4" />
              {seeding ? 'Memuat...' : 'Muat Data Contoh'}
            </button>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={handleResetDemo}
        title="Reset Data Contoh?"
        message="Tindakan ini akan menghapus seluruh data contoh bawaan (8 siswa demo, 3 kelas demo, 3 guru demo, beserta riwayat/indeksnya) dan mereset status muat ulang agar bisa dimuat kembali kapan saja. Data asli sekolah dan tahun pelajaran Anda tetap aman."
        confirmLabel="Hapus & Reset Contoh"
        danger
        busy={resetting}
      />

      {/* KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {kpis.map((item) => (
          <div
            key={item.label}
            className="rounded-xl border border-slate-200 bg-white px-5 py-4"
          >
            <p className="text-xs font-medium text-slate-500">{item.label}</p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-navy-900 tabular-nums">
              {loading ? '—' : item.value.toLocaleString('id-ID')}
            </p>
            <p className="mt-1 text-xs text-slate-500">{item.sub}</p>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-navy-900 mb-4">Siswa Aktif per Kelas / Rombel</h2>
          {classChartData.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-500">Belum ada data kelas.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={classChartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="jumlah" name="Jumlah Siswa" fill="#0f294d" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-navy-900 mb-4">Komposisi Jenis Kelamin</h2>
          {stats.total === 0 ? (
            <p className="py-16 text-center text-sm text-slate-500">Belum ada data siswa.</p>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={genderChartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={82}
                    paddingAngle={2}
                    dataKey="value"
                  >
                    {genderChartData.map((_, idx) => (
                      <Cell key={idx} fill={NAVY_PALETTE[idx % NAVY_PALETTE.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-navy-900 mb-4">Tahun Masuk dan Kelulusan</h2>
          {yearTrendData.length === 0 ? (
            <p className="py-14 text-center text-sm text-slate-500">Belum ada data tren tahunan.</p>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={yearTrendData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="tahun" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="masuk" name="Siswa Masuk" fill="#0f294d" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="lulus" name="Siswa Lulus" fill="#5c8fd6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-5 flex flex-col">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-navy-900">Kelengkapan Data & Aktivitas</h2>
            <span className="text-xs font-semibold text-navy-900 tabular-nums">{stats.avgCompleteness}%</span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden mb-5">
            <div
              className="h-full bg-navy-900 transition-all duration-300"
              style={{ width: `${stats.avgCompleteness}%` }}
            />
          </div>

          <div className="flex-1 divide-y divide-slate-100 overflow-y-auto max-h-48">
            {activityLogs.length === 0 ? (
              <p className="py-6 text-xs text-slate-500 text-center">Belum ada riwayat aktivitas.</p>
            ) : (
              activityLogs.slice(0, 6).map((log) => (
                <div key={log.id} className="py-2.5 text-xs">
                  <p className="text-slate-800 leading-snug">{log.summary}</p>
                  <p className="mt-0.5 text-slate-400">
                    {log.actorName || log.actorEmail || 'Pengguna'} · {formatTimestampId(log.createdAt)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
