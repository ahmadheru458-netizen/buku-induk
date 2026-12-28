import React, { useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Award,
  BookOpen,
  CalendarRange,
  DatabaseBackup,
  FileBarChart2,
  FileSpreadsheet,
  GraduationCap,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Printer,
  School as SchoolIcon,
  Settings,
  Shield,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { useAppData } from '../contexts/AppDataContext';
import { DEFAULT_LOGO, isSafeHttpUrl } from '../lib/validation';
import { ROLE_LABELS, type MenuKey } from '../types/bisd';
import { ToastStack } from './ui/Common';

interface NavGroup {
  label: string;
  items: Array<{ key: MenuKey; label: string; icon: React.ComponentType<{ className?: string }> }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Ringkasan',
    items: [
      { key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    ],
  },
  {
    label: 'Data Induk',
    items: [
      { key: 'students', label: 'Data Induk Siswa', icon: Users },
      { key: 'admissions', label: 'Penerimaan Siswa Baru', icon: UserPlus },
      { key: 'families', label: 'Orang Tua / Wali', icon: UserCheck },
      { key: 'teachers', label: 'Guru & PTK', icon: Award },
      { key: 'classes', label: 'Kelas / Rombel', icon: SchoolIcon },
      { key: 'academic_years', label: 'Tahun Pelajaran', icon: CalendarRange },
    ],
  },
  {
    label: 'Perjalanan Siswa',
    items: [
      { key: 'history', label: 'Riwayat Pendidikan', icon: History },
      { key: 'promotions', label: 'Kenaikan Kelas', icon: TrendingUp },
      { key: 'transfers', label: 'Mutasi', icon: ArrowLeftRight },
      { key: 'graduations', label: 'Kelulusan', icon: GraduationCap },
      { key: 'alumni', label: 'Alumni', icon: BookOpen },
    ],
  },
  {
    label: 'Integrasi & Dokumen',
    items: [
      { key: 'dapodik', label: 'Import Dapodik', icon: FileSpreadsheet },
      { key: 'reports', label: 'Laporan', icon: FileBarChart2 },
      { key: 'print', label: 'Cetak Buku Induk', icon: Printer },
    ],
  },
  {
    label: 'Administrasi',
    items: [
      { key: 'settings', label: 'Pengaturan Sekolah', icon: Settings },
      { key: 'users', label: 'Manajemen Pengguna', icon: Shield },
      { key: 'logs', label: 'Aktivitas', icon: Activity },
      { key: 'backup', label: 'Backup & Restore', icon: DatabaseBackup },
    ],
  },
];

export const MENU_TITLES: Record<MenuKey, string> = Object.fromEntries(
  NAV_GROUPS.flatMap((g) => g.items.map((i) => [i.key, i.label]))
) as Record<MenuKey, string>;

export function Layout({
  activeMenu,
  onSelectMenu,
  children,
}: {
  activeMenu: MenuKey;
  onSelectMenu: (key: MenuKey) => void;
  children: React.ReactNode;
}) {
  const { user, profile, role, signOut } = useAuth();
  const { school, academicYears, toasts, dismissToast } = useAppData();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeYear =
    academicYears.find((y) => y.id === school.activeAcademicYearId) ||
    academicYears.find((y) => y.isActive);

  const logoSrc = isSafeHttpUrl(school.logoUrl) ? school.logoUrl! : DEFAULT_LOGO;

  const handleNav = (key: MenuKey) => {
    onSelectMenu(key);
    setDrawerOpen(false);
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-navy-900 text-slate-200">
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-5 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={logoSrc}
            alt="Logo sekolah"
            referrerPolicy="no-referrer"
            className="h-9 w-9 rounded-lg bg-white p-0.5 object-contain shrink-0"
          />
          <div className="min-w-0">
            <p className="text-sm font-bold text-white truncate">BISD</p>
            <p className="text-xs text-slate-300 truncate">{school.name}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setDrawerOpen(false)}
          className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white lg:hidden cursor-pointer"
          aria-label="Tutup menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="px-3 mb-1.5 text-[11px] font-semibold tracking-wider text-slate-400">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeMenu === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleNav(item.key)}
                    className={`w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-white text-navy-900'
                        : 'text-slate-200 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 p-4">
        <div className="mb-3 min-w-0">
          <p className="text-sm font-medium text-white truncate">
            {profile?.displayName || user?.displayName || 'Pengguna'}
          </p>
          <p className="text-xs text-slate-300 truncate">{ROLE_LABELS[role]}</p>
        </div>
        <button
          type="button"
          onClick={() => signOut()}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-xs font-medium text-white hover:bg-white/10 transition-colors cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Keluar
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col no-print z-30">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden no-print">
          <div
            className="fixed inset-0 bg-navy-950/60"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-72 max-w-[85vw] z-50">
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden cursor-pointer"
              aria-label="Buka menu navigasi"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">{school.level}</span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-navy-900 truncate">{MENU_TITLES[activeMenu]}</span>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-600 shrink-0">
            <span className="hidden md:inline whitespace-nowrap">
              {activeYear ? `TA ${activeYear.name} · ${activeYear.semester}` : `Semester ${school.activeSemester}`}
            </span>
            <span className="hidden sm:inline text-slate-300" aria-hidden="true">|</span>
            <span className="font-medium text-navy-900 whitespace-nowrap truncate max-w-[140px]">
              {ROLE_LABELS[role]}
            </span>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 max-w-[1400px] w-full mx-auto">
          {children}
        </main>
      </div>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
