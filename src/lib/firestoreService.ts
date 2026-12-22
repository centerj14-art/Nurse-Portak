import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import {
  AlertStatus,
  BLUEPRINT_LIMITS,
  BabyType,
  DeliveryType,
  DischargeType,
  LochiaAmount,
  NurseProfile,
  PatientCase,
  RiskLevel,
  SurveillanceAlert,
  SwellingColor,
  UterineTone,
  VitalAssessment,
  WoundCheck,
  WoundColor,
  evaluateWoundRisk,
} from '../types/clinical';
import { calculatePostpartumMews } from './mews';
import { OperationType, db, handleFirestoreError } from './firebase';

function clip(value: string | undefined | null, max: number): string {
  return (value ?? '').trim().slice(0, max);
}

function sanitizeStringList(items: string[], maxItems: number): string[] {
  return items
    .map((item) => item.trim().slice(0, 80))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

export async function ensureNurseProfile(user: User): Promise<NurseProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      return snap.data() as NurseProfile;
    }
    const email = clip(user.email, 160);
    const displayName = clip(user.displayName || email.split('@')[0] || 'พยาบาลวิชาชีพ', 120);
    const photoURL = user.photoURL && user.photoURL.length <= BLUEPRINT_LIMITS.photoUrlMax ? user.photoURL : undefined;

    const payload: Record<string, unknown> = {
      uid: user.uid,
      displayName,
      email,
      ward: 'หอผู้ป่วยหลังคลอด 1',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (photoURL) {
      payload.photoURL = photoURL;
    }

    await setDoc(ref, payload);
    return {
      uid: user.uid,
      displayName,
      email,
      photoURL,
      ward: 'หอผู้ป่วยหลังคลอด 1',
      createdAt: null,
      updatedAt: null,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateNurseProfile(
  uid: string,
  updates: { displayName: string; ward: string; licenseNo: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: clip(updates.displayName, 120) || 'พยาบาลวิชาชีพ',
      ward: clip(updates.ward, BLUEPRINT_LIMITS.wardMax),
      licenseNo: clip(updates.licenseNo, BLUEPRINT_LIMITS.licenseNoMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToPatients(
  ownerId: string,
  onData: (patients: PatientCase[]) => void,
  onError: (err: Error) => void
): () => void {
  const q = query(
    collection(db, 'patients'),
    where('ownerId', '==', ownerId),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: PatientCase[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<PatientCase, 'id'>),
      }));
      rows.sort((a, b) => {
        const order: Record<RiskLevel, number> = { critical: 0, high: 1, moderate: 2, low: 3 };
        if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
        const diff = order[a.riskLevel] - order[b.riskLevel];
        if (diff !== 0) return diff;
        const tA = a.updatedAt?.toMillis?.() ?? 0;
        const tB = b.updatedAt?.toMillis?.() ?? 0;
        return tB - tA;
      });
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'patients');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export function subscribeToAlerts(
  ownerId: string,
  onData: (alerts: SurveillanceAlert[]) => void,
  onError: (err: Error) => void
): () => void {
  const q = query(
    collection(db, 'alerts'),
    where('ownerId', '==', ownerId),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: SurveillanceAlert[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<SurveillanceAlert, 'id'>),
      }));
      rows.sort((a, b) => {
        const statusOrder: Record<AlertStatus, number> = { open: 0, acknowledged: 1, resolved: 2 };
        if (statusOrder[a.status] !== statusOrder[b.status]) {
          return statusOrder[a.status] - statusOrder[b.status];
        }
        const tA = a.createdAt?.toMillis?.() ?? 0;
        const tB = b.createdAt?.toMillis?.() ?? 0;
        return tB - tA;
      });
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'alerts');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export async function fetchPatientAssessments(patientId: string): Promise<VitalAssessment[]> {
  const path = `patients/${patientId}/assessments`;
  try {
    const q = query(
      collection(db, 'patients', patientId, 'assessments'),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<VitalAssessment, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface CreatePatientInput {
  hn: string;
  nationalId?: string;
  fullName: string;
  age: number;
  bedNumber: string;
  ward: string;
  deliveryDate: string;
  deliveryType: DeliveryType;
  babyType?: BabyType;
  gravidaPara: string;
  bloodLossMl: number;
  riskFactors: string[];
  notes?: string;
}

function cleanNationalId(value?: string | null): string {
  return (value ?? '').replace(/\D/g, '').slice(0, 13);
}

export async function createPatientCase(
  ownerId: string,
  input: CreatePatientInput
): Promise<string> {
  const colRef = collection(db, 'patients');
  const newRef = doc(colRef);
  const path = `patients/${newRef.id}`;

  const initialRisk: RiskLevel =
    input.bloodLossMl >= 1000
      ? 'high'
      : input.bloodLossMl >= 500 || input.riskFactors.length >= 2
        ? 'moderate'
        : 'low';

  const payload: Record<string, unknown> = {
    ownerId,
    hn: clip(input.hn, BLUEPRINT_LIMITS.hnMax),
    fullName: clip(input.fullName, BLUEPRINT_LIMITS.fullNameMax),
    age: Math.round(input.age),
    bedNumber: clip(input.bedNumber, BLUEPRINT_LIMITS.bedNumberMax),
    ward: clip(input.ward, BLUEPRINT_LIMITS.wardMax),
    deliveryDate: clip(input.deliveryDate, BLUEPRINT_LIMITS.deliveryDateMax),
    deliveryType: input.deliveryType,
    gravidaPara: clip(input.gravidaPara, BLUEPRINT_LIMITS.gravidaParaMax),
    bloodLossMl: Number(input.bloodLossMl),
    riskFactors: sanitizeStringList(input.riskFactors, BLUEPRINT_LIMITS.riskFactorsMax),
    riskLevel: initialRisk,
    latestMews: 0,
    latestBp: '—',
    latestHr: 0,
    latestTemp: 36.8,
    latestLochia: 'normal',
    status: 'active',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  const nid = cleanNationalId(input.nationalId);
  if (BLUEPRINT_LIMITS.nationalIdRegex.test(nid)) {
    payload.nationalId = nid;
  }

  if (input.babyType) {
    payload.babyType = input.babyType;
  }

  const trimmedNotes = clip(input.notes, BLUEPRINT_LIMITS.notesMax);
  if (trimmedNotes) {
    payload.notes = trimmedNotes;
  }

  try {
    await setDoc(newRef, payload);
    return newRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updatePatientInfo(
  patientId: string,
  input: CreatePatientInput
): Promise<void> {
  const path = `patients/${patientId}`;
  const nid = cleanNationalId(input.nationalId);
  const payload: Record<string, unknown> = {
    fullName: clip(input.fullName, BLUEPRINT_LIMITS.fullNameMax),
    age: Math.round(input.age),
    bedNumber: clip(input.bedNumber, BLUEPRINT_LIMITS.bedNumberMax),
    ward: clip(input.ward, BLUEPRINT_LIMITS.wardMax),
    deliveryDate: clip(input.deliveryDate, BLUEPRINT_LIMITS.deliveryDateMax),
    deliveryType: input.deliveryType,
    gravidaPara: clip(input.gravidaPara, BLUEPRINT_LIMITS.gravidaParaMax),
    bloodLossMl: Number(input.bloodLossMl),
    riskFactors: sanitizeStringList(input.riskFactors, BLUEPRINT_LIMITS.riskFactorsMax),
    notes: clip(input.notes, BLUEPRINT_LIMITS.notesMax),
    updatedAt: serverTimestamp(),
  };

  if (BLUEPRINT_LIMITS.nationalIdRegex.test(nid)) {
    payload.nationalId = nid;
  } else {
    payload.nationalId = deleteField();
  }

  if (input.babyType) {
    payload.babyType = input.babyType;
  } else {
    payload.babyType = deleteField();
  }

  try {
    await updateDoc(doc(db, 'patients', patientId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function dischargePatientCase(patientId: string, dischargeNote: string): Promise<void> {
  const path = `patients/${patientId}`;
  try {
    await updateDoc(doc(db, 'patients', patientId), {
      status: 'discharged',
      dischargeNote: clip(dischargeNote, BLUEPRINT_LIMITS.dischargeNoteMax) || 'จำหน่ายกลับบ้าน อาการคงที่',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface CreateAssessmentInput {
  systolicBp: number;
  diastolicBp: number;
  heartRate: number;
  respiratoryRate: number;
  temperature: number;
  spo2: number;
  uterineTone: UterineTone;
  lochiaAmount: LochiaAmount;
  painScore: number;
  preeclampsiaSymptoms: string[];
  epdsScore?: number;
  nursingAction: string;
}

export async function recordVitalAssessment(
  patient: PatientCase,
  ownerId: string,
  recordedBy: string,
  input: CreateAssessmentInput
): Promise<{ assessmentId: string; alertCreated: boolean; mewsScore: number; riskLevel: RiskLevel }> {
  const cleanSymptoms = sanitizeStringList(
    input.preeclampsiaSymptoms,
    BLUEPRINT_LIMITS.preeclampsiaSymptomsMax
  );
  const sbp = Math.round(input.systolicBp);
  const dbp = Math.round(input.diastolicBp);
  const hr = Math.round(input.heartRate);
  const rr = Math.round(input.respiratoryRate);
  const temp = Number(Number(input.temperature).toFixed(1));
  const spo2 = Math.round(input.spo2);
  const painScore = Math.round(input.painScore);

  const mews = calculatePostpartumMews({
    systolicBp: sbp,
    diastolicBp: dbp,
    heartRate: hr,
    respiratoryRate: rr,
    temperature: temp,
    spo2,
    uterineTone: input.uterineTone,
    lochiaAmount: input.lochiaAmount,
    painScore,
    preeclampsiaSymptoms: cleanSymptoms,
    epdsScore: typeof input.epdsScore === 'number' ? Math.round(input.epdsScore) : undefined,
  });

  const assessmentRef = doc(collection(db, 'patients', patient.id, 'assessments'));
  const patientRef = doc(db, 'patients', patient.id);

  const assessmentPayload: Record<string, unknown> = {
    patientId: patient.id,
    ownerId,
    recordedBy: clip(recordedBy, 120) || 'พยาบาลวิชาชีพ',
    systolicBp: sbp,
    diastolicBp: dbp,
    heartRate: hr,
    respiratoryRate: rr,
    temperature: temp,
    spo2,
    uterineTone: input.uterineTone,
    lochiaAmount: input.lochiaAmount,
    painScore,
    preeclampsiaSymptoms: cleanSymptoms,
    mewsScore: Math.round(mews.score),
    riskLevel: mews.riskLevel,
    nursingAction: clip(input.nursingAction, BLUEPRINT_LIMITS.nursingActionMax),
    createdAt: serverTimestamp(),
  };

  if (typeof input.epdsScore === 'number' && !Number.isNaN(input.epdsScore)) {
    assessmentPayload.epdsScore = Math.round(input.epdsScore);
  }

  const batch = writeBatch(db);
  batch.set(assessmentRef, assessmentPayload);
  batch.update(patientRef, {
    riskLevel: mews.riskLevel,
    latestMews: Math.round(mews.score),
    latestBp: `${sbp}/${dbp}`,
    latestHr: hr,
    latestTemp: temp,
    latestLochia: input.lochiaAmount,
    updatedAt: serverTimestamp(),
  });

  let alertCreated = false;
  if (mews.riskLevel === 'high' || mews.riskLevel === 'critical') {
    const alertRef = doc(collection(db, 'alerts'));
    const title =
      mews.riskLevel === 'critical'
        ? `เฝ้าระวังวิกฤต (MEWS ${mews.score})`
        : `ความเสี่ยงสูงหลังคลอด (MEWS ${mews.score})`;
    const detail = mews.triggers.length > 0 ? mews.triggers.join(' · ') : mews.guidance;

    batch.set(alertRef, {
      ownerId,
      patientId: patient.id,
      patientName: clip(patient.fullName, BLUEPRINT_LIMITS.fullNameMax),
      hn: clip(patient.hn, BLUEPRINT_LIMITS.hnMax),
      bedNumber: clip(patient.bedNumber, BLUEPRINT_LIMITS.bedNumberMax),
      severity: mews.riskLevel,
      title: clip(title, BLUEPRINT_LIMITS.alertTitleMax),
      detail: clip(detail, BLUEPRINT_LIMITS.alertDetailMax),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    alertCreated = true;
  }

  try {
    await batch.commit();
    return {
      assessmentId: assessmentRef.id,
      alertCreated,
      mewsScore: mews.score,
      riskLevel: mews.riskLevel,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `patients/${patient.id}/assessments`);
  }
}

export async function updateAlertStatus(
  alertId: string,
  status: 'acknowledged' | 'resolved',
  resolutionNote: string
): Promise<void> {
  const path = `alerts/${alertId}`;
  try {
    await updateDoc(doc(db, 'alerts', alertId), {
      status,
      resolutionNote: clip(resolutionNote, BLUEPRINT_LIMITS.resolutionNoteMax),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Explicit user-triggered demo seeding (guarded to <= 10 docs, two-phase commit so
 * parent existence checks in Firestore rules succeed deterministically).
 */
export async function seedSampleWardCases(ownerId: string, recordedBy: string): Promise<number> {
  const now = Date.now();
  const sampleSpecs = [
    {
      hn: 'HN69-0104',
      fullName: 'นางกนกวรรณ ศรีสุข',
      age: 31,
      bedNumber: 'PP-01',
      ward: 'หอผู้ป่วยหลังคลอด 1',
      deliveryDate: new Date(now - 6 * 3600 * 1000).toISOString().slice(0, 16),
      deliveryType: 'normal' as DeliveryType,
      gravidaPara: 'G3P3',
      bloodLossMl: 850,
      riskFactors: ['ตกเลือดหลังคลอด (PPH)', 'ภาวะซีด (Hb < 10 g/dL)'],
      notes: 'ติดตามปริมาณเลือดออกทุก 15–30 นาที ให้สารน้ำและ Oxytocin ตามแผนการรักษา',
      vitals: {
        systolicBp: 94,
        diastolicBp: 62,
        heartRate: 118,
        respiratoryRate: 22,
        temperature: 36.7,
        spo2: 96,
        uterineTone: 'soft' as UterineTone,
        lochiaAmount: 'heavy' as LochiaAmount,
        painScore: 5,
        preeclampsiaSymptoms: [] as string[],
        nursingAction: 'คลึงมดลูก รายงานสูติแพทย์เวร เปิดเส้นน้ำเกลือเพิ่ม และชั่งแผ่นรองซับเลือดทุก 30 นาที',
      },
    },
    {
      hn: 'HN69-0118',
      fullName: 'นางสาวณัฐธิดา พลอยงาม',
      age: 28,
      bedNumber: 'PP-03',
      ward: 'หอผู้ป่วยหลังคลอด 1',
      deliveryDate: new Date(now - 14 * 3600 * 1000).toISOString().slice(0, 16),
      deliveryType: 'cesarean' as DeliveryType,
      gravidaPara: 'G1P1',
      bloodLossMl: 520,
      riskFactors: ['ความดันโลหิตสูง / ครรภ์เป็นพิษ'],
      notes: 'มารดาหลังผ่าตัดคลอด เฝ้าระวังอาการครรภ์เป็นพิษหลังคลอด',
      vitals: {
        systolicBp: 152,
        diastolicBp: 98,
        heartRate: 92,
        respiratoryRate: 20,
        temperature: 36.9,
        spo2: 98,
        uterineTone: 'firm' as UterineTone,
        lochiaAmount: 'normal' as LochiaAmount,
        painScore: 6,
        preeclampsiaSymptoms: ['ปวดศีรษะรุนแรง'],
        nursingAction: 'วัดความดันซ้ำทุก 30 นาที ตรวจสอบปัสสาวะออกและ DTR แจ้งแพทย์เพื่อพิจารณาปรับยาลดความดัน',
      },
    },
    {
      hn: 'HN69-0122',
      fullName: 'นางพรทิพย์ ใจดี',
      age: 34,
      bedNumber: 'PP-05',
      ward: 'หอผู้ป่วยหลังคลอด 1',
      deliveryDate: new Date(now - 26 * 3600 * 1000).toISOString().slice(0, 16),
      deliveryType: 'cesarean' as DeliveryType,
      gravidaPara: 'G2P2',
      bloodLossMl: 450,
      riskFactors: ['เบาหวานขณะตั้งครรภ์ (GDM)', 'ผ่าคลอดซ้ำ / แผลผ่าตัดเสี่ยง'],
      notes: 'แผลผ่าตัดแห้งดี ไม่มีเลือดซึม รอเจาะ DTX ติดตามช่วงเช้า',
      vitals: {
        systolicBp: 124,
        diastolicBp: 78,
        heartRate: 86,
        respiratoryRate: 18,
        temperature: 38.1,
        spo2: 99,
        uterineTone: 'firm' as UterineTone,
        lochiaAmount: 'moderate' as LochiaAmount,
        painScore: 4,
        preeclampsiaSymptoms: [] as string[],
        nursingAction: 'เช็ดตัวลดไข้ กระตุ้นดื่มน้ำและเดินออกกำลังกายหลังผ่าตัด ประเมินอุณหภูมิซ้ำใน 2 ชั่วโมง',
      },
    },
    {
      hn: 'HN69-0129',
      fullName: 'นางสาวสิริมา วงศ์สวัสดิ์',
      age: 24,
      bedNumber: 'PP-07',
      ward: 'หอผู้ป่วยหลังคลอด 2',
      deliveryDate: new Date(now - 20 * 3600 * 1000).toISOString().slice(0, 16),
      deliveryType: 'normal' as DeliveryType,
      gravidaPara: 'G1P1',
      bloodLossMl: 250,
      riskFactors: ['ประวัติซึมเศร้าหลังคลอด'],
      notes: 'พักผ่อนได้น้อย มีความกังวลในการเลี้ยงบุตร ประสานนักจิตวิทยาให้คำปรึกษาเบื้องต้น',
      vitals: {
        systolicBp: 116,
        diastolicBp: 74,
        heartRate: 78,
        respiratoryRate: 18,
        temperature: 36.8,
        spo2: 99,
        uterineTone: 'firm' as UterineTone,
        lochiaAmount: 'normal' as LochiaAmount,
        painScore: 2,
        preeclampsiaSymptoms: [] as string[],
        epdsScore: 14,
        nursingAction: 'รับฟังอย่างเข้าใจ สอนเทคนิคเข้าเต้า และติดตามคะแนน EPDS ก่อนจำหน่าย',
      },
    },
    {
      hn: 'HN69-0135',
      fullName: 'นางจิราพร แสงทอง',
      age: 27,
      bedNumber: 'PP-09',
      ward: 'หอผู้ป่วยหลังคลอด 2',
      deliveryDate: new Date(now - 34 * 3600 * 1000).toISOString().slice(0, 16),
      deliveryType: 'normal' as DeliveryType,
      gravidaPara: 'G2P2',
      bloodLossMl: 180,
      riskFactors: [],
      notes: 'อาการทั่วไปปกติ ทารกดูดนมได้ดี พร้อมให้คำแนะนำก่อนจำหน่าย',
      vitals: {
        systolicBp: 112,
        diastolicBp: 70,
        heartRate: 74,
        respiratoryRate: 16,
        temperature: 36.6,
        spo2: 99,
        uterineTone: 'firm' as UterineTone,
        lochiaAmount: 'normal' as LochiaAmount,
        painScore: 1,
        preeclampsiaSymptoms: [] as string[],
        nursingAction: 'ดูแลตามปกติ แนะนำสัญญาณอันตรายหลังคลอดที่ต้องกลับมาพบแพทย์',
      },
    },
  ];

  // Phase 1: commit parent patient documents first
  const patientBatch = writeBatch(db);
  const createdEntries: { refId: string; spec: (typeof sampleSpecs)[number]; mews: ReturnType<typeof calculatePostpartumMews> }[] = [];

  for (const spec of sampleSpecs) {
    const pRef = doc(collection(db, 'patients'));
    const mews = calculatePostpartumMews(spec.vitals);
    createdEntries.push({ refId: pRef.id, spec, mews });

    patientBatch.set(pRef, {
      ownerId,
      hn: spec.hn,
      fullName: spec.fullName,
      age: spec.age,
      bedNumber: spec.bedNumber,
      ward: spec.ward,
      deliveryDate: spec.deliveryDate,
      deliveryType: spec.deliveryType,
      gravidaPara: spec.gravidaPara,
      bloodLossMl: spec.bloodLossMl,
      riskFactors: spec.riskFactors,
      riskLevel: mews.riskLevel,
      latestMews: Math.round(mews.score),
      latestBp: `${spec.vitals.systolicBp}/${spec.vitals.diastolicBp}`,
      latestHr: Math.round(spec.vitals.heartRate),
      latestTemp: Number(spec.vitals.temperature.toFixed(1)),
      latestLochia: spec.vitals.lochiaAmount,
      status: 'active',
      notes: spec.notes,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await patientBatch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'patients');
  }

  // Phase 2: commit child assessments and alerts now that parents exist
  const detailBatch = writeBatch(db);
  for (const entry of createdEntries) {
    const aRef = doc(collection(db, 'patients', entry.refId, 'assessments'));
    const assessmentDoc: Record<string, unknown> = {
      patientId: entry.refId,
      ownerId,
      recordedBy: clip(recordedBy, 120) || 'พยาบาลวิชาชีพ',
      systolicBp: entry.spec.vitals.systolicBp,
      diastolicBp: entry.spec.vitals.diastolicBp,
      heartRate: entry.spec.vitals.heartRate,
      respiratoryRate: entry.spec.vitals.respiratoryRate,
      temperature: Number(entry.spec.vitals.temperature.toFixed(1)),
      spo2: entry.spec.vitals.spo2,
      uterineTone: entry.spec.vitals.uterineTone,
      lochiaAmount: entry.spec.vitals.lochiaAmount,
      painScore: entry.spec.vitals.painScore,
      preeclampsiaSymptoms: entry.spec.vitals.preeclampsiaSymptoms,
      mewsScore: Math.round(entry.mews.score),
      riskLevel: entry.mews.riskLevel,
      nursingAction: entry.spec.vitals.nursingAction,
      createdAt: serverTimestamp(),
    };
    if (typeof entry.spec.vitals.epdsScore === 'number') {
      assessmentDoc.epdsScore = entry.spec.vitals.epdsScore;
    }
    detailBatch.set(aRef, assessmentDoc);

    if (entry.mews.riskLevel === 'high' || entry.mews.riskLevel === 'critical') {
      const alertRef = doc(collection(db, 'alerts'));
      detailBatch.set(alertRef, {
        ownerId,
        patientId: entry.refId,
        patientName: entry.spec.fullName,
        hn: entry.spec.hn,
        bedNumber: entry.spec.bedNumber,
        severity: entry.mews.riskLevel,
        title:
          entry.mews.riskLevel === 'critical'
            ? `เฝ้าระวังวิกฤต (MEWS ${entry.mews.score})`
            : `ความเสี่ยงสูงหลังคลอด (MEWS ${entry.mews.score})`,
        detail: clip(entry.mews.triggers.join(' · ') || entry.mews.guidance, BLUEPRINT_LIMITS.alertDetailMax),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  try {
    await detailBatch.commit();
    return createdEntries.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'assessments/alerts');
  }
}

export function subscribeToWoundChecks(
  ownerId: string,
  onData: (checks: WoundCheck[]) => void,
  onError: (err: Error) => void
): () => void {
  const q = query(
    collection(db, 'woundChecks'),
    where('ownerId', '==', ownerId),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const rows: WoundCheck[] = snapshot.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<WoundCheck, 'id'>),
      }));
      rows.sort((a, b) => {
        const tA = a.createdAt?.toMillis?.() ?? 0;
        const tB = b.createdAt?.toMillis?.() ?? 0;
        return tB - tA;
      });
      onData(rows);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, 'woundChecks');
      } catch (wrapped) {
        onError(wrapped as Error);
      }
    }
  );
}

export interface CreateWoundCheckInput {
  patient?: PatientCase | null;
  patientName: string;
  hn?: string;
  nationalId?: string;
  bedNumber?: string;
  babyType?: BabyType;
  painLevel: number;
  woundColor: WoundColor;
  swellingColor: SwellingColor;
  hasDischarge: boolean;
  dischargeType: DischargeType;
  hasOdor: boolean;
  satisfaction: number;
  staffName?: string;
  notes?: string;
}

export async function createWoundCheck(
  ownerId: string,
  recordedBy: string,
  input: CreateWoundCheckInput
): Promise<{ checkId: string; riskLevel: RiskLevel; alertCreated: boolean }> {
  const painLevel = Math.min(10, Math.max(1, Math.round(input.painLevel)));
  const satisfaction = Math.min(5, Math.max(1, Math.round(input.satisfaction)));
  const hasDischarge = input.dischargeType !== 'none';
  const evaluation = evaluateWoundRisk({
    painLevel,
    woundColor: input.woundColor,
    swellingColor: input.swellingColor,
    hasDischarge,
    dischargeType: input.dischargeType,
    hasOdor: input.hasOdor,
  });

  const checkRef = doc(collection(db, 'woundChecks'));
  const cleanName = clip(input.patient?.fullName || input.patientName, BLUEPRINT_LIMITS.fullNameMax) || 'ไม่ระบุชื่อ';
  const cleanHn = clip(input.patient?.hn || input.hn, BLUEPRINT_LIMITS.hnMax);
  const cleanNid = cleanNationalId(input.patient?.nationalId || input.nationalId);
  const cleanBed = clip(input.patient?.bedNumber || input.bedNumber, BLUEPRINT_LIMITS.bedNumberMax);
  const cleanNotes = clip(input.notes, 500);
  const recorder = clip(input.staffName || recordedBy, 120) || 'พยาบาลวิชาชีพ';

  const payload: Record<string, unknown> = {
    ownerId,
    patientName: cleanName,
    painLevel,
    woundColor: input.woundColor,
    swellingColor: input.swellingColor,
    hasDischarge,
    dischargeType: input.dischargeType,
    hasOdor: Boolean(input.hasOdor),
    satisfaction,
    riskLevel: evaluation.riskLevel,
    recordedBy: recorder,
    createdAt: serverTimestamp(),
  };

  if (input.patient?.id) {
    payload.patientId = input.patient.id;
  }
  if (cleanHn && BLUEPRINT_LIMITS.hnRegex.test(cleanHn)) {
    payload.hn = cleanHn;
  }
  if (BLUEPRINT_LIMITS.nationalIdRegex.test(cleanNid)) {
    payload.nationalId = cleanNid;
  }
  if (cleanBed) {
    payload.bedNumber = cleanBed;
  }
  const resolvedBabyType = input.babyType ?? input.patient?.babyType;
  if (resolvedBabyType) {
    payload.babyType = resolvedBabyType;
  }
  if (cleanNotes) {
    payload.notes = cleanNotes;
  }

  const batch = writeBatch(db);
  batch.set(checkRef, payload);

  let alertCreated = false;
  if (
    input.patient?.id &&
    input.patient.status === 'active' &&
    (evaluation.riskLevel === 'high' || evaluation.riskLevel === 'critical')
  ) {
    const alertRef = doc(collection(db, 'alerts'));
    batch.set(alertRef, {
      ownerId,
      patientId: input.patient.id,
      patientName: cleanName,
      hn: input.patient.hn,
      bedNumber: input.patient.bedNumber,
      severity: evaluation.riskLevel,
      title:
        evaluation.riskLevel === 'critical'
          ? 'แผลฝีเย็บเสี่ยงติดเชื้อเร่งด่วน'
          : 'แผลฝีเย็บต้องเฝ้าระวังใกล้ชิด',
      detail: clip(evaluation.triggers.join(' · ') || evaluation.advice, BLUEPRINT_LIMITS.alertDetailMax),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    alertCreated = true;
  }

  try {
    await batch.commit();
    return {
      checkId: checkRef.id,
      riskLevel: evaluation.riskLevel,
      alertCreated,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'woundChecks');
  }
}
