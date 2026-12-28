/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AppDataProvider } from './contexts/AppDataContext';
import { LoginScreen } from './components/LoginScreen';
import { Layout } from './components/Layout';
import { DashboardView } from './components/views/DashboardView';
import { StudentsView } from './components/views/StudentsView';
import { FamiliesView } from './components/views/FamiliesView';
import {
  AcademicYearsView,
  ClassesView,
  TeachersView,
} from './components/views/MasterDataViews';
import { HistoryView } from './components/views/HistoryView';
import { PromotionsView } from './components/views/PromotionsView';
import { TransfersView } from './components/views/TransfersView';
import {
  AlumniView,
  GraduationsView,
} from './components/views/GraduationsAlumniViews';
import { DapodikImportView } from './components/views/DapodikImportView';
import { ReportsView } from './components/views/ReportsView';
import { PrintBukuIndukView } from './components/views/PrintBukuIndukView';
import {
  BackupView,
  LogsView,
  SettingsView,
  UsersView,
} from './components/views/AdminViews';
import type { MenuKey } from './types/bisd';

function AppShell() {
  const { user, authReady, isActive } = useAuth();
  const [activeMenu, setActiveMenu] = useState<MenuKey>('dashboard');
  const [printStudentId, setPrintStudentId] = useState<string | undefined>(undefined);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-3 h-8 w-8 animate-spin rounded-full border-2 border-navy-900 border-t-transparent" />
          <p className="text-sm text-slate-600">Menyiapkan Buku Induk Siswa Digital...</p>
        </div>
      </div>
    );
  }

  if (!user || !isActive) {
    return <LoginScreen />;
  }

  const handlePrintStudent = (studentId: string) => {
    setPrintStudentId(studentId);
    setActiveMenu('print');
  };

  return (
    <AppDataProvider>
      <Layout activeMenu={activeMenu} onSelectMenu={setActiveMenu}>
        {activeMenu === 'dashboard' && <DashboardView onNavigate={setActiveMenu} />}
        {activeMenu === 'students' && <StudentsView mode="all" onPrintStudent={handlePrintStudent} />}
        {activeMenu === 'admissions' && <StudentsView mode="admissions" onPrintStudent={handlePrintStudent} />}
        {activeMenu === 'families' && <FamiliesView onPrintStudent={handlePrintStudent} />}
        {activeMenu === 'teachers' && <TeachersView />}
        {activeMenu === 'classes' && <ClassesView />}
        {activeMenu === 'academic_years' && <AcademicYearsView />}
        {activeMenu === 'history' && <HistoryView onPrintStudent={handlePrintStudent} />}
        {activeMenu === 'promotions' && <PromotionsView />}
        {activeMenu === 'transfers' && <TransfersView />}
        {activeMenu === 'graduations' && <GraduationsView />}
        {activeMenu === 'alumni' && <AlumniView onPrintStudent={handlePrintStudent} />}
        {activeMenu === 'dapodik' && <DapodikImportView />}
        {activeMenu === 'reports' && <ReportsView />}
        {activeMenu === 'print' && <PrintBukuIndukView initialStudentId={printStudentId} />}
        {activeMenu === 'settings' && <SettingsView />}
        {activeMenu === 'users' && <UsersView />}
        {activeMenu === 'logs' && <LogsView />}
        {activeMenu === 'backup' && <BackupView />}
      </Layout>
    </AppDataProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <AppShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
