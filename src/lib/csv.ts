import { DELIVERY_TYPE_LABELS, LOCHIA_LABELS, PatientCase, RISK_META, formatThaiDateTime } from '../types/clinical';

function escapeCsv(value: string | number | null | undefined): string {
  const str = String(value ?? '');
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportPatientsToCsv(patients: PatientCase[]): void {
  const headers = [
    'HN',
    'เลขบัตรประชาชน',
    'ชื่อ-สกุล',
    'อายุ',
    'หอผู้ป่วย',
    'เตียง',
    'วันเวลาคลอด',
    'วิธีคลอด',
    'G/P',
    'EBL (mL)',
    'ระดับความเสี่ยง',
    'คะแนน MEWS',
    'ความดันโลหิต',
    'ชีพจร (bpm)',
    'อุณหภูมิ (°C)',
    'น้ำคาวปลา',
    'ปัจจัยเสี่ยง',
    'สถานะ',
    'อัปเดตล่าสุด',
  ];

  const rows = patients.map((p) => [
    p.hn,
    p.nationalId || '',
    p.fullName,
    p.age,
    p.ward,
    p.bedNumber,
    formatThaiDateTime(p.deliveryDate),
    DELIVERY_TYPE_LABELS[p.deliveryType],
    p.gravidaPara,
    p.bloodLossMl,
    RISK_META[p.riskLevel].label,
    p.latestMews,
    p.latestBp,
    p.latestHr,
    p.latestTemp.toFixed(1),
    LOCHIA_LABELS[p.latestLochia],
    p.riskFactors.join('; '),
    p.status === 'active' ? 'กำลังเฝ้าระวัง' : 'จำหน่ายแล้ว',
    formatThaiDateTime(p.updatedAt),
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map(escapeCsv).join(','))
      .join('\r\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.setAttribute('download', `nurse-portal-postpartum-${today}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
