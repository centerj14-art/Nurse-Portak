import * as XLSX from 'xlsx';
import {
  BABY_TYPE_META,
  DISCHARGE_TYPE_META,
  RISK_META,
  SWELLING_COLOR_META,
  WOUND_COLOR_META,
  WoundCheck,
  formatThaiDateTime,
  formatThaiId,
  resolveDischargeType,
} from '../types/clinical';

function dateStamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function autoFitColumns(rows: Record<string, unknown>[], minWidth = 10, maxWidth = 42): { wch: number }[] {
  if (rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    let maxLen = key.length;
    for (const row of rows) {
      const val = String(row[key] ?? '');
      if (val.length > maxLen) maxLen = val.length;
    }
    return { wch: Math.min(maxWidth, Math.max(minWidth, maxLen + 4)) };
  });
}

function buildWoundRows(woundChecks: WoundCheck[]) {
  return woundChecks.map((w, index) => ({
    ลำดับ: index + 1,
    วันเวลาที่บันทึก: formatThaiDateTime(w.createdAt),
    'ชื่อ-สกุลมารดา': w.patientName,
    HN: w.hn ?? '',
    เลขบัตรประชาชน: w.nationalId ? formatThaiId(w.nationalId) : '',
    เตียง: w.bedNumber ?? '',
    'เพศทารก / แฝด': w.babyType ? BABY_TYPE_META[w.babyType].label : 'ไม่ระบุ',
    'ระดับความเจ็บ (1-10)': w.painLevel,
    สีแผล: `${WOUND_COLOR_META[w.woundColor].label} (${WOUND_COLOR_META[w.woundColor].severityLabel})`,
    การบวม: `${SWELLING_COLOR_META[w.swellingColor].label} (${SWELLING_COLOR_META[w.swellingColor].severityLabel})`,
    'น้ำเหลือง / หนอง': DISCHARGE_TYPE_META[resolveDischargeType(w)].label,
    กลิ่น: w.hasOdor ? 'มีกลิ่น' : 'ไม่มี',
    'ความพึงพอใจ (1-5)': w.satisfaction,
    เจ้าหน้าที่ผู้บันทึก: w.recordedBy,
    ระดับความเสี่ยงแผล: RISK_META[w.riskLevel].shortLabel,
    หมายเหตุ: w.notes ?? '',
  }));
}

function buildSummaryRows(woundChecks: WoundCheck[]) {
  const uniqueWoundKeys = new Set<string>();
  const highRiskKeys = new Set<string>();
  const seenBabyKeys = new Set<string>();
  let babyBoy = 0;
  let babyGirl = 0;
  let babyTwins = 0;

  for (const w of woundChecks) {
    const key = (w.patientId || w.hn || w.patientName || w.id).trim().toLowerCase();
    uniqueWoundKeys.add(key);

    if (w.riskLevel === 'high' || w.riskLevel === 'critical') {
      highRiskKeys.add(key);
    }

    if (w.babyType && !seenBabyKeys.has(key)) {
      seenBabyKeys.add(key);
      if (w.babyType === 'boy') babyBoy += 1;
      else if (w.babyType === 'girl') babyGirl += 1;
      else if (w.babyType === 'twins') babyTwins += 1;
    }
  }

  const babyUnknown = Math.max(0, uniqueWoundKeys.size - seenBabyKeys.size);
  const totalWounds = woundChecks.length;
  const avgPain =
    totalWounds > 0
      ? (woundChecks.reduce((acc, w) => acc + w.painLevel, 0) / totalWounds).toFixed(1)
      : '0.0';
  const avgSatisfaction =
    totalWounds > 0
      ? (woundChecks.reduce((acc, w) => acc + w.satisfaction, 0) / totalWounds).toFixed(1)
      : '0.0';

  const woundColor = (c: 'pink' | 'yellow' | 'red' | 'green') =>
    woundChecks.filter((w) => w.woundColor === c).length;
  const swellingColor = (c: 'green' | 'yellow' | 'red') =>
    woundChecks.filter((w) => w.swellingColor === c).length;
  const dischargeCount = (d: 'none' | 'serous' | 'pus') =>
    woundChecks.filter((w) => resolveDischargeType(w) === d).length;
  const odorCount = woundChecks.filter((w) => w.hasOdor).length;

  return [
    { หัวข้อ: 'วันที่ส่งออกรายงาน', ค่า: formatThaiDateTime(new Date().toISOString()) },
    { หัวข้อ: 'เฝ้าระวังแผลฝีเย็บ (ราย)', ค่า: uniqueWoundKeys.size },
    { หัวข้อ: 'จำนวนบันทึกแผลฝีเย็บทั้งหมด (ครั้ง)', ค่า: totalWounds },
    { หัวข้อ: 'กลุ่มเสี่ยงสูง / วิกฤต (ราย)', ค่า: highRiskKeys.size },
    { หัวข้อ: 'ทารก: ลูกชาย (ราย)', ค่า: babyBoy },
    { หัวข้อ: 'ทารก: ลูกสาว (ราย)', ค่า: babyGirl },
    { หัวข้อ: 'ทารก: แฝด (ราย)', ค่า: babyTwins },
    { หัวข้อ: 'ทารก: ไม่ระบุ (ราย)', ค่า: babyUnknown },
    { หัวข้อ: 'ระดับความเจ็บปวดเฉลี่ย (เต็ม 10)', ค่า: avgPain },
    { หัวข้อ: 'ระดับความพึงพอใจเฉลี่ย (เต็ม 5)', ค่า: avgSatisfaction },
    { หัวข้อ: 'สีแผล: ชมพู (ปกติ)', ค่า: woundColor('pink') },
    { หัวข้อ: 'สีแผล: เหลือง (เฝ้าระวัง)', ค่า: woundColor('yellow') },
    { หัวข้อ: 'สีแผล: แดง (เสี่ยงสูง)', ค่า: woundColor('red') },
    { หัวข้อ: 'สีแผล: เขียว (วิกฤต)', ค่า: woundColor('green') },
    { หัวข้อ: 'การบวม: เขียว (ปกติ)', ค่า: swellingColor('green') },
    { หัวข้อ: 'การบวม: เหลือง (เฝ้าระวัง)', ค่า: swellingColor('yellow') },
    { หัวข้อ: 'การบวม: แดง (เสี่ยงสูง)', ค่า: swellingColor('red') },
    { หัวข้อ: 'น้ำเหลือง/หนอง: ไม่มี', ค่า: dischargeCount('none') },
    { หัวข้อ: 'น้ำเหลือง/หนอง: มีน้ำเหลือง', ค่า: dischargeCount('serous') },
    { หัวข้อ: 'น้ำเหลือง/หนอง: มีหนอง', ค่า: dischargeCount('pus') },
    { หัวข้อ: 'กลิ่นแผล: มีกลิ่น', ค่า: odorCount },
    { หัวข้อ: 'กลิ่นแผล: ไม่มีกลิ่น', ค่า: totalWounds - odorCount },
  ];
}

function appendSheet(
  wb: XLSX.WorkBook,
  sheetName: string,
  rows: Record<string, unknown>[],
  emptyFallback: Record<string, unknown>
) {
  const safeRows = rows.length > 0 ? rows : [emptyFallback];
  const ws = XLSX.utils.json_to_sheet(safeRows);
  ws['!cols'] = autoFitColumns(safeRows);
  XLSX.utils.book_append_sheet(wb, ws, sheetName);
}

export function exportFullReportToExcel(woundChecks: WoundCheck[]): void {
  const wb = XLSX.utils.book_new();
  appendSheet(
    wb,
    'สรุปภาพรวม',
    buildSummaryRows(woundChecks),
    { หัวข้อ: 'ไม่มีข้อมูล', ค่า: 0 }
  );
  appendSheet(
    wb,
    'ผลติดตามแผลฝีเย็บ',
    buildWoundRows(woundChecks),
    { หมายเหตุ: 'ยังไม่มีข้อมูลการติดตามแผลฝีเย็บ' }
  );
  XLSX.writeFile(wb, `NursePortal_Report_${dateStamp()}.xlsx`);
}

export function exportWoundsToExcel(woundChecks: WoundCheck[]): void {
  const wb = XLSX.utils.book_new();
  appendSheet(
    wb,
    'ผลติดตามแผลฝีเย็บ',
    buildWoundRows(woundChecks),
    { หมายเหตุ: 'ยังไม่มีข้อมูลการติดตามแผลฝีเย็บ' }
  );
  XLSX.writeFile(wb, `NursePortal_Wounds_${dateStamp()}.xlsx`);
}
