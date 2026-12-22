import { Timestamp } from 'firebase/firestore';
import { z } from 'zod';

export type DeliveryType = 'normal' | 'cesarean' | 'assisted';
export type BabyType = 'boy' | 'girl' | 'twins';
export type RiskLevel = 'low' | 'moderate' | 'high' | 'critical';
export type LochiaAmount = 'normal' | 'moderate' | 'heavy' | 'foul';
export type UterineTone = 'firm' | 'soft' | 'boggy';
export type PatientStatus = 'active' | 'discharged';
export type AlertSeverity = 'moderate' | 'high' | 'critical';
export type AlertStatus = 'open' | 'acknowledged' | 'resolved';

// Constants synchronized verbatim with firebase-blueprint.json
export const BLUEPRINT_LIMITS = {
  idRegex: /^[a-zA-Z0-9_\-]+$/,
  hnRegex: /^[A-Za-z0-9\-/]+$/,
  nationalIdRegex: /^[0-9]{13}$/,
  hnMax: 24,
  nationalIdMax: 13,
  fullNameMax: 120,
  bedNumberMax: 24,
  wardMax: 80,
  licenseNoMax: 40,
  deliveryDateMax: 40,
  gravidaParaMax: 30,
  riskFactorsMax: 10,
  preeclampsiaSymptomsMax: 8,
  notesMax: 1000,
  dischargeNoteMax: 500,
  nursingActionMax: 1000,
  alertTitleMax: 160,
  alertDetailMax: 500,
  resolutionNoteMax: 500,
  photoUrlMax: 500,
} as const;

export interface NurseProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  ward?: string;
  licenseNo?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface PatientCase {
  id: string;
  ownerId: string;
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
  riskLevel: RiskLevel;
  latestMews: number;
  latestBp: string;
  latestHr: number;
  latestTemp: number;
  latestLochia: LochiaAmount;
  status: PatientStatus;
  dischargeNote?: string;
  notes?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface VitalAssessment {
  id: string;
  patientId: string;
  ownerId: string;
  recordedBy: string;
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
  mewsScore: number;
  riskLevel: RiskLevel;
  nursingAction: string;
  createdAt?: Timestamp | null;
}

export interface SurveillanceAlert {
  id: string;
  ownerId: string;
  patientId: string;
  patientName: string;
  hn: string;
  bedNumber: string;
  severity: AlertSeverity;
  title: string;
  detail: string;
  status: AlertStatus;
  resolutionNote?: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export const RISK_META: Record<
  RiskLevel,
  { label: string; shortLabel: string; textClass: string; dotColor: string; barColor: string }
> = {
  low: {
    label: 'ความเสี่ยงปกติ',
    shortLabel: 'ปกติ',
    textClass: 'text-[#15803D]',
    dotColor: '#15803D',
    barColor: '#15803D',
  },
  moderate: {
    label: 'เฝ้าระวังปานกลาง',
    shortLabel: 'ปานกลาง',
    textClass: 'text-[#B45309]',
    dotColor: '#B45309',
    barColor: '#D97706',
  },
  high: {
    label: 'ความเสี่ยงสูง',
    shortLabel: 'สูง',
    textClass: 'text-[#C2410C]',
    dotColor: '#C2410C',
    barColor: '#EA580C',
  },
  critical: {
    label: 'วิกฤต / เร่งด่วน',
    shortLabel: 'วิกฤต',
    textClass: 'text-[#B91C1C]',
    dotColor: '#B91C1C',
    barColor: '#DC2626',
  },
};

export const DELIVERY_TYPE_LABELS: Record<DeliveryType, string> = {
  normal: 'คลอดปกติ (NL)',
  cesarean: 'ผ่าตัดคลอด (C/S)',
  assisted: 'ช่วยคลอด (Vac/F)',
};

export const BABY_TYPE_META: Record<
  BabyType,
  { label: string; shortLabel: string; activeBg: string; activeBorder: string; textClass: string }
> = {
  boy: {
    label: 'ลูกชาย',
    shortLabel: 'ชาย',
    activeBg: '#F0F9FF',
    activeBorder: '#0284C7',
    textClass: 'text-[#0369A1]',
  },
  girl: {
    label: 'ลูกสาว',
    shortLabel: 'หญิง',
    activeBg: '#FDF2F8',
    activeBorder: '#DB2777',
    textClass: 'text-[#BE185D]',
  },
  twins: {
    label: 'แฝด',
    shortLabel: 'แฝด',
    activeBg: '#F5F3FF',
    activeBorder: '#7C3AED',
    textClass: 'text-[#6D28D9]',
  },
};

export const LOCHIA_LABELS: Record<LochiaAmount, string> = {
  normal: 'ปกติ',
  moderate: 'ปานกลาง',
  heavy: 'มากผิดปกติ',
  foul: 'มีกลิ่นเหม็น',
};

export const UTERINE_TONE_LABELS: Record<UterineTone, string> = {
  firm: 'หดรัดตัวดี (Firm)',
  soft: 'ค่อนข้างนุ่ม (Soft)',
  boggy: 'นุ่มไม่หดรัดตัว (Boggy)',
};

export const ALERT_STATUS_LABELS: Record<AlertStatus, string> = {
  open: 'รอดำเนินการ',
  acknowledged: 'รับทราบแล้ว',
  resolved: 'จัดการเรียบร้อย',
};

export const COMMON_RISK_FACTORS = [
  'ตกเลือดหลังคลอด (PPH)',
  'ความดันโลหิตสูง / ครรภ์เป็นพิษ',
  'เบาหวานขณะตั้งครรภ์ (GDM)',
  'ภาวะซีด (Hb < 10 g/dL)',
  'ติดเชื้อหลังคลอด (Sepsis)',
  'ผ่าคลอดซ้ำ / แผลผ่าตัดเสี่ยง',
  'ครรภ์แฝด / น้ำคร่ำมาก',
  'ประวัติซึมเศร้าหลังคลอด',
  'ภาวะลิ่มเลือดอุดตัน (DVT)',
  'คลอดก่อนกำหนด',
] as const;

export const PREECLAMPSIA_SYMPTOMS = [
  'ปวดศีรษะรุนแรง',
  'ตาพร่ามัว / เห็นแสงระยิบระยับ',
  'จุกแน่นใต้ลิ้นปี่',
  'บวมหน้า/มือฉับพลัน',
  'คลื่นไส้อาเจียน',
  'หายใจลำบาก / เจ็บหน้าอก',
] as const;

export const patientFormSchema = z.object({
  hn: z
    .string()
    .trim()
    .min(1, 'กรุณาระบุ HN')
    .max(BLUEPRINT_LIMITS.hnMax, 'HN ยาวเกิน 24 ตัวอักษร')
    .regex(BLUEPRINT_LIMITS.hnRegex, 'ใช้ได้เฉพาะตัวอักษรภาษาอังกฤษ ตัวเลข และ - /'),
  nationalId: z
    .string()
    .optional()
    .transform((v) => (v ?? '').replace(/\D/g, ''))
    .refine((v) => v === '' || BLUEPRINT_LIMITS.nationalIdRegex.test(v), {
      message: 'เลขบัตรประชาชนต้องเป็นตัวเลข 13 หลัก',
    }),
  fullName: z.string().trim().min(1, 'กรุณาระบุชื่อ-สกุลมารดา').max(BLUEPRINT_LIMITS.fullNameMax),
  age: z.coerce.number().int().min(12, 'อายุต้องอยู่ระหว่าง 12–65 ปี').max(65, 'อายุต้องอยู่ระหว่าง 12–65 ปี'),
  bedNumber: z.string().trim().min(1, 'กรุณาระบุเตียง/ห้อง').max(BLUEPRINT_LIMITS.bedNumberMax),
  ward: z.string().trim().min(1, 'กรุณาระบุหอผู้ป่วย').max(BLUEPRINT_LIMITS.wardMax),
  deliveryDate: z.string().trim().min(4, 'กรุณาระบุวันเวลาคลอด').max(BLUEPRINT_LIMITS.deliveryDateMax),
  deliveryType: z.enum(['normal', 'cesarean', 'assisted']),
  babyType: z.enum(['boy', 'girl', 'twins']).optional(),
  gravidaPara: z.string().trim().min(1, 'กรุณาระบุ G/P').max(BLUEPRINT_LIMITS.gravidaParaMax),
  bloodLossMl: z.coerce.number().min(0).max(5000),
  riskFactors: z.array(z.string().max(80)).max(BLUEPRINT_LIMITS.riskFactorsMax),
  notes: z.string().max(BLUEPRINT_LIMITS.notesMax).optional(),
});

export const assessmentFormSchema = z.object({
  systolicBp: z.coerce.number().int().min(40).max(260),
  diastolicBp: z.coerce.number().int().min(20).max(160),
  heartRate: z.coerce.number().int().min(20).max(240),
  respiratoryRate: z.coerce.number().int().min(6).max(60),
  temperature: z.coerce.number().min(32).max(43),
  spo2: z.coerce.number().int().min(50).max(100),
  uterineTone: z.enum(['firm', 'soft', 'boggy']),
  lochiaAmount: z.enum(['normal', 'moderate', 'heavy', 'foul']),
  painScore: z.coerce.number().int().min(0).max(10),
  preeclampsiaSymptoms: z.array(z.string().max(80)).max(BLUEPRINT_LIMITS.preeclampsiaSymptomsMax),
  epdsScore: z.union([z.coerce.number().int().min(0).max(30), z.literal('')]).optional(),
  nursingAction: z.string().max(BLUEPRINT_LIMITS.nursingActionMax),
});

export type WoundColor = 'pink' | 'red' | 'yellow' | 'green';
export type SwellingColor = 'red' | 'yellow' | 'green';
export type DischargeType = 'none' | 'serous' | 'pus';

export interface WoundCheck {
  id: string;
  ownerId: string;
  patientId?: string;
  patientName: string;
  hn?: string;
  nationalId?: string;
  bedNumber?: string;
  babyType?: BabyType;
  painLevel: number;
  woundColor: WoundColor;
  swellingColor: SwellingColor;
  hasDischarge: boolean;
  dischargeType?: DischargeType;
  hasOdor: boolean;
  satisfaction: number;
  riskLevel: RiskLevel;
  notes?: string;
  recordedBy: string;
  createdAt?: Timestamp | null;
}

export const DISCHARGE_TYPE_META: Record<
  DischargeType,
  { label: string; activeClass: string; textClass: string }
> = {
  none: {
    label: 'ไม่มี',
    activeClass: 'bg-white text-[#0F212B] border-2 border-[#0F212B] font-semibold',
    textClass: 'text-[#4E616D]',
  },
  serous: {
    label: 'มีน้ำเหลือง',
    activeClass: 'bg-[#EF4444] text-white border-2 border-[#DC2626] font-semibold',
    textClass: 'text-[#DC2626] font-semibold',
  },
  pus: {
    label: 'มีหนอง',
    activeClass: 'bg-[#EF4444] text-white border-2 border-[#B91C1C] font-semibold',
    textClass: 'text-[#DC2626] font-semibold',
  },
};

export function resolveDischargeType(item: { hasDischarge: boolean; dischargeType?: DischargeType }): DischargeType {
  if (item.dischargeType) return item.dischargeType;
  return item.hasDischarge ? 'serous' : 'none';
}

export const WOUND_COLOR_META: Record<
  WoundColor,
  {
    label: string;
    severityLabel: string;
    description: string;
    swatch: string;
    activeBg: string;
    activeBorder: string;
    textClass: string;
  }
> = {
  pink: {
    label: 'ชมพู',
    severityLabel: 'ปกติ',
    description: 'แผลสมานตัวดี เนื้อเยื่อแข็งแรง',
    swatch: '#F472B6',
    activeBg: '#FDF2F8',
    activeBorder: '#DB2777',
    textClass: 'text-[#15803D]',
  },
  yellow: {
    label: 'เหลือง',
    severityLabel: 'เฝ้าระวัง',
    description: 'มีคราบเหลืองหรือน้ำเหลืองปน',
    swatch: '#EAB308',
    activeBg: '#FEFCE8',
    activeBorder: '#CA8A04',
    textClass: 'text-[#A16207]',
  },
  red: {
    label: 'แดง',
    severityLabel: 'เสี่ยงสูง',
    description: 'ขอบแผลแดงจัด มีอาการอักเสบ',
    swatch: '#EA580C',
    activeBg: '#FFF7ED',
    activeBorder: '#C2410C',
    textClass: 'text-[#C2410C]',
  },
  green: {
    label: 'เขียว',
    severityLabel: 'วิกฤต',
    description: 'มีหนอง/คราบสีเขียว สงสัยติดเชื้อ',
    swatch: '#4D7C0F',
    activeBg: '#FEF2F2',
    activeBorder: '#B91C1C',
    textClass: 'text-[#B91C1C]',
  },
};

export const SWELLING_COLOR_META: Record<
  SwellingColor,
  {
    label: string;
    severityLabel: string;
    description: string;
    swatch: string;
    activeBg: string;
    activeBorder: string;
    textClass: string;
  }
> = {
  green: {
    label: 'เขียว',
    severityLabel: 'ปกติ',
    description: 'ไม่บวม / ปกติ',
    swatch: '#16A34A',
    activeBg: '#F0FDF4',
    activeBorder: '#15803D',
    textClass: 'text-[#15803D]',
  },
  yellow: {
    label: 'เหลือง',
    severityLabel: 'เฝ้าระวัง',
    description: 'บวมเล็กน้อย / ติดตามอาการ',
    swatch: '#EAB308',
    activeBg: '#FEFCE8',
    activeBorder: '#CA8A04',
    textClass: 'text-[#A16207]',
  },
  red: {
    label: 'แดง',
    severityLabel: 'เสี่ยงสูง',
    description: 'บวมแดงชัดเจน / เฝ้าระวังสูง',
    swatch: '#DC2626',
    activeBg: '#FEF2F2',
    activeBorder: '#B91C1C',
    textClass: 'text-[#B91C1C]',
  },
};

export const SATISFACTION_LABELS: Record<number, string> = {
  1: 'ไม่พึงพอใจมาก',
  2: 'ไม่พึงพอใจ',
  3: 'ปานกลาง',
  4: 'พึงพอใจ',
  5: 'พึงพอใจมาก',
};

export function evaluateWoundRisk(input: {
  painLevel: number;
  woundColor: WoundColor;
  swellingColor: SwellingColor;
  hasDischarge: boolean;
  dischargeType?: DischargeType;
  hasOdor: boolean;
}): { riskLevel: RiskLevel; triggers: string[]; advice: string } {
  const triggers: string[] = [];
  let score = 0;
  const dType = resolveDischargeType(input);

  if (input.woundColor === 'green') {
    score += 6;
    triggers.push('แผลสีเขียว (สงสัยติดเชื้อ)');
  } else if (input.woundColor === 'red') {
    score += 4;
    triggers.push('แผลสีแดง (อักเสบ/เสี่ยงสูง)');
  } else if (input.woundColor === 'yellow') {
    score += 2;
    triggers.push('แผลสีเหลือง (เฝ้าระวัง)');
  }

  if (input.swellingColor === 'red') {
    score += 4;
    triggers.push('บวมแดงชัดเจน (เสี่ยงสูง)');
  } else if (input.swellingColor === 'yellow') {
    score += 2;
    triggers.push('บวมเล็กน้อย (เฝ้าระวัง)');
  }

  if (input.hasOdor) {
    score += 4;
    triggers.push('มีกลิ่นผิดปกติ');
  }

  if (dType === 'pus') {
    score += 5;
    triggers.push('มีหนอง (สงสัยติดเชื้อ)');
  } else if (dType === 'serous') {
    score += 2;
    triggers.push('มีน้ำเหลือง');
  }

  if (input.painLevel >= 8) {
    score += 3;
    triggers.push(`ปวดระดับสูง (${input.painLevel}/10)`);
  } else if (input.painLevel >= 5) {
    score += 1;
    triggers.push(`ปวดปานกลาง (${input.painLevel}/10)`);
  }

  if (
    score >= 6 ||
    input.woundColor === 'green' ||
    (dType === 'pus' && input.hasOdor) ||
    (input.hasOdor && input.hasDischarge)
  ) {
    return {
      riskLevel: 'critical',
      triggers,
      advice: 'รายงานแพทย์ทันที เฝ้าระวังการติดเชื้อแผลฝีเย็บ ประเมินอุณหภูมิและสัญญาณชีพซ้ำ',
    };
  }
  if (
    score >= 4 ||
    dType === 'pus' ||
    input.woundColor === 'red' ||
    input.swellingColor === 'red' ||
    input.hasOdor
  ) {
    return {
      riskLevel: 'high',
      triggers,
      advice: 'แจ้งพยาบาลหัวหน้าเวรและแพทย์ ดูแลความสะอาดแผลอย่างใกล้ชิดและติดตามซ้ำใน 2–4 ชั่วโมง',
    };
  }
  if (score >= 2) {
    return {
      riskLevel: 'moderate',
      triggers,
      advice: 'ประคบเย็น/อุ่นตามเหมาะสม แนะนำการดูแลความสะอาดแผลและติดตามซ้ำในเวรถัดไป',
    };
  }
  return {
    riskLevel: 'low',
    triggers,
    advice: 'แผลฟื้นตัวดี แนะนำรักษาความสะอาดและเปลี่ยนผ้าอนามัยสม่ำเสมอ',
  };
}

export function normalizeThaiId(value?: string | null): string {
  return (value ?? '').replace(/\D/g, '').slice(0, 13);
}

export function formatThaiId(value?: string | null): string {
  const digits = normalizeThaiId(value);
  if (!digits) return '—';
  if (digits.length !== 13) return digits;
  return `${digits[0]}-${digits.slice(1, 5)}-${digits.slice(5, 10)}-${digits.slice(10, 12)}-${digits[12]}`;
}

export function formatThaiDateTime(value?: Timestamp | string | null): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value.toDate();
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('th-TH', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatThaiDate(value?: Timestamp | string | null): string {
  if (!value) return '—';
  const date = typeof value === 'string' ? new Date(value) : value.toDate();
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('th-TH', {
    day: 'numeric',
    month: 'short',
    year: '2-digit',
  }).format(date);
}
