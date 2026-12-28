import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  fetchActivityLogs,
  fetchCollectionList,
  fetchSchool,
  type ActorInfo,
} from '../lib/firestoreService';
import { formatFriendlyFirebaseError } from '../lib/firebase';
import { DEFAULT_LOGO } from '../lib/validation';
import { useAuth } from './AuthContext';
import type {
  AcademicYear,
  ActivityLog,
  School,
  SchoolClass,
  Student,
  StudentEducation,
  StudentEnrollment,
  StudentFamily,
  StudentGraduation,
  StudentHealth,
  StudentTransfer,
  Teacher,
} from '../types/bisd';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

const DEFAULT_SCHOOL: School = {
  id: 'main',
  name: 'Buku Induk Siswa Digital',
  npsn: '',
  level: 'SMK',
  status: 'Negeri',
  address: 'Atur alamat lengkap pada menu Pengaturan Sekolah',
  phone: '',
  email: '',
  website: '',
  logoUrl: DEFAULT_LOGO,
  principalName: 'Kepala Sekolah',
  principalNip: '',
  activeSemester: 'Ganjil',
  printFormat: 'A4',
};

interface AppDataContextValue {
  school: School;
  academicYears: AcademicYear[];
  teachers: Teacher[];
  classes: SchoolClass[];
  students: Student[];
  families: StudentFamily[];
  educationList: StudentEducation[];
  healthList: StudentHealth[];
  enrollments: StudentEnrollment[];
  transfers: StudentTransfer[];
  graduations: StudentGraduation[];
  activityLogs: ActivityLog[];
  loading: boolean;
  dataError: string | null;
  actor: ActorInfo | null;
  reloadAll: () => Promise<void>;
  notify: (type: ToastItem['type'], message: string) => void;
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
}

const AppDataContext = createContext<AppDataContextValue | null>(null);

export function AppDataProvider({ children }: { children: React.ReactNode }) {
  const { user, profile, authReady, isActive, canReadPII } = useAuth();
  const [school, setSchool] = useState<School>(DEFAULT_SCHOOL);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [classes, setClasses] = useState<SchoolClass[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [families, setFamilies] = useState<StudentFamily[]>([]);
  const [educationList, setEducationList] = useState<StudentEducation[]>([]);
  const [healthList, setHealthList] = useState<StudentHealth[]>([]);
  const [enrollments, setEnrollments] = useState<StudentEnrollment[]>([]);
  const [transfers, setTransfers] = useState<StudentTransfer[]>([]);
  const [graduations, setGraduations] = useState<StudentGraduation[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((type: ToastItem['type'], message: string) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const reloadAll = useCallback(async () => {
    if (!authReady || !user || !isActive) return;
    setLoading(true);
    setDataError(null);
    try {
      const [
        sch,
        ays,
        tchs,
        clss,
        stus,
        edus,
        enrs,
        trfs,
        grds,
        fams,
        hlts,
        logs,
      ] = await Promise.all([
        fetchSchool(),
        fetchCollectionList<AcademicYear>('academic_years', 100),
        fetchCollectionList<Teacher>('teachers', 300),
        fetchCollectionList<SchoolClass>('classes', 200),
        fetchCollectionList<Student>('students', 1000),
        fetchCollectionList<StudentEducation>('student_education', 1000),
        fetchCollectionList<StudentEnrollment>('student_enrollments', 1500),
        fetchCollectionList<StudentTransfer>('student_transfers', 500),
        fetchCollectionList<StudentGraduation>('student_graduations', 500),
        canReadPII ? fetchCollectionList<StudentFamily>('student_families', 1000) : Promise.resolve([]),
        canReadPII ? fetchCollectionList<StudentHealth>('student_health', 1000) : Promise.resolve([]),
        canReadPII ? fetchActivityLogs(80) : Promise.resolve([]),
      ]);
      if (sch) setSchool(sch);
      setAcademicYears(ays.sort((a, b) => (b.name || '').localeCompare(a.name || '')));
      setTeachers(tchs.sort((a, b) => (a.fullName || '').localeCompare(b.fullName || '')));
      setClasses(clss.sort((a, b) => (a.name || '').localeCompare(b.name || '')));
      setStudents(stus.sort((a, b) => (a.fullName || '').localeCompare(b.fullName || '')));
      setEducationList(edus);
      setEnrollments(enrs);
      setTransfers(trfs);
      setGraduations(grds);
      setFamilies(fams);
      setHealthList(hlts);
      setActivityLogs(logs);
    } catch (err) {
      const friendly = formatFriendlyFirebaseError(err);
      setDataError(friendly);
      notify('error', friendly);
    } finally {
      setLoading(false);
    }
  }, [authReady, user, isActive, canReadPII, notify]);

  useEffect(() => {
    if (authReady && user && isActive) {
      reloadAll();
    }
  }, [authReady, user, isActive, reloadAll]);

  const actor: ActorInfo | null = user
    ? {
        uid: user.uid,
        email: user.email || '',
        displayName: profile?.displayName || user.displayName || user.email || 'Pengguna',
      }
    : null;

  return (
    <AppDataContext.Provider
      value={{
        school,
        academicYears,
        teachers,
        classes,
        students,
        families,
        educationList,
        healthList,
        enrollments,
        transfers,
        graduations,
        activityLogs,
        loading,
        dataError,
        actor,
        reloadAll,
        notify,
        toasts,
        dismissToast,
      }}
    >
      {children}
    </AppDataContext.Provider>
  );
}

export function useAppData(): AppDataContextValue {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used inside AppDataProvider');
  return ctx;
}
