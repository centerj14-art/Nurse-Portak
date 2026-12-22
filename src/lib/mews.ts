import { LochiaAmount, RiskLevel, UterineTone } from '../types/clinical';

export interface MewsInput {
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
}

export interface MewsResult {
  score: number;
  riskLevel: RiskLevel;
  triggers: string[];
  guidance: string;
}

export function calculatePostpartumMews(input: MewsInput): MewsResult {
  let score = 0;
  const triggers: string[] = [];

  // Systolic BP
  if (input.systolicBp < 90 || input.systolicBp >= 160) {
    score += 3;
    triggers.push(`SBP ${input.systolicBp} mmHg (วิกฤต)`);
  } else if (input.systolicBp < 100 || input.systolicBp >= 140) {
    score += 1;
    triggers.push(`SBP ${input.systolicBp} mmHg`);
  }

  // Diastolic BP
  if (input.diastolicBp >= 110) {
    score += 3;
    triggers.push(`DBP ${input.diastolicBp} mmHg (ความดันสูงรุนแรง)`);
  } else if (input.diastolicBp >= 90) {
    score += 1;
    triggers.push(`DBP ${input.diastolicBp} mmHg`);
  }

  // Heart rate
  if (input.heartRate >= 120 || input.heartRate < 50) {
    score += 3;
    triggers.push(`ชีพจร ${input.heartRate} ครั้ง/นาที`);
  } else if (input.heartRate >= 100 || input.heartRate < 60) {
    score += 1;
    triggers.push(`ชีพจร ${input.heartRate} ครั้ง/นาที`);
  }

  // Respiratory rate
  if (input.respiratoryRate >= 25 || input.respiratoryRate < 10) {
    score += 3;
    triggers.push(`อัตราการหายใจ ${input.respiratoryRate}/นาที`);
  } else if (input.respiratoryRate >= 21) {
    score += 1;
    triggers.push(`หายใจเร็ว ${input.respiratoryRate}/นาที`);
  }

  // Temperature
  if (input.temperature >= 38.5 || input.temperature < 35.5) {
    score += 2;
    triggers.push(`อุณหภูมิ ${input.temperature.toFixed(1)} °C`);
  } else if (input.temperature >= 38.0 || input.temperature < 36.0) {
    score += 1;
    triggers.push(`ไข้ต่ำ ${input.temperature.toFixed(1)} °C`);
  }

  // SpO2
  if (input.spo2 < 92) {
    score += 3;
    triggers.push(`SpO₂ ต่ำ ${input.spo2}%`);
  } else if (input.spo2 < 95) {
    score += 1;
    triggers.push(`SpO₂ ${input.spo2}%`);
  }

  // Uterine tone
  if (input.uterineTone === 'boggy') {
    score += 3;
    triggers.push('มดลูกนุ่มไม่หดรัดตัว (เสี่ยง PPH)');
  } else if (input.uterineTone === 'soft') {
    score += 1;
    triggers.push('มดลูกค่อนข้างนุ่ม');
  }

  // Lochia
  if (input.lochiaAmount === 'heavy') {
    score += 3;
    triggers.push('เลือดออก/น้ำคาวปลามากผิดปกติ');
  } else if (input.lochiaAmount === 'foul') {
    score += 2;
    triggers.push('น้ำคาวปลามีกลิ่นเหม็น (สงสัยติดเชื้อ)');
  } else if (input.lochiaAmount === 'moderate') {
    score += 1;
  }

  // Preeclampsia symptoms
  if (input.preeclampsiaSymptoms.length > 0) {
    score += Math.min(3, input.preeclampsiaSymptoms.length);
    triggers.push(`อาการเตือนครรภ์เป็นพิษ: ${input.preeclampsiaSymptoms.slice(0, 2).join(', ')}`);
  }

  // Severe pain
  if (input.painScore >= 8) {
    score += 1;
    triggers.push(`ปวดระดับรุนแรง (${input.painScore}/10)`);
  }

  // Postpartum depression screen (EPDS >= 13 flags risk)
  if (typeof input.epdsScore === 'number' && input.epdsScore >= 13) {
    score += 1;
    triggers.push(`คะแนนคัดกรอง EPDS สูง (${input.epdsScore}/30)`);
  }

  const cappedScore = Math.min(20, score);

  let riskLevel: RiskLevel = 'low';
  let guidance = 'เฝ้าระวังตามปกติ ประเมินสัญญาณชีพและมดลูกทุก 4–8 ชั่วโมง พร้อมส่งเสริมการเลี้ยงลูกด้วยนมแม่';

  if (
    cappedScore >= 6 ||
    input.lochiaAmount === 'heavy' ||
    input.uterineTone === 'boggy' ||
    input.systolicBp >= 160 ||
    input.diastolicBp >= 110 ||
    input.spo2 < 92
  ) {
    riskLevel = 'critical';
    guidance =
      'รายงานสูติแพทย์ทันที ประเมินซ้ำทุก 15 นาที เตรียมเปิดเส้นน้ำเกลือ ยากระตุ้นการหดรัดตัวมดลูก หรือยาลดความดันตามแผนการรักษา';
  } else if (cappedScore >= 4) {
    riskLevel = 'high';
    guidance =
      'เฝ้าระวังใกล้ชิดทุก 30–60 นาที แจ้งหัวหน้าเวรและแพทย์เจ้าของไข้ ติดตามปริมาณเลือดออกและการปัสสาวะอย่างต่อเนื่อง';
  } else if (cappedScore >= 2) {
    riskLevel = 'moderate';
    guidance =
      'ประเมินสัญญาณชีพและมดลูกซ้ำทุก 1–2 ชั่วโมง กระตุ้นการคลึงมดลูกและการถ่ายปัสสาวะ ประเมินซ้ำหากอาการไม่ดีขึ้น';
  }

  return {
    score: cappedScore,
    riskLevel,
    triggers,
    guidance,
  };
}
