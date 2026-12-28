import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import {
  auth,
  db,
  getSecondaryAuth,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  calculateCompleteness,
  clipStr,
  DEFAULT_LOGO,
  makeIndexKey,
  makeSafeId,
  stripUndefined,
  toOptionalNum,
  toOptionalStr,
} from './validation';
import type {
  AcademicYear,
  ActivityLog,
  School,
  SchoolClass,
  Student,
  StudentAchievement,
  StudentBundle,
  StudentDocument,
  StudentEducation,
  StudentEnrollment,
  StudentFamily,
  StudentGraduation,
  StudentHealth,
  StudentNote,
  StudentPromotion,
  StudentTransfer,
  Teacher,
  UserInvite,
  UserProfile,
  UserRole,
  UserStatus,
} from '../types/bisd';

export interface ActorInfo {
  uid: string;
  email: string;
  displayName: string;
}

export async function logActivity(
  actor: ActorInfo,
  action: string,
  moduleName: string,
  summary: string,
  entityId?: string
): Promise<void> {
  const logId = makeSafeId('log');
  const path = 'activity_logs';
  try {
    await setDoc(
      doc(db, path, logId),
      stripUndefined({
        actorUid: actor.uid,
        actorEmail: clipStr(actor.email, 160),
        actorName: clipStr(actor.displayName, 120),
        action: clipStr(action, 60),
        module: clipStr(moduleName, 60),
        entityId: toOptionalStr(entityId, 128),
        summary: clipStr(summary, 400),
        createdAt: serverTimestamp(),
      })
    );
  } catch (error) {
    console.warn('Activity log skipped:', error);
  }
}

export async function fetchSchool(): Promise<School | null> {
  const path = 'schools/main';
  try {
    const snap = await getDoc(doc(db, 'schools', 'main'));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<School, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSchool(data: Omit<School, 'id' | 'updatedAt' | 'updatedBy'>, actor: ActorInfo): Promise<School> {
  const path = 'schools/main';
  try {
    const payload = stripUndefined({
      name: clipStr(data.name || 'SMK Nusantara', 160),
      npsn: toOptionalStr(data.npsn, 20),
      level: data.level,
      status: data.status,
      address: toOptionalStr(data.address, 400),
      phone: toOptionalStr(data.phone, 40),
      email: toOptionalStr(data.email, 120),
      website: toOptionalStr(data.website, 160),
      logoUrl: toOptionalStr(data.logoUrl, 500),
      principalName: toOptionalStr(data.principalName, 120),
      principalNip: toOptionalStr(data.principalNip, 40),
      activeAcademicYearId: toOptionalStr(data.activeAcademicYearId, 128),
      activeSemester: data.activeSemester,
      printFormat: data.printFormat,
      foundationName: toOptionalStr(data.foundationName, 160),
      districtCity: toOptionalStr(data.districtCity, 120),
      province: toOptionalStr(data.province, 120),
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });
    await setDoc(doc(db, 'schools', 'main'), payload);
    await logActivity(actor, 'UPDATE', 'settings', `Memperbarui profil sekolah ${data.name}`, 'main');
    return { id: 'main', ...data, updatedBy: actor.uid };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchCollectionList<T>(colName: string, maxItems = 500): Promise<T[]> {
  try {
    const q = query(collection(db, colName), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) } as T));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, colName);
  }
}

export async function fetchActivityLogs(maxItems = 100): Promise<ActivityLog[]> {
  const path = 'activity_logs';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(maxItems));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityLog, 'id'>) }));
  } catch (error) {
    // Fallback without orderBy if index isn't warm yet
    try {
      const snap = await getDocs(query(collection(db, path), limit(maxItems)));
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityLog, 'id'>) }));
    } catch (inner) {
      handleFirestoreError(inner, OperationType.LIST, path);
    }
  }
}

export async function saveAcademicYear(
  data: Omit<AcademicYear, 'id' | 'createdAt' | 'updatedAt'>,
  actor: ActorInfo,
  existingId?: string
): Promise<string> {
  const id = existingId || makeSafeId('ay');
  const path = `academic_years/${id}`;
  try {
    if (existingId) {
      await updateDoc(
        doc(db, 'academic_years', id),
        stripUndefined({
          name: clipStr(data.name, 40),
          semester: data.semester,
          startDate: toOptionalStr(data.startDate, 20),
          endDate: toOptionalStr(data.endDate, 20),
          isActive: Boolean(data.isActive),
          updatedAt: serverTimestamp(),
        })
      );
      await logActivity(actor, 'UPDATE', 'academic_years', `Memperbarui tahun pelajaran ${data.name} (${data.semester})`, id);
    } else {
      await setDoc(
        doc(db, 'academic_years', id),
        stripUndefined({
          name: clipStr(data.name, 40),
          semester: data.semester,
          startDate: toOptionalStr(data.startDate, 20),
          endDate: toOptionalStr(data.endDate, 20),
          isActive: Boolean(data.isActive),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        })
      );
      await logActivity(actor, 'CREATE', 'academic_years', `Menambah tahun pelajaran ${data.name} (${data.semester})`, id);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteAcademicYear(id: string, name: string, actor: ActorInfo): Promise<void> {
  const path = `academic_years/${id}`;
  try {
    await deleteDoc(doc(db, 'academic_years', id));
    await logActivity(actor, 'DELETE', 'academic_years', `Menghapus tahun pelajaran ${name}`, id);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface GeneratedAcademicYearItem {
  id: string;
  name: string;
  semester: 'Ganjil' | 'Genap';
  startDate: string;
  endDate: string;
  isActive: boolean;
}

export interface AcademicYearSeedOptions {
  startYear: number;
  countYears: number;
  semesterMode: 'both' | 'Ganjil' | 'Genap';
}

export function buildAcademicYearItems(options: AcademicYearSeedOptions): GeneratedAcademicYearItem[] {
  const now = new Date();
  const curYear = now.getFullYear();
  const month = now.getMonth() + 1;
  const activeStartYear = month >= 7 ? curYear : curYear - 1;
  const activeSemester: 'Ganjil' | 'Genap' = month >= 7 ? 'Ganjil' : 'Genap';

  const startYear = Math.min(2100, Math.max(2000, Math.floor(options.startYear) || curYear));
  const countYears = Math.min(20, Math.max(1, Math.floor(options.countYears) || 1));

  const items: GeneratedAcademicYearItem[] = [];
  for (let i = 0; i < countYears; i++) {
    const y = startYear + i;
    const label = `${y}/${y + 1}`;
    if (options.semesterMode === 'both' || options.semesterMode === 'Ganjil') {
      items.push({
        id: `ay_${y}_ganjil`,
        name: label,
        semester: 'Ganjil',
        startDate: `${y}-07-14`,
        endDate: `${y}-12-19`,
        isActive: y === activeStartYear && activeSemester === 'Ganjil',
      });
    }
    if (options.semesterMode === 'both' || options.semesterMode === 'Genap') {
      items.push({
        id: `ay_${y}_genap`,
        name: label,
        semester: 'Genap',
        startDate: `${y + 1}-01-05`,
        endDate: `${y + 1}-06-19`,
        isActive: y === activeStartYear && activeSemester === 'Genap',
      });
    }
  }
  return items;
}

function makeAcademicYearDocId(name: string, semester: 'Ganjil' | 'Genap'): string {
  const clean = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 48) || 'year';
  return `ay_${clean}_${semester.toLowerCase()}`;
}

export interface SeedAcademicYearsResult {
  created: number;
  updated: number;
  skipped: number;
}

export async function seedDefaultAcademicYears(
  actor: ActorInfo,
  customItems?: GeneratedAcademicYearItem[],
  options?: { overwriteExisting?: boolean; exclusiveActive?: boolean }
): Promise<SeedAcademicYearsResult> {
  const now = new Date();
  const y = now.getFullYear();
  const items = customItems ?? buildAcademicYearItems({
    startYear: y - 1,
    countYears: 3,
    semesterMode: 'both',
  });
  const overwriteExisting = Boolean(options?.overwriteExisting);
  const exclusiveActive = Boolean(options?.exclusiveActive);

  try {
    const existingSnap = await getDocs(collection(db, 'academic_years'));
    const existingById = new Map(existingSnap.docs.map((d) => [d.id, d]));
    const existingByKey = new Map(
      existingSnap.docs.map((d) => {
        const data = d.data();
        const key = `${String(data?.name || '').trim().toLowerCase()}|${String(data?.semester || '')}`;
        return [key, d];
      })
    );
    const hasExistingActive = existingSnap.docs.some((d) => Boolean(d.data()?.isActive));
    const hasNewActive = items.some((it) => it.isActive);

    const batch = writeBatch(db);
    let created = 0;
    let updated = 0;
    let skipped = 0;
    const touchedIds = new Set<string>();
    const activeDocIds = new Set<string>();

    for (const item of items) {
      const name = clipStr(item.name, 40);
      if (name.length < 4) {
        skipped++;
        continue;
      }
      const semester: 'Ganjil' | 'Genap' = item.semester === 'Genap' ? 'Genap' : 'Ganjil';
      const safeId = item.id && /^[a-zA-Z0-9_-]+$/.test(item.id)
        ? item.id.slice(0, 120)
        : makeAcademicYearDocId(name, semester);
      const key = `${name.toLowerCase()}|${semester}`;
      const matchedDoc = existingById.get(safeId) || existingByKey.get(key);
      const isActive = exclusiveActive && hasNewActive
        ? Boolean(item.isActive)
        : (hasExistingActive && !overwriteExisting ? false : Boolean(item.isActive));

      if (matchedDoc) {
        if (overwriteExisting) {
          batch.update(
            doc(db, 'academic_years', matchedDoc.id),
            stripUndefined({
              name,
              semester,
              startDate: toOptionalStr(item.startDate, 20),
              endDate: toOptionalStr(item.endDate, 20),
              isActive,
              updatedAt: serverTimestamp(),
            })
          );
          touchedIds.add(matchedDoc.id);
          if (isActive) activeDocIds.add(matchedDoc.id);
          updated++;
        } else {
          skipped++;
        }
      } else {
        const finalId = makeAcademicYearDocId(name, semester);
        const docId = existingById.has(finalId) ? makeSafeId('ay') : finalId;
        batch.set(
          doc(db, 'academic_years', docId),
          stripUndefined({
            name,
            semester,
            startDate: toOptionalStr(item.startDate, 20),
            endDate: toOptionalStr(item.endDate, 20),
            isActive,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          })
        );
        existingById.set(docId, undefined as never);
        touchedIds.add(docId);
        if (isActive) activeDocIds.add(docId);
        created++;
      }
    }

    if (exclusiveActive && hasNewActive && activeDocIds.size > 0) {
      for (const d of existingSnap.docs) {
        if (!touchedIds.has(d.id) && Boolean(d.data()?.isActive)) {
          batch.update(doc(db, 'academic_years', d.id), {
            isActive: false,
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    if (created === 0 && updated === 0) {
      return { created, updated, skipped };
    }

    await batch.commit();
    await logActivity(
      actor,
      'SEED',
      'academic_years',
      `Otomatis tahun pelajaran: ${created} baru, ${updated} diperbarui, ${skipped} dilewati.`
    );
    return { created, updated, skipped };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'academic_years');
  }
}

export async function saveTeacher(
  data: Omit<Teacher, 'id' | 'createdAt' | 'updatedAt'>,
  actor: ActorInfo,
  existingId?: string
): Promise<string> {
  const id = existingId || makeSafeId('tch');
  const path = `teachers/${id}`;
  try {
    const common = stripUndefined({
      nip: toOptionalStr(data.nip, 40),
      nuptk: toOptionalStr(data.nuptk, 40),
      fullName: clipStr(data.fullName, 160),
      gender: data.gender,
      subject: toOptionalStr(data.subject, 120),
      position: toOptionalStr(data.position, 120),
      phone: toOptionalStr(data.phone, 40),
      email: toOptionalStr(data.email, 160),
      status: data.status,
      updatedAt: serverTimestamp(),
    });
    if (existingId) {
      await updateDoc(doc(db, 'teachers', id), common);
      await logActivity(actor, 'UPDATE', 'teachers', `Memperbarui data guru ${data.fullName}`, id);
    } else {
      await setDoc(doc(db, 'teachers', id), { ...common, createdAt: serverTimestamp() });
      await logActivity(actor, 'CREATE', 'teachers', `Menambah guru ${data.fullName}`, id);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteTeacher(id: string, name: string, actor: ActorInfo): Promise<void> {
  const path = `teachers/${id}`;
  try {
    await deleteDoc(doc(db, 'teachers', id));
    await logActivity(actor, 'DELETE', 'teachers', `Menghapus guru ${name}`, id);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveClass(
  data: Omit<SchoolClass, 'id' | 'createdAt' | 'updatedAt'>,
  actor: ActorInfo,
  existingId?: string
): Promise<string> {
  const id = existingId || makeSafeId('cls');
  const path = `classes/${id}`;
  try {
    const common = stripUndefined({
      name: clipStr(data.name, 80),
      level: toOptionalStr(data.level, 20),
      major: toOptionalStr(data.major, 80),
      academicYearId: clipStr(data.academicYearId, 128),
      homeroomTeacherId: toOptionalStr(data.homeroomTeacherId, 128),
      capacity: Math.max(1, Math.min(200, Number(data.capacity) || 36)),
      updatedAt: serverTimestamp(),
    });
    if (existingId) {
      await updateDoc(doc(db, 'classes', id), common);
      await logActivity(actor, 'UPDATE', 'classes', `Memperbarui kelas ${data.name}`, id);
    } else {
      await setDoc(doc(db, 'classes', id), { ...common, createdAt: serverTimestamp() });
      await logActivity(actor, 'CREATE', 'classes', `Menambah kelas ${data.name}`, id);
    }
    return id;
  } catch (error) {
    handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteClass(id: string, name: string, actor: ActorInfo): Promise<void> {
  const path = `classes/${id}`;
  try {
    await deleteDoc(doc(db, 'classes', id));
    await logActivity(actor, 'DELETE', 'classes', `Menghapus kelas ${name}`, id);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface StudentFormPayload {
  student: Partial<Student>;
  family?: Partial<StudentFamily>;
  education?: Partial<StudentEducation>;
  health?: Partial<StudentHealth>;
  className?: string;
  academicYearName?: string;
}

export async function checkNisNisnUnique(
  nis: string,
  nisn?: string,
  excludeStudentId?: string
): Promise<{ ok: boolean; message?: string }> {
  const nisKey = makeIndexKey('nis', nis);
  try {
    const nisSnap = await getDoc(doc(db, 'nis_index', nisKey));
    if (nisSnap.exists() && nisSnap.data().studentId !== excludeStudentId) {
      return { ok: false, message: `NIS "${nis}" sudah terdaftar pada siswa lain.` };
    }
    if (nisn && nisn.trim().length > 0) {
      const nisnKey = makeIndexKey('nisn', nisn);
      const nisnSnap = await getDoc(doc(db, 'nisn_index', nisnKey));
      if (nisnSnap.exists() && nisnSnap.data().studentId !== excludeStudentId) {
        return { ok: false, message: `NISN "${nisn}" sudah terdaftar pada siswa lain.` };
      }
    }
    return { ok: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'nis_index');
  }
}

export async function saveStudentFull(
  payload: StudentFormPayload,
  actor: ActorInfo,
  existingStudent?: Student,
  canWritePII = true
): Promise<string> {
  const nis = clipStr(payload.student.nis, 40);
  const nisn = toOptionalStr(payload.student.nisn, 30);
  const fullName = clipStr(payload.student.fullName, 160);
  if (!nis) throw new Error('NIS wajib diisi.');
  if (!fullName || fullName.length < 2) throw new Error('Nama lengkap minimal 2 karakter.');

  const studentId = existingStudent?.id || makeSafeId('stu');
  const uniqueCheck = await checkNisNisnUnique(nis, nisn, existingStudent?.id);
  if (!uniqueCheck.ok) {
    throw new Error(uniqueCheck.message);
  }

  const completenessScore = calculateCompleteness(
    payload.student,
    payload.family,
    payload.education,
    payload.health
  );

  const batch = writeBatch(db);

  try {
    // 1. Maintain uniqueness index documents
    const newNisKey = makeIndexKey('nis', nis);
    if (existingStudent && existingStudent.nis !== nis) {
      batch.delete(doc(db, 'nis_index', makeIndexKey('nis', existingStudent.nis)));
    }
    if (!existingStudent || existingStudent.nis !== nis) {
      batch.set(doc(db, 'nis_index', newNisKey), {
        studentId,
        value: nis,
        createdAt: serverTimestamp(),
      });
    }

    const oldNisn = existingStudent?.nisn?.trim();
    const newNisn = nisn?.trim();
    if (oldNisn && oldNisn !== newNisn) {
      batch.delete(doc(db, 'nisn_index', makeIndexKey('nisn', oldNisn)));
    }
    if (newNisn && newNisn !== oldNisn) {
      batch.set(doc(db, 'nisn_index', makeIndexKey('nisn', newNisn)), {
        studentId,
        value: newNisn,
        createdAt: serverTimestamp(),
      });
    }

    // 2. Core student doc
    const studentFields = stripUndefined({
      nis,
      nisn,
      nik: toOptionalStr(payload.student.nik, 30),
      fullName,
      nickname: toOptionalStr(payload.student.nickname, 80),
      gender: payload.student.gender === 'P' ? 'P' : 'L',
      birthPlace: toOptionalStr(payload.student.birthPlace, 100),
      birthDate: toOptionalStr(payload.student.birthDate, 20),
      religion: toOptionalStr(payload.student.religion, 40),
      nationality: toOptionalStr(payload.student.nationality || 'Indonesia', 60),
      childOrder: toOptionalNum(payload.student.childOrder),
      siblingsCount: toOptionalNum(payload.student.siblingsCount),
      address: toOptionalStr(payload.student.address, 400),
      phone: toOptionalStr(payload.student.phone, 40),
      email: toOptionalStr(payload.student.email, 160),
      photoUrl: toOptionalStr(payload.student.photoUrl, 500),
      status: payload.student.status || 'Aktif',
      enrollmentType: payload.student.enrollmentType === 'pindahan' ? 'pindahan' : 'baru',
      entryYear: toOptionalStr(payload.student.entryYear || payload.education?.entryYear, 12),
      initialClassName: toOptionalStr(payload.student.initialClassName || payload.education?.initialClass || payload.className, 80),
      currentClassId: toOptionalStr(payload.student.currentClassId, 128),
      currentAcademicYearId: toOptionalStr(payload.student.currentAcademicYearId, 128),
      completenessScore,
      archived: Boolean(payload.student.archived),
      updatedAt: serverTimestamp(),
    });

    if (existingStudent) {
      batch.update(doc(db, 'students', studentId), studentFields);
    } else {
      batch.set(doc(db, 'students', studentId), {
        ...studentFields,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
      });
    }

    // 3. Family (isolated PII)
    if (canWritePII && payload.family) {
      const f = payload.family;
      batch.set(
        doc(db, 'student_families', studentId),
        stripUndefined({
          studentId,
          fatherName: toOptionalStr(f.fatherName, 160),
          fatherNik: toOptionalStr(f.fatherNik, 30),
          fatherBirthPlace: toOptionalStr(f.fatherBirthPlace, 100),
          fatherBirthDate: toOptionalStr(f.fatherBirthDate, 20),
          fatherEducation: toOptionalStr(f.fatherEducation, 80),
          fatherOccupation: toOptionalStr(f.fatherOccupation, 120),
          fatherIncome: toOptionalStr(f.fatherIncome, 80),
          fatherPhone: toOptionalStr(f.fatherPhone, 40),
          fatherAddress: toOptionalStr(f.fatherAddress, 400),
          fatherStatus: toOptionalStr(f.fatherStatus || 'Hidup', 40),
          motherName: toOptionalStr(f.motherName, 160),
          motherNik: toOptionalStr(f.motherNik, 30),
          motherBirthPlace: toOptionalStr(f.motherBirthPlace, 100),
          motherBirthDate: toOptionalStr(f.motherBirthDate, 20),
          motherEducation: toOptionalStr(f.motherEducation, 80),
          motherOccupation: toOptionalStr(f.motherOccupation, 120),
          motherIncome: toOptionalStr(f.motherIncome, 80),
          motherPhone: toOptionalStr(f.motherPhone, 40),
          motherAddress: toOptionalStr(f.motherAddress, 400),
          motherStatus: toOptionalStr(f.motherStatus || 'Hidup', 40),
          guardianName: toOptionalStr(f.guardianName, 160),
          guardianRelation: toOptionalStr(f.guardianRelation, 80),
          guardianEducation: toOptionalStr(f.guardianEducation, 80),
          guardianOccupation: toOptionalStr(f.guardianOccupation, 120),
          guardianPhone: toOptionalStr(f.guardianPhone, 40),
          guardianAddress: toOptionalStr(f.guardianAddress, 400),
          updatedAt: serverTimestamp(),
        })
      );
    }

    // 4. Education
    if (payload.education) {
      const e = payload.education;
      batch.set(
        doc(db, 'student_education', studentId),
        stripUndefined({
          studentId,
          originSchool: toOptionalStr(e.originSchool, 160),
          originNpsn: toOptionalStr(e.originNpsn, 20),
          diplomaNumber: toOptionalStr(e.diplomaNumber, 80),
          diplomaDate: toOptionalStr(e.diplomaDate, 20),
          acceptedDate: toOptionalStr(e.acceptedDate, 20),
          registrationNumber: toOptionalStr(e.registrationNumber, 80),
          admissionPath: toOptionalStr(e.admissionPath, 80),
          initialClass: toOptionalStr(e.initialClass || payload.className, 80),
          entryYear: toOptionalStr(e.entryYear || payload.student.entryYear, 12),
          updatedAt: serverTimestamp(),
        })
      );
    }

    // 5. Health (isolated PII)
    if (canWritePII && payload.health) {
      const h = payload.health;
      batch.set(
        doc(db, 'student_health', studentId),
        stripUndefined({
          studentId,
          bloodType: toOptionalStr(h.bloodType, 10),
          heightCm: toOptionalNum(h.heightCm),
          weightKg: toOptionalNum(h.weightKg),
          illnessHistory: toOptionalStr(h.illnessHistory, 500),
          physicalDisability: toOptionalStr(h.physicalDisability, 300),
          specialNeeds: toOptionalStr(h.specialNeeds, 300),
          notes: toOptionalStr(h.notes, 500),
          updatedAt: serverTimestamp(),
        })
      );
    }

    // 6. Auto-create initial enrollment on new student if class & year assigned
    if (!existingStudent && payload.student.currentClassId && payload.student.currentAcademicYearId) {
      const enrollId = makeSafeId('enr');
      batch.set(
        doc(db, 'student_enrollments', enrollId),
        stripUndefined({
          studentId,
          academicYearId: clipStr(payload.student.currentAcademicYearId, 128),
          classId: clipStr(payload.student.currentClassId, 128),
          className: toOptionalStr(payload.className, 80),
          academicYearName: toOptionalStr(payload.academicYearName, 40),
          status: 'Aktif',
          startDate: toOptionalStr(payload.education?.acceptedDate || new Date().toISOString().slice(0, 10), 20),
          notes: payload.student.enrollmentType === 'pindahan' ? 'Penempatan awal siswa pindahan' : 'Penempatan awal siswa baru',
          createdBy: actor.uid,
          createdAt: serverTimestamp(),
        })
      );
    }

    await batch.commit();
    await logActivity(
      actor,
      existingStudent ? 'UPDATE' : 'CREATE',
      'students',
      existingStudent ? `Memperbarui buku induk siswa ${fullName} (NIS: ${nis})` : `Menambah siswa baru ${fullName} (NIS: ${nis})`,
      studentId
    );
    return studentId;
  } catch (error) {
    handleFirestoreError(error, existingStudent ? OperationType.UPDATE : OperationType.CREATE, `students/${studentId}`);
  }
}

export async function archiveStudent(student: Student, archived: boolean, actor: ActorInfo): Promise<void> {
  const path = `students/${student.id}`;
  try {
    await updateDoc(doc(db, 'students', student.id), {
      archived,
      updatedAt: serverTimestamp(),
    });
    await logActivity(
      actor,
      archived ? 'ARCHIVE' : 'RESTORE',
      'students',
      `${archived ? 'Mengarsipkan' : 'Memulihkan'} siswa ${student.fullName} (NIS: ${student.nis})`,
      student.id
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteStudentHard(student: Student, actor: ActorInfo): Promise<void> {
  const path = `students/${student.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'students', student.id));
    batch.delete(doc(db, 'nis_index', makeIndexKey('nis', student.nis)));
    if (student.nisn) {
      batch.delete(doc(db, 'nisn_index', makeIndexKey('nisn', student.nisn)));
    }
    await batch.commit();
    await logActivity(actor, 'DELETE', 'students', `Menghapus permanen siswa ${student.fullName} (NIS: ${student.nis})`, student.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchStudentBundle(student: Student, canReadPII: boolean): Promise<StudentBundle> {
  const id = student.id;
  try {
    const [
      familySnap,
      educationSnap,
      healthSnap,
      achSnap,
      noteSnap,
      docSnap,
      enrollSnap,
      promoSnap,
      transferSnap,
      gradSnap,
    ] = await Promise.all([
      canReadPII ? getDoc(doc(db, 'student_families', id)) : Promise.resolve(null),
      getDoc(doc(db, 'student_education', id)),
      canReadPII ? getDoc(doc(db, 'student_health', id)) : Promise.resolve(null),
      getDocs(query(collection(db, 'student_achievements'), where('studentId', '==', id), limit(50))),
      canReadPII ? getDocs(query(collection(db, 'student_notes'), where('studentId', '==', id), limit(50))) : Promise.resolve(null),
      canReadPII ? getDocs(query(collection(db, 'student_documents'), where('studentId', '==', id), limit(50))) : Promise.resolve(null),
      getDocs(query(collection(db, 'student_enrollments'), where('studentId', '==', id), limit(50))),
      getDocs(query(collection(db, 'student_promotions'), where('studentId', '==', id), limit(50))),
      getDocs(query(collection(db, 'student_transfers'), where('studentId', '==', id), limit(30))),
      getDocs(query(collection(db, 'student_graduations'), where('studentId', '==', id), limit(5))),
    ]);

    return {
      student,
      family: familySnap && familySnap.exists() ? (familySnap.data() as StudentFamily) : undefined,
      education: educationSnap.exists() ? (educationSnap.data() as StudentEducation) : undefined,
      health: healthSnap && healthSnap.exists() ? (healthSnap.data() as StudentHealth) : undefined,
      achievements: achSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudentAchievement, 'id'>) })),
      notes: noteSnap ? noteSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudentNote, 'id'>) })) : [],
      documents: docSnap ? docSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudentDocument, 'id'>) })) : [],
      enrollments: enrollSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudentEnrollment, 'id'>) })),
      promotions: promoSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudentPromotion, 'id'>) })),
      transfers: transferSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudentTransfer, 'id'>) })),
      graduation: gradSnap.docs[0] ? { id: gradSnap.docs[0].id, ...(gradSnap.docs[0].data() as Omit<StudentGraduation, 'id'>) } : undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `students/${id}`);
  }
}

export async function addAchievement(
  data: Omit<StudentAchievement, 'id' | 'createdBy' | 'createdAt'>,
  actor: ActorInfo
): Promise<string> {
  const id = makeSafeId('ach');
  try {
    await setDoc(
      doc(db, 'student_achievements', id),
      stripUndefined({
        studentId: data.studentId,
        activity: clipStr(data.activity, 180),
        category: toOptionalStr(data.category, 80),
        level: toOptionalStr(data.level, 60),
        rank: toOptionalStr(data.rank, 60),
        year: toOptionalStr(data.year, 10),
        organizer: toOptionalStr(data.organizer, 160),
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
      })
    );
    await logActivity(actor, 'CREATE', 'achievements', `Menambah prestasi "${data.activity}"`, id);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `student_achievements/${id}`);
  }
}

export async function deleteAchievement(id: string, actor: ActorInfo): Promise<void> {
  try {
    await deleteDoc(doc(db, 'student_achievements', id));
    await logActivity(actor, 'DELETE', 'achievements', `Menghapus prestasi`, id);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `student_achievements/${id}`);
  }
}

export async function addNote(
  data: Omit<StudentNote, 'id' | 'createdBy' | 'createdAt'>,
  actor: ActorInfo
): Promise<string> {
  const id = makeSafeId('note');
  try {
    await setDoc(
      doc(db, 'student_notes', id),
      stripUndefined({
        studentId: data.studentId,
        title: clipStr(data.title, 140),
        content: clipStr(data.content, 1500),
        category: toOptionalStr(data.category, 60),
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
      })
    );
    await logActivity(actor, 'CREATE', 'notes', `Menambah catatan "${data.title}"`, id);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `student_notes/${id}`);
  }
}

export async function deleteNote(id: string, actor: ActorInfo): Promise<void> {
  try {
    await deleteDoc(doc(db, 'student_notes', id));
    await logActivity(actor, 'DELETE', 'notes', 'Menghapus catatan siswa', id);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `student_notes/${id}`);
  }
}

export async function addDocumentMeta(
  data: Omit<StudentDocument, 'id' | 'createdBy' | 'createdAt'>,
  actor: ActorInfo
): Promise<string> {
  const id = makeSafeId('doc');
  try {
    await setDoc(
      doc(db, 'student_documents', id),
      stripUndefined({
        studentId: data.studentId,
        docType: toOptionalStr(data.docType, 80),
        fileName: clipStr(data.fileName, 200),
        mimeType: toOptionalStr(data.mimeType, 100),
        sizeBytes: toOptionalNum(data.sizeBytes),
        storageRef: toOptionalStr(data.storageRef, 300),
        notes: toOptionalStr(data.notes, 300),
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
      })
    );
    await logActivity(actor, 'CREATE', 'documents', `Mengunggah metadata dokumen "${data.fileName}"`, id);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `student_documents/${id}`);
  }
}

export async function deleteDocumentMeta(id: string, actor: ActorInfo): Promise<void> {
  try {
    await deleteDoc(doc(db, 'student_documents', id));
    await logActivity(actor, 'DELETE', 'documents', 'Menghapus metadata dokumen siswa', id);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `student_documents/${id}`);
  }
}

export async function processMassPromotion(
  items: Array<{
    student: Student;
    decision: 'Naik' | 'Tinggal';
    targetClass: SchoolClass;
    targetYear: AcademicYear;
    fromClassName?: string;
    activeEnrollmentId?: string;
  }>,
  actor: ActorInfo
): Promise<{ success: number; skipped: number; errors: string[] }> {
  let success = 0;
  let skipped = 0;
  const errors: string[] = [];

  for (const item of items) {
    try {
      // Guard: prevent double active enrollment in the same target academic year
      const dupSnap = await getDocs(
        query(
          collection(db, 'student_enrollments'),
          where('studentId', '==', item.student.id),
          where('academicYearId', '==', item.targetYear.id),
          where('status', '==', 'Aktif'),
          limit(2)
        )
      );
      if (!dupSnap.empty) {
        skipped++;
        errors.push(`${item.student.fullName} sudah memiliki kelas aktif di ${item.targetYear.name} (${item.targetYear.semester}).`);
        continue;
      }

      const batch = writeBatch(db);
      const today = new Date().toISOString().slice(0, 10);

      if (item.activeEnrollmentId) {
        batch.update(doc(db, 'student_enrollments', item.activeEnrollmentId), {
          status: item.decision,
          endDate: today,
          notes: item.decision === 'Naik' ? `Naik ke ${item.targetClass.name}` : `Tinggal kelas di ${item.targetClass.name}`,
        });
      }

      const promoId = makeSafeId('prm');
      batch.set(
        doc(db, 'student_promotions', promoId),
        stripUndefined({
          studentId: item.student.id,
          fromAcademicYearId: item.student.currentAcademicYearId,
          toAcademicYearId: item.targetYear.id,
          fromClassId: item.student.currentClassId,
          toClassId: item.targetClass.id,
          fromClassName: item.fromClassName,
          toClassName: item.targetClass.name,
          decision: item.decision,
          promotedAt: today,
          createdBy: actor.uid,
          createdAt: serverTimestamp(),
        })
      );

      const newEnrollId = makeSafeId('enr');
      batch.set(
        doc(db, 'student_enrollments', newEnrollId),
        stripUndefined({
          studentId: item.student.id,
          academicYearId: item.targetYear.id,
          classId: item.targetClass.id,
          className: item.targetClass.name,
          academicYearName: `${item.targetYear.name} ${item.targetYear.semester}`,
          status: 'Aktif',
          startDate: today,
          notes: `${item.decision} kelas dari ${item.fromClassName || 'sebelumnya'}`,
          createdBy: actor.uid,
          createdAt: serverTimestamp(),
        })
      );

      batch.update(doc(db, 'students', item.student.id), {
        currentClassId: item.targetClass.id,
        currentAcademicYearId: item.targetYear.id,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      success++;
    } catch (err) {
      errors.push(`${item.student.fullName}: ${err instanceof Error ? err.message : 'Gagal diproses'}`);
    }
  }

  await logActivity(
    actor,
    'PROMOTE',
    'promotions',
    `Proses kenaikan kelas massal: ${success} berhasil, ${skipped} dilewati.`
  );
  return { success, skipped, errors };
}

export async function recordTransfer(
  data: {
    student: Student;
    type: 'Masuk' | 'Keluar';
    schoolName: string;
    npsn?: string;
    transferDate: string;
    letterNumber?: string;
    reason?: string;
    notes?: string;
  },
  actor: ActorInfo
): Promise<string> {
  const id = makeSafeId('trf');
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'student_transfers', id),
      stripUndefined({
        studentId: data.student.id,
        type: data.type,
        schoolName: clipStr(data.schoolName, 160),
        npsn: toOptionalStr(data.npsn, 20),
        transferDate: clipStr(data.transferDate, 20),
        letterNumber: toOptionalStr(data.letterNumber, 100),
        reason: toOptionalStr(data.reason, 400),
        notes: toOptionalStr(data.notes, 400),
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
      })
    );

    if (data.type === 'Keluar') {
      batch.update(doc(db, 'students', data.student.id), {
        status: 'Pindah',
        updatedAt: serverTimestamp(),
      });
      const activeEnr = await getDocs(
        query(
          collection(db, 'student_enrollments'),
          where('studentId', '==', data.student.id),
          where('status', '==', 'Aktif'),
          limit(5)
        )
      );
      activeEnr.docs.forEach((d) => {
        batch.update(d.ref, { status: 'Pindah', endDate: data.transferDate });
      });
    } else {
      batch.update(doc(db, 'students', data.student.id), {
        status: 'Aktif',
        enrollmentType: 'pindahan',
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    await logActivity(
      actor,
      'TRANSFER',
      'transfers',
      `Mutasi ${data.type} untuk ${data.student.fullName} (${data.schoolName})`,
      id
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `student_transfers/${id}`);
  }
}

export async function recordGraduation(
  data: {
    student: Student;
    graduationYear: string;
    graduationDate?: string;
    certificateNumber?: string;
    sklNumber?: string;
    nextInstitution?: string;
    notes?: string;
  },
  actor: ActorInfo
): Promise<string> {
  const id = makeSafeId('grd');
  try {
    const batch = writeBatch(db);
    batch.set(
      doc(db, 'student_graduations', id),
      stripUndefined({
        studentId: data.student.id,
        graduationYear: clipStr(data.graduationYear, 12),
        graduationDate: toOptionalStr(data.graduationDate, 20),
        certificateNumber: toOptionalStr(data.certificateNumber, 100),
        sklNumber: toOptionalStr(data.sklNumber, 100),
        nextInstitution: toOptionalStr(data.nextInstitution, 160),
        notes: toOptionalStr(data.notes, 400),
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
      })
    );

    batch.update(doc(db, 'students', data.student.id), {
      status: 'Lulus',
      updatedAt: serverTimestamp(),
    });

    const activeEnr = await getDocs(
      query(
        collection(db, 'student_enrollments'),
        where('studentId', '==', data.student.id),
        where('status', '==', 'Aktif'),
        limit(5)
      )
    );
    activeEnr.docs.forEach((d) => {
      batch.update(d.ref, { status: 'Lulus', endDate: data.graduationDate || new Date().toISOString().slice(0, 10) });
    });

    await batch.commit();
    await logActivity(
      actor,
      'GRADUATE',
      'graduations',
      `Meluluskan siswa ${data.student.fullName} (Angkatan ${data.graduationYear})`,
      id
    );
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `student_graduations/${id}`);
  }
}

export async function updateUserRoleStatus(
  targetUid: string,
  role: UserRole,
  status: UserStatus,
  actor: ActorInfo
): Promise<void> {
  if (targetUid === actor.uid) {
    throw new Error('Demi keamanan, pengguna tidak dapat mengubah role sendiri.');
  }
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      role,
      status,
      updatedAt: serverTimestamp(),
    });
    await logActivity(actor, 'UPDATE', 'users', `Mengubah role/status pengguna (${role} / ${status})`, targetUid);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function createUserInvite(
  data: { email: string; displayName?: string; role: UserRole },
  actor: ActorInfo
): Promise<string> {
  const id = makeSafeId('inv');
  try {
    await setDoc(
      doc(db, 'user_invites', id),
      stripUndefined({
        email: clipStr(data.email.toLowerCase(), 160),
        displayName: toOptionalStr(data.displayName, 120),
        role: data.role,
        status: 'invited',
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      })
    );
    await logActivity(actor, 'CREATE', 'users', `Mengundang ${data.email} sebagai ${data.role}`, id);
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `user_invites/${id}`);
  }
}

export async function createStaffAccountByAdmin(
  data: {
    displayName: string;
    email: string;
    password: string;
    role: UserRole;
  },
  actor: ActorInfo
): Promise<{ uid: string; email: string; displayName: string; role: UserRole }> {
  const email = clipStr(data.email.toLowerCase(), 160);
  const displayName = clipStr(data.displayName, 120);
  if (!email || !email.includes('@')) {
    throw new Error('Format email tidak valid.');
  }
  if (displayName.length < 2) {
    throw new Error('Nama lengkap minimal 2 karakter.');
  }
  if (!data.password || data.password.length < 6) {
    throw new Error('Kata sandi minimal 6 karakter.');
  }

  const secondaryAuth = getSecondaryAuth();
  let newUid = '';
  try {
    const cred = await createUserWithEmailAndPassword(secondaryAuth, email, data.password);
    newUid = cred.user.uid;
    try {
      await updateProfile(cred.user, { displayName });
    } catch {
      // Non-fatal: displayName is stored in Firestore profile below
    }
  } finally {
    try {
      await firebaseSignOut(secondaryAuth);
    } catch {
      // Ensure secondary session never lingers
    }
  }

  try {
    // Write user profile as the currently logged-in Admin (never stores password)
    await setDoc(doc(db, 'users', newUid), {
      uid: newUid,
      email,
      displayName,
      role: data.role,
      status: 'active',
      photoUrl: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity(
      actor,
      'CREATE',
      'users',
      `Membuat akun login ${email} dengan role ${data.role}`,
      newUid
    );
    return { uid: newUid, email, displayName, role: data.role };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${newUid}`);
  }
}

export async function sendStaffPasswordReset(email: string, actor: ActorInfo): Promise<void> {
  const cleanEmail = clipStr(email.toLowerCase(), 160);
  if (!cleanEmail || !cleanEmail.includes('@')) {
    throw new Error('Email pengguna tidak valid.');
  }
  await sendPasswordResetEmail(auth, cleanEmail);
  await logActivity(actor, 'RESET_PASSWORD', 'users', `Mengirim email reset sandi ke ${cleanEmail}`);
}

export async function seedInitialDemoData(actor: ActorInfo): Promise<{ seeded: boolean; message: string }> {
  try {
    const metaRef = doc(db, 'meta', 'seed_status');
    const metaSnap = await getDoc(metaRef);
    if (metaSnap.exists() && metaSnap.data().seeded) {
      return { seeded: false, message: 'Data contoh sudah pernah dimuat sebelumnya.' };
    }

    const [
      yearsSnap,
      teachersSnap,
      classesSnap,
      studentsSnap,
      enrollmentsSnap,
      graduationsSnap,
      transfersSnap,
    ] = await Promise.all([
      getDocs(collection(db, 'academic_years')),
      getDocs(collection(db, 'teachers')),
      getDocs(collection(db, 'classes')),
      getDocs(collection(db, 'students')),
      getDocs(collection(db, 'student_enrollments')),
      getDocs(collection(db, 'student_graduations')),
      getDocs(collection(db, 'student_transfers')),
    ]);

    const existingYears = new Set(yearsSnap.docs.map((d) => d.id));
    const existingTeachers = new Set(teachersSnap.docs.map((d) => d.id));
    const existingClasses = new Set(classesSnap.docs.map((d) => d.id));
    const existingStudents = new Set(studentsSnap.docs.map((d) => d.id));
    const existingEnrollments = new Set(enrollmentsSnap.docs.map((d) => d.id));
    const existingGraduations = new Set(graduationsSnap.docs.map((d) => d.id));
    const existingTransfers = new Set(transfersSnap.docs.map((d) => d.id));

    const batch = writeBatch(db);
    const today = new Date().toISOString().slice(0, 10);

    // 1. School
    batch.set(doc(db, 'schools', 'main'), {
      name: 'SMK Negeri 1 Nusantara',
      npsn: '20109988',
      level: 'SMK',
      status: 'Negeri',
      address: 'Jl. Pendidikan No. 45, Kelurahan Harapan, Kec. Sukamaju',
      districtCity: 'Kota Bandung',
      province: 'Jawa Barat',
      phone: '(022) 7201234',
      email: 'info@smkn1nusantara.sch.id',
      website: 'https://smkn1nusantara.sch.id',
      logoUrl: DEFAULT_LOGO,
      principalName: 'Drs. H. Hendra Gunawan, M.Pd.',
      principalNip: '196805141994031008',
      activeAcademicYearId: 'ay_2025_ganjil',
      activeSemester: 'Ganjil',
      printFormat: 'A4',
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });

    // 2. Academic Years (skip if already created by auto-generator or user)
    if (!existingYears.has('ay_2024_genap')) {
      batch.set(doc(db, 'academic_years', 'ay_2024_genap'), {
        name: '2024/2025',
        semester: 'Genap',
        startDate: '2025-01-06',
        endDate: '2025-06-20',
        isActive: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    if (!existingYears.has('ay_2025_ganjil')) {
      const hasAnyActive = yearsSnap.docs.some((d) => Boolean(d.data()?.isActive));
      batch.set(doc(db, 'academic_years', 'ay_2025_ganjil'), {
        name: '2025/2026',
        semester: 'Ganjil',
        startDate: '2025-07-14',
        endDate: '2025-12-19',
        isActive: !hasAnyActive,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 3. Teachers
    const demoTeachers: Array<{ id: string; nip: string; fullName: string; gender: 'L' | 'P'; subject: string; position: string; phone: string }> = [
      { id: 'tch_budi', nip: '198103122006041011', fullName: 'Budi Santoso, S.Pd., M.Kom.', gender: 'L', subject: 'Rekayasa Perangkat Lunak', position: 'Wali Kelas X RPL 1', phone: '081220011001' },
      { id: 'tch_siti', nip: '198607222010012015', fullName: 'Siti Rahmawati, S.Pd.', gender: 'P', subject: 'Bahasa Indonesia', position: 'Wali Kelas XI RPL 1', phone: '081220011002' },
      { id: 'tch_agus', nip: '197911052005011009', fullName: 'Agus Setiawan, S.T.', gender: 'L', subject: 'Teknik Komputer & Jaringan', position: 'Wali Kelas XII TKJ 1', phone: '081220011003' },
    ];
    for (const t of demoTeachers) {
      if (existingTeachers.has(t.id)) continue;
      batch.set(doc(db, 'teachers', t.id), {
        nip: t.nip,
        fullName: t.fullName,
        gender: t.gender,
        subject: t.subject,
        position: t.position,
        phone: t.phone,
        status: 'Aktif',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 4. Classes (omit id field to satisfy isValidSchoolClass hasOnly rule)
    const demoClasses = [
      { id: 'cls_x_rpl1', name: 'X RPL 1', level: '10', major: 'Rekayasa Perangkat Lunak', academicYearId: 'ay_2025_ganjil', homeroomTeacherId: 'tch_budi', capacity: 36 },
      { id: 'cls_xi_rpl1', name: 'XI RPL 1', level: '11', major: 'Rekayasa Perangkat Lunak', academicYearId: 'ay_2025_ganjil', homeroomTeacherId: 'tch_siti', capacity: 36 },
      { id: 'cls_xii_tkj1', name: 'XII TKJ 1', level: '12', major: 'Teknik Komputer & Jaringan', academicYearId: 'ay_2025_ganjil', homeroomTeacherId: 'tch_agus', capacity: 36 },
    ];
    for (const c of demoClasses) {
      if (existingClasses.has(c.id)) continue;
      batch.set(doc(db, 'classes', c.id), {
        name: c.name,
        level: c.level,
        major: c.major,
        academicYearId: c.academicYearId,
        homeroomTeacherId: c.homeroomTeacherId,
        capacity: c.capacity,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // 5. Compact Demo Students (8 students spanning Aktif, Baru, Pindahan, Lulus, Keluar)
    const demoStudents: Array<{
      id: string; nis: string; nisn: string; fullName: string; gender: 'L' | 'P';
      birthPlace: string; birthDate: string; religion: string; address: string; phone: string;
      status: 'Aktif' | 'Lulus' | 'Pindah' | 'Keluar'; enrollmentType: 'baru' | 'pindahan';
      entryYear: string; classId: string; className: string; fatherName: string; motherName: string; originSchool: string;
    }> = [
      { id: 'stu_demo_01', nis: '2025001', nisn: '0098112201', fullName: 'Rizky Pratama Putra', gender: 'L', birthPlace: 'Bandung', birthDate: '2009-04-12', religion: 'Islam', address: 'Jl. Melati No. 12, Bandung', phone: '081311100001', status: 'Aktif', enrollmentType: 'baru', entryYear: '2025', classId: 'cls_x_rpl1', className: 'X RPL 1', fatherName: 'Dedi Pratama', motherName: 'Sri Wahyuni', originSchool: 'SMPN 5 Bandung' },
      { id: 'stu_demo_02', nis: '2025002', nisn: '0098112202', fullName: 'Nadia Safitri', gender: 'P', birthPlace: 'Garut', birthDate: '2009-08-21', religion: 'Islam', address: 'Jl. Anggrek No. 7, Bandung', phone: '081311100002', status: 'Aktif', enrollmentType: 'baru', entryYear: '2025', classId: 'cls_x_rpl1', className: 'X RPL 1', fatherName: 'Hendra Wijaya', motherName: 'Lina Marlina', originSchool: 'MTsN 1 Garut' },
      { id: 'stu_demo_03', nis: '2025003', nisn: '0098112203', fullName: 'Dimas Aditya Mahendra', gender: 'L', birthPlace: 'Cimahi', birthDate: '2009-01-19', religion: 'Kristen Protestan', address: 'Jl. Flamboyan No. 18, Cimahi', phone: '081311100003', status: 'Aktif', enrollmentType: 'pindahan', entryYear: '2025', classId: 'cls_x_rpl1', className: 'X RPL 1', fatherName: 'Yohanes Mahendra', motherName: 'Martha Sari', originSchool: 'SMPN 2 Cimahi' },
      { id: 'stu_demo_04', nis: '2024011', nisn: '0087112204', fullName: 'Aulia Rahmadhani', gender: 'P', birthPlace: 'Sumedang', birthDate: '2008-05-03', religion: 'Islam', address: 'Jl. Cempaka No. 4, Bandung', phone: '081311100004', status: 'Aktif', enrollmentType: 'baru', entryYear: '2024', classId: 'cls_xi_rpl1', className: 'XI RPL 1', fatherName: 'Taufik Hidayat', motherName: 'Neni Kartika', originSchool: 'SMPN 1 Sumedang' },
      { id: 'stu_demo_05', nis: '2024012', nisn: '0087112205', fullName: 'Fajar Nugroho', gender: 'L', birthPlace: 'Tasikmalaya', birthDate: '2008-11-15', religion: 'Islam', address: 'Jl. Diponegoro No. 22, Bandung', phone: '081311100005', status: 'Aktif', enrollmentType: 'baru', entryYear: '2024', classId: 'cls_xi_rpl1', className: 'XI RPL 1', fatherName: 'Bambang Nugroho', motherName: 'Rini Astuti', originSchool: 'SMPN 3 Tasikmalaya' },
      { id: 'stu_demo_06', nis: '2023021', nisn: '0076112206', fullName: 'Putri Ayu Lestari', gender: 'P', birthPlace: 'Bandung', birthDate: '2007-02-28', religion: 'Islam', address: 'Jl. Sukajadi No. 89, Bandung', phone: '081311100006', status: 'Lulus', enrollmentType: 'baru', entryYear: '2023', classId: 'cls_xii_tkj1', className: 'XII TKJ 1', fatherName: 'Suparman', motherName: 'Dewi Lestari', originSchool: 'SMPN 9 Bandung' },
      { id: 'stu_demo_07', nis: '2023022', nisn: '0076112207', fullName: 'Kevin Hartanto', gender: 'L', birthPlace: 'Jakarta', birthDate: '2007-07-09', religion: 'Katolik', address: 'Jl. Setiabudi No. 14, Bandung', phone: '081311100007', status: 'Pindah', enrollmentType: 'baru', entryYear: '2023', classId: 'cls_xii_tkj1', className: 'XII TKJ 1', fatherName: 'Robert Hartanto', motherName: 'Veronica', originSchool: 'SMP Santo Aloysius' },
      { id: 'stu_demo_08', nis: '2024015', nisn: '0087112208', fullName: 'Intan Permata', gender: 'P', birthPlace: 'Cirebon', birthDate: '2008-09-30', religion: 'Islam', address: 'Jl. Buah Batu No. 50, Bandung', phone: '081311100008', status: 'Keluar', enrollmentType: 'pindahan', entryYear: '2024', classId: 'cls_xi_rpl1', className: 'XI RPL 1', fatherName: 'Surya Permana', motherName: 'Ratna Sari', originSchool: 'SMPN 4 Cirebon' },
    ];

    const indexSnaps = await Promise.all(
      demoStudents.flatMap((s) => [
        getDoc(doc(db, 'nis_index', makeIndexKey('nis', s.nis))),
        getDoc(doc(db, 'nisn_index', makeIndexKey('nisn', s.nisn))),
      ])
    );

    for (let i = 0; i < demoStudents.length; i++) {
      const s = demoStudents[i];
      const nisExists = indexSnaps[i * 2].exists();
      const nisnExists = indexSnaps[i * 2 + 1].exists();

      if (!existingStudents.has(s.id) && !nisExists && !nisnExists) {
        batch.set(doc(db, 'students', s.id), {
          nis: s.nis,
          nisn: s.nisn,
          fullName: s.fullName,
          gender: s.gender,
          birthPlace: s.birthPlace,
          birthDate: s.birthDate,
          religion: s.religion,
          nationality: 'Indonesia',
          address: s.address,
          phone: s.phone,
          status: s.status,
          enrollmentType: s.enrollmentType,
          entryYear: s.entryYear,
          initialClassName: s.className,
          currentClassId: s.classId,
          currentAcademicYearId: 'ay_2025_ganjil',
          completenessScore: 88,
          archived: false,
          createdBy: actor.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'nis_index', makeIndexKey('nis', s.nis)), {
          studentId: s.id,
          value: s.nis,
          createdAt: serverTimestamp(),
        });
        batch.set(doc(db, 'nisn_index', makeIndexKey('nisn', s.nisn)), {
          studentId: s.id,
          value: s.nisn,
          createdAt: serverTimestamp(),
        });
        batch.set(doc(db, 'student_families', s.id), {
          studentId: s.id,
          fatherName: s.fatherName,
          fatherEducation: 'D4/S1',
          fatherOccupation: 'Karyawan Swasta',
          fatherIncome: 'Rp 3.000.000 - Rp 4.999.999',
          fatherStatus: 'Hidup',
          motherName: s.motherName,
          motherEducation: 'SMA/SMK/MA',
          motherOccupation: 'Ibu Rumah Tangga',
          motherStatus: 'Hidup',
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'student_education', s.id), {
          studentId: s.id,
          originSchool: s.originSchool,
          acceptedDate: `${s.entryYear}-07-15`,
          admissionPath: s.enrollmentType === 'pindahan' ? 'Mutasi Masuk' : 'Zonasi',
          initialClass: s.className,
          entryYear: s.entryYear,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'student_health', s.id), {
          studentId: s.id,
          bloodType: 'O',
          heightCm: s.gender === 'L' ? 168 : 158,
          weightKg: s.gender === 'L' ? 58 : 49,
          updatedAt: serverTimestamp(),
        });
      }

      const enrId = `enr_${s.id}`;
      if (!existingEnrollments.has(enrId) && (!nisExists && !nisnExists || existingStudents.has(s.id))) {
        batch.set(doc(db, 'student_enrollments', enrId), {
          studentId: s.id,
          academicYearId: 'ay_2025_ganjil',
          classId: s.classId,
          className: s.className,
          academicYearName: '2025/2026 Ganjil',
          status: s.status === 'Aktif' ? 'Aktif' : s.status,
          startDate: today,
          createdBy: actor.uid,
          createdAt: serverTimestamp(),
        });
      }
    }

    if (!existingGraduations.has('grd_demo_06')) {
      batch.set(doc(db, 'student_graduations', 'grd_demo_06'), {
        studentId: 'stu_demo_06',
        graduationYear: '2025',
        graduationDate: '2025-05-05',
        certificateNumber: 'DN-02/M-SMK/2025/0012',
        sklNumber: '421.5/102/SKL/2025',
        nextInstitution: 'Politeknik Negeri Bandung',
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
      });
    }

    if (!existingTransfers.has('trf_demo_07')) {
      batch.set(doc(db, 'student_transfers', 'trf_demo_07'), {
        studentId: 'stu_demo_07',
        type: 'Keluar',
        schoolName: 'SMKN 1 Surabaya',
        npsn: '20532200',
        transferDate: '2025-03-12',
        letterNumber: '421.5/044/MUT/2025',
        reason: 'Mengikuti kepindahan tugas orang tua',
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
      });
    }

    batch.set(metaRef, {
      seeded: true,
      seededBy: actor.uid,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    await logActivity(actor, 'SEED', 'system', 'Memuat data contoh awal (8 siswa, 3 kelas, 3 guru, 2 tahun pelajaran).');
    return { seeded: true, message: 'Data contoh berhasil dimuat ke Firebase Firestore.' };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'meta/seed_status');
  }
}

export const DEMO_STUDENT_ITEMS: ReadonlyArray<{ id: string; nis: string; nisn: string }> = [
  { id: 'stu_demo_01', nis: '2025001', nisn: '0098112201' },
  { id: 'stu_demo_02', nis: '2025002', nisn: '0098112202' },
  { id: 'stu_demo_03', nis: '2025003', nisn: '0098112203' },
  { id: 'stu_demo_04', nis: '2024011', nisn: '0087112204' },
  { id: 'stu_demo_05', nis: '2024012', nisn: '0087112205' },
  { id: 'stu_demo_06', nis: '2023021', nisn: '0076112206' },
  { id: 'stu_demo_07', nis: '2023022', nisn: '0076112207' },
  { id: 'stu_demo_08', nis: '2024015', nisn: '0087112208' },
];
export const DEMO_STUDENT_IDS: ReadonlySet<string> = new Set(DEMO_STUDENT_ITEMS.map((s) => s.id));
export const DEMO_CLASS_IDS: ReadonlyArray<string> = ['cls_x_rpl1', 'cls_xi_rpl1', 'cls_xii_tkj1'];
export const DEMO_TEACHER_IDS: ReadonlyArray<string> = ['tch_budi', 'tch_siti', 'tch_agus'];
export const DEMO_YEAR_IDS: ReadonlyArray<string> = ['ay_2024_genap', 'ay_2025_ganjil'];

export async function resetDemoData(
  actor: ActorInfo,
  options?: { includeYears?: boolean }
): Promise<{ message: string }> {
  try {
    const indexSnaps = await Promise.all(
      DEMO_STUDENT_ITEMS.flatMap((s) => [
        getDoc(doc(db, 'nis_index', makeIndexKey('nis', s.nis))),
        getDoc(doc(db, 'nisn_index', makeIndexKey('nisn', s.nisn))),
      ])
    );

    const batch = writeBatch(db);

    for (let i = 0; i < DEMO_STUDENT_ITEMS.length; i++) {
      const s = DEMO_STUDENT_ITEMS[i];
      batch.delete(doc(db, 'students', s.id));
      batch.delete(doc(db, 'student_families', s.id));
      batch.delete(doc(db, 'student_education', s.id));
      batch.delete(doc(db, 'student_health', s.id));
      batch.delete(doc(db, 'student_enrollments', `enr_${s.id}`));

      const nisSnap = indexSnaps[i * 2];
      if (nisSnap.exists() && nisSnap.data()?.studentId === s.id) {
        batch.delete(nisSnap.ref);
      }
      const nisnSnap = indexSnaps[i * 2 + 1];
      if (nisnSnap.exists() && nisnSnap.data()?.studentId === s.id) {
        batch.delete(nisnSnap.ref);
      }
    }

    batch.delete(doc(db, 'student_graduations', 'grd_demo_06'));
    batch.delete(doc(db, 'student_transfers', 'trf_demo_07'));

    for (const classId of DEMO_CLASS_IDS) {
      batch.delete(doc(db, 'classes', classId));
    }
    for (const teacherId of DEMO_TEACHER_IDS) {
      batch.delete(doc(db, 'teachers', teacherId));
    }
    if (options?.includeYears) {
      for (const yearId of DEMO_YEAR_IDS) {
        batch.delete(doc(db, 'academic_years', yearId));
      }
    }

    // meta/seed_status forbids delete in firestore.rules, so reset flag via set
    batch.set(doc(db, 'meta', 'seed_status'), {
      seeded: false,
      seededBy: actor.uid,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    await logActivity(
      actor,
      'RESET',
      'system',
      `Mereset data contoh (siswa, kelas, guru${options?.includeYears ? ', dan tahun pelajaran contoh' : ''}).`
    );
    return {
      message: 'Data contoh berhasil dihapus dan status muat ulang direset. Data asli Anda tetap aman.',
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'meta/seed_status');
  }
}

export async function exportAllDataSnapshot(): Promise<Record<string, unknown>> {
  const [
    school,
    academicYears,
    teachers,
    classes,
    students,
    families,
    education,
    health,
    achievements,
    notes,
    documents,
    enrollments,
    promotions,
    transfers,
    graduations,
  ] = await Promise.all([
    fetchSchool(),
    fetchCollectionList<AcademicYear>('academic_years'),
    fetchCollectionList<Teacher>('teachers'),
    fetchCollectionList<SchoolClass>('classes'),
    fetchCollectionList<Student>('students', 1000),
    fetchCollectionList<StudentFamily>('student_families', 1000),
    fetchCollectionList<StudentEducation>('student_education', 1000),
    fetchCollectionList<StudentHealth>('student_health', 1000),
    fetchCollectionList<StudentAchievement>('student_achievements', 1000),
    fetchCollectionList<StudentNote>('student_notes', 1000),
    fetchCollectionList<StudentDocument>('student_documents', 1000),
    fetchCollectionList<StudentEnrollment>('student_enrollments', 1500),
    fetchCollectionList<StudentPromotion>('student_promotions', 1000),
    fetchCollectionList<StudentTransfer>('student_transfers', 500),
    fetchCollectionList<StudentGraduation>('student_graduations', 500),
  ]);

  return {
    app: 'BISD-Firebase',
    version: '1.0',
    exportedAt: new Date().toISOString(),
    data: {
      school,
      academic_years: academicYears,
      teachers,
      classes,
      students,
      student_families: families,
      student_education: education,
      student_health: health,
      student_achievements: achievements,
      student_notes: notes,
      student_documents: documents,
      student_enrollments: enrollments,
      student_promotions: promotions,
      student_transfers: transfers,
      student_graduations: graduations,
    },
  };
}

export async function fetchUsersAndInvites(): Promise<{ users: UserProfile[]; invites: UserInvite[] }> {
  const [usersSnap, invitesSnap] = await Promise.all([
    getDocs(query(collection(db, 'users'), limit(100))),
    getDocs(query(collection(db, 'user_invites'), limit(100))),
  ]);
  return {
    users: usersSnap.docs.map((d) => ({ ...(d.data() as UserProfile), uid: d.id })),
    invites: invitesSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<UserInvite, 'id'>) })),
  };
}

export async function deleteInvite(id: string, actor: ActorInfo): Promise<void> {
  try {
    await deleteDoc(doc(db, 'user_invites', id));
    await logActivity(actor, 'DELETE', 'users', 'Menghapus undangan pengguna', id);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `user_invites/${id}`);
  }
}
