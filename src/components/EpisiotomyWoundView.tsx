import { FormEvent, useMemo, useState } from 'react';
import { Check, Star } from 'lucide-react';
import {
  BABY_TYPE_META,
  BabyType,
  DISCHARGE_TYPE_META,
  DischargeType,
  RISK_META,
  SATISFACTION_LABELS,
  SWELLING_COLOR_META,
  SwellingColor,
  WOUND_COLOR_META,
  WoundCheck,
  WoundColor,
  evaluateWoundRisk,
  formatThaiDateTime,
  formatThaiId,
  resolveDischargeType,
} from '../types/clinical';
import { CreateWoundCheckInput } from '../lib/firestoreService';
import { BabyBadge, BabyIcon } from './BabyIcon';
import { ThaiIdInput } from './ThaiIdInput';

interface EpisiotomyWoundViewProps {
  woundChecks: WoundCheck[];
  loading: boolean;
  onSaveWoundCheck: (input: CreateWoundCheckInput) => Promise<void>;
}

const PAIN_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const;
const WOUND_COLORS: WoundColor[] = ['pink', 'yellow', 'red', 'green'];
const SWELLING_COLORS: SwellingColor[] = ['green', 'yellow', 'red'];

const STAR_CUTE_PALETTE: Record<
  number,
  { fill: string; stroke: string; bg: string; border: string; text: string }
> = {
  1: { fill: '#C4B5FD', stroke: '#A78BFA', bg: '#F5F3FF', border: '#DDD6FE', text: '#6D28D9' },
  2: { fill: '#7DD3FC', stroke: '#38BDF8', bg: '#F0F9FF', border: '#BAE6FD', text: '#0369A1' },
  3: { fill: '#FCD34D', stroke: '#F59E0B', bg: '#FFFBEB', border: '#FDE68A', text: '#B45309' },
  4: { fill: '#FDBA74', stroke: '#F97316', bg: '#FFF7ED', border: '#FED7AA', text: '#C2410C' },
  5: { fill: '#F9A8D4', stroke: '#EC4899', bg: '#FDF2F8', border: '#FBCFE8', text: '#BE185D' },
};

const STAFF_STORAGE_KEY = 'nurse-portal-staff-list-v1';
const DEFAULT_STAFF_LIST: string[] = [
  '1. พว. กมลวรรณ ใจดี',
  '2. พว. ณัฐธิดา ศรีสุข',
  '3. พว. พรทิพย์ วงศ์สวัสดิ์',
  '4. พว. สิริมา พลอยงาม',
  '5. พว. จิราพร แสงทอง',
  '6. พว. ชลธิชา สุขสันต์',
  '7. พว. ปวีณา รุ่งเรือง',
  '8. พว. ธนพร แก้วมณี',
  '9. พว. วราภรณ์ มีสุข',
  '10. พว. ศิริลักษณ์ บุญมา',
  '11. พว. อารยา ชื่นใจ',
  '12. พว. นภัสสร พงษ์ไทย',
  '13. พว. มณีรัตน์ จันทร์เพ็ญ',
  '14. พว. พิมพ์ชนก ทองดี',
  '15. พว. รัชนีกร ศิริชัย',
];

function loadStaffList(): string[] {
  try {
    const raw = window.localStorage.getItem(STAFF_STORAGE_KEY);
    if (!raw) return DEFAULT_STAFF_LIST;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length === 15) {
      return parsed.map((item, idx) => String(item || '').trim() || DEFAULT_STAFF_LIST[idx]);
    }
  } catch {
    // Fallback to default list
  }
  return DEFAULT_STAFF_LIST;
}

function getPainButtonStyle(level: number, selected: boolean): string {
  if (!selected) {
    return 'bg-white text-[#0F212B] border-[#CBD5DC] hover:border-[#0F6A6E] hover:bg-[#F6F8F9]';
  }
  if (level <= 3) {
    return 'bg-[#15803D] text-white border-[#15803D]';
  }
  if (level <= 6) {
    return 'bg-[#D97706] text-white border-[#D97706]';
  }
  return 'bg-[#DC2626] text-white border-[#DC2626]';
}

function getPainDescription(level: number): string {
  if (level <= 2) return 'เจ็บเล็กน้อยมาก';
  if (level <= 4) return 'เจ็บเล็กน้อย';
  if (level <= 6) return 'เจ็บปานกลาง';
  if (level <= 8) return 'เจ็บมาก';
  return 'เจ็บรุนแรงมาก';
}

export function EpisiotomyWoundView({
  woundChecks,
  loading,
  onSaveWoundCheck,
}: EpisiotomyWoundViewProps) {
  const [manualName, setManualName] = useState('');
  const [manualNationalId, setManualNationalId] = useState('');
  const [manualHn, setManualHn] = useState('');
  const [manualBed, setManualBed] = useState('');
  const [babyType, setBabyType] = useState<BabyType | undefined>(undefined);

  const [painLevel, setPainLevel] = useState<number>(3);
  const [woundColor, setWoundColor] = useState<WoundColor>('pink');
  const [swellingColor, setSwellingColor] = useState<SwellingColor>('green');
  const [dischargeType, setDischargeType] = useState<DischargeType>('none');
  const [hasOdor, setHasOdor] = useState<boolean>(false);
  const [satisfaction, setSatisfaction] = useState<number>(4);
  const [staffList, setStaffList] = useState<string[]>(() => loadStaffList());
  const [editingStaff, setEditingStaff] = useState(false);
  const [staffName, setStaffName] = useState<string>('');
  const [notes, setNotes] = useState('');

  const handleUpdateStaffSlot = (index: number, value: string) => {
    setStaffList((prev) => {
      const next = [...prev];
      const oldValue = next[index];
      next[index] = value;
      try {
        window.localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage error
      }
      if (staffName === oldValue) {
        setStaffName(value);
      }
      return next;
    });
  };

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const evaluation = useMemo(
    () =>
      evaluateWoundRisk({
        painLevel,
        woundColor,
        swellingColor,
        hasDischarge: dischargeType !== 'none',
        dischargeType,
        hasOdor,
      }),
    [painLevel, woundColor, swellingColor, dischargeType, hasOdor]
  );

  const riskMeta = RISK_META[evaluation.riskLevel];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const targetName = manualName.trim();
    if (!targetName) {
      setError('กรุณาระบุชื่อผู้ป่วยก่อนบันทึก');
      return;
    }

    if (!staffName.trim()) {
      setError('กรุณาเลือกผู้บันทึกความพึงพอใจจากรายการ');
      return;
    }

    if (manualNationalId.trim() && !/^[0-9]{13}$/.test(manualNationalId.trim())) {
      setError('เลขบัตรประชาชนต้องเป็นตัวเลข 13 หลัก');
      return;
    }

    const hnSuffix = manualHn.trim().replace(/^HN\s*/i, '');
    if (hnSuffix && !/^[A-Za-z0-9\-/]+$/.test(hnSuffix)) {
      setError('เลข HN ใช้ได้เฉพาะตัวเลข ตัวอักษรภาษาอังกฤษ และเครื่องหมาย - หรือ /');
      return;
    }

    setSaving(true);
    try {
      await onSaveWoundCheck({
        patient: null,
        patientName: targetName,
        nationalId: manualNationalId.trim() || undefined,
        hn: hnSuffix ? `HN${hnSuffix}` : undefined,
        bedNumber: manualBed.trim() || undefined,
        babyType,
        painLevel,
        woundColor,
        swellingColor,
        hasDischarge: dischargeType !== 'none',
        dischargeType,
        hasOdor,
        satisfaction,
        staffName: staffName.trim(),
        notes: notes.trim() || undefined,
      });

      setNotes('');
      setBabyType(undefined);
      setPainLevel(3);
      setWoundColor('pink');
      setSwellingColor('green');
      setDischargeType('none');
      setHasOdor(false);
      setSatisfaction(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 sm:gap-6 items-start">
        {/* Main Assessment Form */}
        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="xl:col-span-8 bg-white border border-[#E0E7EB] rounded-lg divide-y divide-[#E0E7EB] overflow-hidden"
        >
          {/* Patient identification */}
          <div className="p-4 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-[#0F212B]">ข้อมูลผู้ป่วย</h2>
              <p className="text-xs text-[#526470] mt-0.5 leading-relaxed">
                กรอกชื่อผู้ป่วย เลขบัตรประชาชน HN และหมายเลขเตียง
              </p>
            </div>

            <div className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#4E616D] mb-1.5">
                    ชื่อ-สกุล <span className="text-[#B91C1C]">*</span>
                  </label>
                  <input
                    type="text"
                    value={manualName}
                    onChange={(e) => setManualName(e.target.value)}
                    placeholder="ระบุชื่อมารดา"
                    maxLength={120}
                    className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4E616D] mb-1.5">
                    HN (ไม่บังคับ)
                  </label>
                  <div className="flex items-stretch">
                    <span
                      className="inline-flex items-center px-2.5 text-sm font-mono font-semibold text-[#0F212B] bg-[#F1F5F7] border border-r-0 border-[#CBD5DC] rounded-l-md select-none shrink-0"
                      aria-hidden="true"
                    >
                      HN
                    </span>
                    <input
                      type="text"
                      value={manualHn}
                      onChange={(e) =>
                        setManualHn(e.target.value.replace(/^HN\s*/i, '').replace(/\s+/g, ''))
                      }
                      placeholder="เช่น 69-0101"
                      maxLength={22}
                      aria-label="เลข HN"
                      className="w-full min-w-0 px-3 py-2 text-sm font-mono tabular-nums border border-[#CBD5DC] rounded-r-md bg-white focus:outline-none focus:border-[#0F6A6E]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4E616D] mb-1.5">
                    เตียง / ห้อง
                  </label>
                  <input
                    type="text"
                    value={manualBed}
                    onChange={(e) => setManualBed(e.target.value)}
                    placeholder="เช่น PP-01"
                    maxLength={24}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5DC] rounded-md"
                  />
                </div>
              </div>

              <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3.5 md:gap-4 pt-1">
                <ThaiIdInput value={manualNationalId} onChange={setManualNationalId} />

                {/* Baby sex / twins cute icon selector aligned on same line */}
                <div className="space-y-1 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-medium text-[#4E616D]">
                      ข้อมูลทารกแรกเกิด
                    </p>
                    {babyType && (
                      <span className={`text-[11px] font-semibold ${BABY_TYPE_META[babyType].textClass}`}>
                        · {BABY_TYPE_META[babyType].label}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(['boy', 'girl', 'twins'] as BabyType[]).map((type) => {
                      const meta = BABY_TYPE_META[type];
                      const active = babyType === type;
                      return (
                        <button
                          key={type}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setBabyType((prev) => (prev === type ? undefined : type))}
                          style={
                            active
                              ? { backgroundColor: meta.activeBg, borderColor: meta.activeBorder }
                              : undefined
                          }
                          className={`inline-flex items-center justify-center gap-1 px-2 h-8 rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                            active
                              ? `border-2 font-semibold ${meta.textClass}`
                              : 'bg-white border-[#E0E7EB] text-[#4E616D] font-medium hover:border-[#CBD5DC] hover:bg-[#FAFBFB]'
                          }`}
                        >
                          <BabyIcon
                            type={type}
                            className={type === 'twins' ? 'w-6 h-4 shrink-0' : 'w-4 h-4 shrink-0'}
                          />
                          <span className="text-xs leading-none">{meta.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 1. Pain Level 1-10 */}
          <div className="p-4 sm:p-6 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
              <h3 className="text-sm font-semibold text-[#0F212B]">1. ระดับความเจ็บ (1–10)</h3>
              <span className="text-xs font-medium text-[#4E616D] tabular-nums">
                ระดับ {painLevel}/10 · {getPainDescription(painLevel)}
              </span>
            </div>

            <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
              {PAIN_LEVELS.map((level) => {
                const selected = painLevel === level;
                return (
                  <button
                    key={level}
                    type="button"
                    onClick={() => setPainLevel(level)}
                    aria-pressed={selected}
                    className={`h-11 sm:h-12 rounded-md border text-sm font-mono font-semibold tabular-nums transition-colors cursor-pointer ${getPainButtonStyle(
                      level,
                      selected
                    )}`}
                  >
                    {level}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-[#6E818C]">
              <span>1–3 น้อย</span>
              <span>4–6 ปานกลาง</span>
              <span>7–10 มาก</span>
            </div>
          </div>

          {/* 2. Wound Appearance by Color */}
          <div className="p-4 sm:p-6 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
              <h3 className="text-sm font-semibold text-[#0F212B]">2. ลักษณะแผลตามสี</h3>
              <span className={`text-xs font-medium ${WOUND_COLOR_META[woundColor].textClass}`}>
                สี{WOUND_COLOR_META[woundColor].label} · {WOUND_COLOR_META[woundColor].severityLabel}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
              {WOUND_COLORS.map((color) => {
                const meta = WOUND_COLOR_META[color];
                const selected = woundColor === color;
                return (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setWoundColor(color)}
                    aria-pressed={selected}
                    style={
                      selected
                        ? {
                            backgroundColor: meta.activeBg,
                            borderColor: meta.activeBorder,
                          }
                        : undefined
                    }
                    className={`p-3 sm:p-3.5 rounded-md border text-left transition-colors cursor-pointer flex flex-col gap-2 min-w-0 ${
                      selected
                        ? 'border-2'
                        : 'bg-white border-[#CBD5DC] hover:border-[#94A3B8]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className="w-6 h-6 rounded-full border border-black/15 shrink-0"
                        style={{ backgroundColor: meta.swatch }}
                        aria-hidden="true"
                      />
                      {selected && <Check className="w-4 h-4 text-[#0F212B] shrink-0" />}
                    </div>
                    <div className="min-w-0">
                      <p className={`text-sm font-semibold leading-tight ${selected ? meta.textClass : 'text-[#0F212B]'}`}>
                        {meta.label}
                      </p>
                      <p className={`text-[11px] font-medium mt-0.5 ${meta.textClass}`}>
                        {meta.severityLabel}
                      </p>
                      <p className="text-[11px] text-[#526470] mt-1 leading-snug">
                        {meta.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[#6E818C] leading-relaxed">
              ชมพู (ปกติ) → เหลือง (เฝ้าระวัง) → แดง (เสี่ยงสูง) → เขียว (ติดเชื้อ/วิกฤต)
            </p>
          </div>

          {/* 3. Swelling (Green / Yellow / Red) */}
          <div className="p-4 sm:p-6 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
              <h3 className="text-sm font-semibold text-[#0F212B]">3. การบวม</h3>
              <span className={`text-xs font-medium ${SWELLING_COLOR_META[swellingColor].textClass}`}>
                สี{SWELLING_COLOR_META[swellingColor].label} · {SWELLING_COLOR_META[swellingColor].severityLabel}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
              {SWELLING_COLORS.map((color) => {
                const meta = SWELLING_COLOR_META[color];
                const selected = swellingColor === color;
                return (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setSwellingColor(color)}
                    aria-pressed={selected}
                    style={
                      selected
                        ? {
                            backgroundColor: meta.activeBg,
                            borderColor: meta.activeBorder,
                          }
                        : undefined
                    }
                    className={`p-3 sm:p-3.5 rounded-md border text-left transition-colors cursor-pointer flex items-center gap-3 min-w-0 ${
                      selected
                        ? 'border-2'
                        : 'bg-white border-[#CBD5DC] hover:border-[#94A3B8]'
                    }`}
                  >
                    <span
                      className="w-6 h-6 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: meta.swatch }}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-semibold leading-tight ${selected ? meta.textClass : 'text-[#0F212B]'}`}>
                        {meta.label}{' '}
                        <span className={`text-[11px] font-medium ${meta.textClass}`}>
                          · {meta.severityLabel}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#526470] mt-0.5 leading-snug">{meta.description}</p>
                    </div>
                    {selected && <Check className="w-4 h-4 text-[#0F212B] shrink-0" />}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-[#6E818C] leading-relaxed">
              เขียว (ไม่บวม) → เหลือง (บวมเล็กน้อย) → แดง (บวมแดงมาก)
            </p>
          </div>

          {/* 4. Discharge / Pus & 5. Odor */}
          <div className="p-4 sm:p-6 space-y-5 sm:space-y-6">
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                <h3 className="text-sm font-semibold text-[#0F212B]">4. น้ำเหลือง / หนอง</h3>
                <span className={`text-xs ${DISCHARGE_TYPE_META[dischargeType].textClass}`}>
                  {DISCHARGE_TYPE_META[dischargeType].label}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['none', 'serous', 'pus'] as DischargeType[]).map((type) => {
                  const meta = DISCHARGE_TYPE_META[type];
                  const selected = dischargeType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setDischargeType(type)}
                      aria-pressed={selected}
                      className={`py-3 px-1.5 sm:px-3 text-[13px] sm:text-sm font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap min-h-[44px] ${
                        selected
                          ? meta.activeClass
                          : 'bg-white text-[#4E616D] border-[#CBD5DC] hover:border-[#0F6A6E]'
                      }`}
                    >
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-[#E0E7EB]">
              <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
                <h3 className="text-sm font-semibold text-[#0F212B]">5. กลิ่น</h3>
                <span className={`text-xs ${hasOdor ? 'text-[#DC2626] font-semibold' : 'text-[#4E616D]'}`}>
                  {hasOdor ? 'มี' : 'ไม่มี'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setHasOdor(false)}
                  aria-pressed={!hasOdor}
                  className={`py-3 px-4 text-sm rounded-md border transition-colors cursor-pointer min-h-[44px] ${
                    !hasOdor
                      ? 'bg-white text-[#0F212B] border-2 border-[#0F212B] font-semibold'
                      : 'bg-white text-[#4E616D] border-[#CBD5DC] hover:border-[#0F212B]'
                  }`}
                >
                  ไม่มี
                </button>
                <button
                  type="button"
                  onClick={() => setHasOdor(true)}
                  aria-pressed={hasOdor}
                  className={`py-3 px-4 text-sm rounded-md border transition-colors cursor-pointer min-h-[44px] ${
                    hasOdor
                      ? 'bg-[#EF4444] text-white border-2 border-[#DC2626] font-semibold'
                      : 'bg-white text-[#4E616D] border-[#CBD5DC] hover:border-[#EF4444]'
                  }`}
                >
                  มี
                </button>
              </div>
            </div>
          </div>

          {/* 6. Satisfaction & Staff Recorder */}
          <div className="p-4 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1">
              <h3 className="text-sm font-semibold text-[#0F212B]">6. ความพึงพอใจ</h3>
              <span
                className="text-xs font-medium tabular-nums"
                style={{ color: STAR_CUTE_PALETTE[satisfaction].text }}
              >
                {satisfaction}/5 · {SATISFACTION_LABELS[satisfaction]}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5">
              {[1, 2, 3, 4, 5].map((score) => {
                const selected = satisfaction === score;
                const filled = score <= satisfaction;
                const palette = STAR_CUTE_PALETTE[score];
                return (
                  <button
                    key={score}
                    type="button"
                    onClick={() => setSatisfaction(score)}
                    aria-pressed={selected}
                    style={
                      selected
                        ? {
                            backgroundColor: palette.bg,
                            borderColor: palette.stroke,
                            color: palette.text,
                          }
                        : filled
                          ? {
                              backgroundColor: palette.bg,
                              borderColor: palette.border,
                              color: palette.text,
                            }
                          : undefined
                    }
                    className={`py-3.5 px-2 rounded-xl border flex flex-col items-center gap-1.5 transition-all duration-150 hover:scale-[1.03] cursor-pointer ${
                      selected
                        ? 'border-2'
                        : filled
                          ? 'border'
                          : 'bg-white border-[#E5E9EC] text-[#6E818C] hover:border-[#F9A8D4]'
                    }`}
                  >
                    <Star
                      className="w-6 h-6 transition-transform duration-150"
                      style={
                        filled
                          ? { fill: palette.fill, color: palette.stroke }
                          : { fill: 'transparent', color: '#D1D9DF' }
                      }
                    />
                    <span className="text-xs font-mono font-semibold tabular-nums">{score}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-3 border-t border-[#E0E7EB] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="staff-recorder-select" className="block text-xs font-medium text-[#4E616D]">
                  ผู้บันทึกความพึงพอใจ <span className="text-[#B91C1C]">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setEditingStaff((v) => !v)}
                  className="text-xs font-medium text-[#0F6A6E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {editingStaff ? 'เสร็จสิ้น' : 'แก้ไขรายชื่อ'}
                </button>
              </div>

              {editingStaff ? (
                <div className="max-h-56 overflow-y-auto pr-1 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 border border-[#E0E7EB] rounded-md p-2.5 bg-[#FAFBFB]">
                  {staffList.map((name, idx) => (
                    <input
                      key={idx}
                      type="text"
                      value={name}
                      onChange={(e) => handleUpdateStaffSlot(idx, e.target.value)}
                      maxLength={120}
                      placeholder={`คนที่ ${idx + 1}`}
                      className="px-2.5 py-1.5 text-xs bg-white border border-[#CBD5DC] rounded"
                    />
                  ))}
                </div>
              ) : (
                <select
                  id="staff-recorder-select"
                  value={staffName}
                  onChange={(e) => setStaffName(e.target.value)}
                  required
                  className="w-full px-3 py-2.5 text-sm border border-[#CBD5DC] rounded-md bg-white text-[#0F212B] cursor-pointer"
                >
                  <option value="">-- กดเพื่อเลือกผู้บันทึก (15 คน) --</option>
                  {staffList.map((name, idx) => {
                    const label = name.trim() || `${idx + 1}. ไม่ระบุชื่อ`;
                    return (
                      <option key={idx} value={label}>
                        {label}
                      </option>
                    );
                  })}
                </select>
              )}
            </div>
          </div>

          {/* Notes & Submit */}
          <div className="p-4 sm:p-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#4E616D] mb-1.5">
                หมายเหตุเพิ่มเติม (ไม่บังคับ)
              </label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                maxLength={500}
                placeholder="บันทึกอาการหรือคำแนะนำเพิ่มเติม..."
                className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md resize-none"
              />
            </div>

            {error && (
              <p className="text-xs text-[#B91C1C]" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-3 px-5 text-sm font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
            >
              {saving ? 'กำลังบันทึกลง Firebase...' : 'บันทึกผลการติดตามแผลฝีเย็บ'}
            </button>
          </div>
        </form>

        {/* Live Summary Sidebar */}
        <div className="xl:col-span-4 space-y-6">
          <div className="bg-white border border-[#E0E7EB] rounded-lg p-6 space-y-4">
            <div>
              <p className="text-xs font-medium text-[#526470]">สรุปผลการประเมินแผล</p>
              <p className={`mt-1.5 text-xl font-semibold ${riskMeta.textClass}`}>
                {riskMeta.label}
              </p>
            </div>

            <div className="pt-3 border-t border-[#E0E7EB] space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-[#526470]">ระดับความเจ็บ</span>
                <span className="font-mono font-semibold tabular-nums text-[#0F212B]">{painLevel} / 10</span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-[#526470]">ลักษณะแผล</span>
                <span className={`inline-flex items-center gap-1.5 font-medium ${WOUND_COLOR_META[woundColor].textClass}`}>
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: WOUND_COLOR_META[woundColor].swatch }}
                    aria-hidden="true"
                  />
                  <span>
                    {WOUND_COLOR_META[woundColor].label} ({WOUND_COLOR_META[woundColor].severityLabel})
                  </span>
                </span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-[#526470]">การบวม</span>
                <span className={`inline-flex items-center gap-1.5 font-medium ${SWELLING_COLOR_META[swellingColor].textClass}`}>
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                    style={{ backgroundColor: SWELLING_COLOR_META[swellingColor].swatch }}
                    aria-hidden="true"
                  />
                  <span>
                    {SWELLING_COLOR_META[swellingColor].label} ({SWELLING_COLOR_META[swellingColor].severityLabel})
                  </span>
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526470]">น้ำเหลือง / หนอง</span>
                <span className={DISCHARGE_TYPE_META[dischargeType].textClass}>
                  {DISCHARGE_TYPE_META[dischargeType].label}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#526470]">กลิ่น</span>
                <span className={hasOdor ? 'font-medium text-[#B91C1C]' : 'text-[#0F212B]'}>
                  {hasOdor ? 'มี' : 'ไม่มี'}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#526470]">ความพึงพอใจ</span>
                <span
                  className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums"
                  style={{ color: STAR_CUTE_PALETTE[satisfaction].text }}
                >
                  <Star
                    className="w-3.5 h-3.5"
                    style={{
                      fill: STAR_CUTE_PALETTE[satisfaction].fill,
                      color: STAR_CUTE_PALETTE[satisfaction].stroke,
                    }}
                  />
                  <span>{satisfaction} / 5</span>
                </span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-[#526470] shrink-0">เจ้าหน้าที่ผู้บันทึก</span>
                <span className="text-[#0F212B] font-medium truncate">
                  {staffName.trim() || '—'}
                </span>
              </div>
            </div>

            <div className="pt-3 border-t border-[#E0E7EB]">
              <p className="text-xs font-medium text-[#4E616D] mb-1">คำแนะนำเบื้องต้น</p>
              <p className="text-xs text-[#526470] leading-relaxed">{evaluation.advice}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Wound Tracking Records */}
      <div className="bg-white border border-[#E0E7EB] rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-[#E0E7EB] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-[#0F212B]">ประวัติการติดตามแผลฝีเย็บล่าสุด</h2>
            <p className="text-xs text-[#526470] mt-0.5 tabular-nums">
              บันทึกทั้งหมด {woundChecks.length} รายการ
            </p>
          </div>
        </div>

        {loading ? (
          <div className="p-4 sm:p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-10 bg-[#F1F5F7] rounded animate-pulse" />
            ))}
          </div>
        ) : woundChecks.length === 0 ? (
          <div className="p-8 sm:p-10 text-center text-sm text-[#4E616D]">
            ยังไม่มีบันทึกการติดตามแผลฝีเย็บ กรอกแบบฟอร์มด้านบนเพื่อบันทึกครั้งแรก
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden divide-y divide-[#E0E7EB]">
              {woundChecks.slice(0, 15).map((item) => {
                const rMeta = RISK_META[item.riskLevel];
                const dMeta = DISCHARGE_TYPE_META[resolveDischargeType(item)];
                const starPal = STAR_CUTE_PALETTE[item.satisfaction] || STAR_CUTE_PALETTE[5];
                return (
                  <div key={item.id} className="p-4 space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-[#0F212B] break-words">
                            {item.patientName}
                          </p>
                          <BabyBadge type={item.babyType} />
                        </div>
                        {(item.hn || item.bedNumber || item.nationalId) && (
                          <p className="text-[11px] font-mono tabular-nums text-[#6E818C] mt-0.5 break-all">
                            {[
                              item.hn,
                              item.bedNumber ? `เตียง ${item.bedNumber}` : '',
                              item.nationalId ? formatThaiId(item.nationalId) : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </p>
                        )}
                      </div>
                      <span className={`font-semibold whitespace-nowrap shrink-0 ${rMeta.textClass}`}>
                        {rMeta.shortLabel}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 pt-1 text-[12px]">
                      <div className="flex justify-between gap-2">
                        <span className="text-[#6E818C]">เจ็บ</span>
                        <span className="font-mono font-semibold tabular-nums text-[#0F212B]">
                          {item.painLevel}/10
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#6E818C]">กลิ่น</span>
                        <span className={item.hasOdor ? 'text-[#DC2626] font-semibold' : 'text-[#4E616D]'}>
                          {item.hasOdor ? 'มี' : 'ไม่มี'}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#6E818C]">สีแผล</span>
                        <span className={`font-medium ${WOUND_COLOR_META[item.woundColor].textClass}`}>
                          {WOUND_COLOR_META[item.woundColor].label} ({WOUND_COLOR_META[item.woundColor].severityLabel})
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#6E818C]">การบวม</span>
                        <span className={`font-medium ${SWELLING_COLOR_META[item.swellingColor].textClass}`}>
                          {SWELLING_COLOR_META[item.swellingColor].label} ({SWELLING_COLOR_META[item.swellingColor].severityLabel})
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#6E818C]">น้ำเหลือง/หนอง</span>
                        <span className={dMeta.textClass}>{dMeta.label}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#6E818C]">พึงพอใจ</span>
                        <span className="inline-flex items-center gap-1 font-mono font-semibold" style={{ color: starPal.text }}>
                          <Star className="w-3 h-3" style={{ fill: starPal.fill, color: starPal.stroke }} />
                          <span>{item.satisfaction}/5</span>
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1.5 border-t border-[#F0F4F6] text-[11px] text-[#6E818C]">
                      <span className="break-words">ผู้บันทึก: {item.recordedBy}</span>
                      <span className="tabular-nums whitespace-nowrap">{formatThaiDateTime(item.createdAt)}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Desktop Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#E0E7EB] text-xs font-medium text-[#526470] bg-[#FAFBFB]">
                    <th className="py-3 px-4 whitespace-nowrap">วันเวลา</th>
                    <th className="py-3 px-4 whitespace-nowrap">ผู้ป่วย</th>
                    <th className="py-3 px-4 whitespace-nowrap text-right">ความเจ็บ</th>
                    <th className="py-3 px-4 whitespace-nowrap">สีแผล</th>
                    <th className="py-3 px-4 whitespace-nowrap">การบวม</th>
                    <th className="py-3 px-4 whitespace-nowrap">น้ำเหลือง / หนอง</th>
                    <th className="py-3 px-4 whitespace-nowrap">กลิ่น</th>
                    <th className="py-3 px-4 whitespace-nowrap text-right">พึงพอใจ</th>
                    <th className="py-3 px-4 whitespace-nowrap">เจ้าหน้าที่ผู้บันทึก</th>
                    <th className="py-3 px-4 whitespace-nowrap">สถานะ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E0E7EB] text-xs">
                  {woundChecks.slice(0, 15).map((item) => {
                    const rMeta = RISK_META[item.riskLevel];
                    const dType = resolveDischargeType(item);
                    const dMeta = DISCHARGE_TYPE_META[dType];
                    return (
                      <tr key={item.id} className="hover:bg-[#FAFBFB]">
                        <td className="py-3 px-4 whitespace-nowrap tabular-nums text-[#526470]">
                          {formatThaiDateTime(item.createdAt)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-[#0F212B]">{item.patientName}</span>
                            <BabyBadge type={item.babyType} />
                          </div>
                          {(item.hn || item.bedNumber || item.nationalId) && (
                            <div className="text-[11px] font-mono tabular-nums text-[#6E818C]">
                              {[
                                item.hn,
                                item.bedNumber ? `เตียง ${item.bedNumber}` : '',
                                item.nationalId ? formatThaiId(item.nationalId) : '',
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-right font-mono font-semibold tabular-nums text-[#0F212B]">
                          {item.painLevel}/10
                        </td>
                        <td className={`py-3 px-4 whitespace-nowrap font-medium ${WOUND_COLOR_META[item.woundColor].textClass}`}>
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                              style={{ backgroundColor: WOUND_COLOR_META[item.woundColor].swatch }}
                              aria-hidden="true"
                            />
                            <span>
                              {WOUND_COLOR_META[item.woundColor].label} ({WOUND_COLOR_META[item.woundColor].severityLabel})
                            </span>
                          </span>
                        </td>
                        <td className={`py-3 px-4 whitespace-nowrap font-medium ${SWELLING_COLOR_META[item.swellingColor].textClass}`}>
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                              style={{ backgroundColor: SWELLING_COLOR_META[item.swellingColor].swatch }}
                              aria-hidden="true"
                            />
                            <span>
                              {SWELLING_COLOR_META[item.swellingColor].label} ({SWELLING_COLOR_META[item.swellingColor].severityLabel})
                            </span>
                          </span>
                        </td>
                        <td className={`py-3 px-4 whitespace-nowrap ${dMeta.textClass}`}>
                          {dMeta.label}
                        </td>
                        <td className={`py-3 px-4 whitespace-nowrap ${item.hasOdor ? 'text-[#B91C1C] font-medium' : 'text-[#4E616D]'}`}>
                          {item.hasOdor ? 'มี' : 'ไม่มี'}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-right font-mono font-semibold tabular-nums text-[#BE185D]">
                          <span className="inline-flex items-center gap-1">
                            <Star
                              className="w-3.5 h-3.5"
                              style={{
                                fill: (STAR_CUTE_PALETTE[item.satisfaction] || STAR_CUTE_PALETTE[5]).fill,
                                color: (STAR_CUTE_PALETTE[item.satisfaction] || STAR_CUTE_PALETTE[5]).stroke,
                              }}
                            />
                            <span>{item.satisfaction}/5</span>
                          </span>
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap text-[#4E616D]">
                          {item.recordedBy}
                        </td>
                        <td className={`py-3 px-4 whitespace-nowrap font-medium ${rMeta.textClass}`}>
                          {rMeta.shortLabel}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
