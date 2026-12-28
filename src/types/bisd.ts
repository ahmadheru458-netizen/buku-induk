export type UserRole = 'admin' | 'operator' | 'kepala_sekolah' | 'viewer';
export type UserStatus = 'active' | 'pending' | 'disabled';
export type SchoolLevel = 'SD/MI' | 'SMP/MTs' | 'SMA/MA' | 'SMK';
export type SchoolStatus = 'Negeri' | 'Swasta';
export type SemesterType = 'Ganjil' | 'Genap';
export type PrintFormat = 'A4' | 'F4';
export type GenderType = 'L' | 'P';
export type StudentStatus = 'Aktif' | 'Lulus' | 'Pindah' | 'Keluar';
export type EnrollmentType = 'baru' | 'pindahan';
export type EnrollmentStatus = 'Aktif' | 'Naik' | 'Tinggal' | 'Pindah' | 'Lulus' | 'Keluar';
export type PromotionDecision = 'Naik' | 'Tinggal';
export type TransferType = 'Masuk' | 'Keluar';

export type MenuKey =
  | 'dashboard'
  | 'students'
  | 'admissions'
  | 'families'
  | 'teachers'
  | 'classes'
  | 'academic_years'
  | 'history'
  | 'promotions'
  | 'transfers'
  | 'graduations'
  | 'alumni'
  | 'dapodik'
  | 'reports'
  | 'print'
  | 'settings'
  | 'users'
  | 'logs'
  | 'backup';

export interface School {
  id: string;
  name: string;
  npsn?: string;
  level: SchoolLevel;
  status: SchoolStatus;
  address?: string;
  phone?: string;
  email?: string;
  website?: string;
  logoUrl?: string;
  principalName?: string;
  principalNip?: string;
  activeAcademicYearId?: string;
  activeSemester: SemesterType;
  printFormat: PrintFormat;
  foundationName?: string;
  districtCity?: string;
  province?: string;
  updatedAt?: unknown;
  updatedBy?: string;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  photoUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  lastLoginAt?: unknown;
}

export interface UserInvite {
  id: string;
  email: string;
  displayName?: string;
  role: UserRole;
  status: 'invited' | 'claimed' | 'revoked';
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AcademicYear {
  id: string;
  name: string;
  semester: SemesterType;
  startDate?: string;
  endDate?: string;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Teacher {
  id: string;
  nip?: string;
  nuptk?: string;
  fullName: string;
  gender: GenderType;
  subject?: string;
  position?: string;
  phone?: string;
  email?: string;
  status: 'Aktif' | 'Nonaktif';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SchoolClass {
  id: string;
  name: string;
  level?: string;
  major?: string;
  academicYearId: string;
  homeroomTeacherId?: string;
  capacity: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Student {
  id: string;
  nis: string;
  nisn?: string;
  nik?: string;
  fullName: string;
  nickname?: string;
  gender: GenderType;
  birthPlace?: string;
  birthDate?: string;
  religion?: string;
  nationality?: string;
  childOrder?: number;
  siblingsCount?: number;
  address?: string;
  phone?: string;
  email?: string;
  photoUrl?: string;
  status: StudentStatus;
  enrollmentType: EnrollmentType;
  entryYear?: string;
  initialClassName?: string;
  currentClassId?: string;
  currentAcademicYearId?: string;
  completenessScore?: number;
  archived: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentFamily {
  studentId: string;
  fatherName?: string;
  fatherNik?: string;
  fatherBirthPlace?: string;
  fatherBirthDate?: string;
  fatherEducation?: string;
  fatherOccupation?: string;
  fatherIncome?: string;
  fatherPhone?: string;
  fatherAddress?: string;
  fatherStatus?: string;
  motherName?: string;
  motherNik?: string;
  motherBirthPlace?: string;
  motherBirthDate?: string;
  motherEducation?: string;
  motherOccupation?: string;
  motherIncome?: string;
  motherPhone?: string;
  motherAddress?: string;
  motherStatus?: string;
  guardianName?: string;
  guardianRelation?: string;
  guardianEducation?: string;
  guardianOccupation?: string;
  guardianPhone?: string;
  guardianAddress?: string;
  updatedAt?: unknown;
}

export interface StudentEducation {
  studentId: string;
  originSchool?: string;
  originNpsn?: string;
  diplomaNumber?: string;
  diplomaDate?: string;
  acceptedDate?: string;
  registrationNumber?: string;
  admissionPath?: string;
  initialClass?: string;
  entryYear?: string;
  updatedAt?: unknown;
}

export interface StudentHealth {
  studentId: string;
  bloodType?: string;
  heightCm?: number;
  weightKg?: number;
  illnessHistory?: string;
  physicalDisability?: string;
  specialNeeds?: string;
  notes?: string;
  updatedAt?: unknown;
}

export interface StudentAchievement {
  id: string;
  studentId: string;
  activity: string;
  category?: string;
  level?: string;
  rank?: string;
  year?: string;
  organizer?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface StudentNote {
  id: string;
  studentId: string;
  title: string;
  content: string;
  category?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface StudentDocument {
  id: string;
  studentId: string;
  docType?: string;
  fileName: string;
  mimeType?: string;
  sizeBytes?: number;
  storageRef?: string;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface StudentEnrollment {
  id: string;
  studentId: string;
  academicYearId: string;
  classId: string;
  className?: string;
  academicYearName?: string;
  status: EnrollmentStatus;
  startDate?: string;
  endDate?: string;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface StudentPromotion {
  id: string;
  studentId: string;
  fromAcademicYearId?: string;
  toAcademicYearId: string;
  fromClassId?: string;
  toClassId: string;
  fromClassName?: string;
  toClassName?: string;
  decision: PromotionDecision;
  promotedAt?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface StudentTransfer {
  id: string;
  studentId: string;
  type: TransferType;
  schoolName: string;
  npsn?: string;
  transferDate: string;
  letterNumber?: string;
  reason?: string;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface StudentGraduation {
  id: string;
  studentId: string;
  graduationYear: string;
  graduationDate?: string;
  certificateNumber?: string;
  sklNumber?: string;
  nextInstitution?: string;
  notes?: string;
  createdBy: string;
  createdAt?: unknown;
}

export interface ActivityLog {
  id: string;
  actorUid: string;
  actorEmail?: string;
  actorName?: string;
  action: string;
  module: string;
  entityId?: string;
  summary: string;
  createdAt?: unknown;
}

export interface StudentBundle {
  student: Student;
  family?: StudentFamily;
  education?: StudentEducation;
  health?: StudentHealth;
  achievements: StudentAchievement[];
  notes: StudentNote[];
  documents: StudentDocument[];
  enrollments: StudentEnrollment[];
  promotions: StudentPromotion[];
  transfers: StudentTransfer[];
  graduation?: StudentGraduation;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Administrator',
  operator: 'Operator / Guru',
  kepala_sekolah: 'Kepala Sekolah',
  viewer: 'Viewer',
};

export const STATUS_LABELS: Record<UserStatus, string> = {
  active: 'Aktif',
  pending: 'Menunggu Persetujuan',
  disabled: 'Nonaktif',
};
