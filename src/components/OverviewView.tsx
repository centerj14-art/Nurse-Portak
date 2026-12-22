import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, FileSpreadsheet, Star } from 'lucide-react';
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
  formatThaiDateTime,
  resolveDischargeType,
} from '../types/clinical';
import { exportFullReportToExcel } from '../lib/excel';
import { BabyBadge, BabyIcon } from './BabyIcon';

const WOUND_ORDER: WoundColor[] = ['pink', 'yellow', 'red', 'green'];
const SWELLING_ORDER: SwellingColor[] = ['green', 'yellow', 'red'];
const DISCHARGE_ORDER: DischargeType[] = ['none', 'serous', 'pus'];

const STAR_CUTE_PALETTE: Record<number, { fill: string; stroke: string; text: string }> = {
  1: { fill: '#C4B5FD', stroke: '#A78BFA', text: '#6D28D9' },
  2: { fill: '#7DD3FC', stroke: '#38BDF8', text: '#0369A1' },
  3: { fill: '#FCD34D', stroke: '#F59E0B', text: '#B45309' },
  4: { fill: '#FDBA74', stroke: '#F97316', text: '#C2410C' },
  5: { fill: '#F9A8D4', stroke: '#EC4899', text: '#BE185D' },
};

interface OverviewViewProps {
  woundChecks: WoundCheck[];
  loading: boolean;
  onNavigateWounds: () => void;
}

export function OverviewView({
  woundChecks,
  loading,
  onNavigateWounds,
}: OverviewViewProps) {
  const analytics = useMemo(() => {
    const woundPatientKeys = new Set<string>();
    const highRiskWoundKeys = new Set<string>();
    const seenBabyKeys = new Set<string>();
    let totalPain = 0;
    let totalSatisfaction = 0;
    let odorYes = 0;

    const woundColorCounts: Record<WoundColor, number> = { pink: 0, yellow: 0, red: 0, green: 0 };
    const swellingCounts: Record<SwellingColor, number> = { green: 0, yellow: 0, red: 0 };
    const dischargeCounts: Record<DischargeType, number> = { none: 0, serous: 0, pus: 0 };
    const satisfactionCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    const babyCounts: Record<BabyType, number> = { boy: 0, girl: 0, twins: 0 };
    const painBuckets = { mild: 0, moderate: 0, severe: 0 };

    for (const w of woundChecks) {
      const key = (w.patientId || w.hn || w.patientName || w.id).trim().toLowerCase();
      woundPatientKeys.add(key);

      if (w.riskLevel === 'high' || w.riskLevel === 'critical') {
        highRiskWoundKeys.add(key);
      }

      if (w.babyType && !seenBabyKeys.has(key)) {
        babyCounts[w.babyType] += 1;
        seenBabyKeys.add(key);
      }

      woundColorCounts[w.woundColor] = (woundColorCounts[w.woundColor] ?? 0) + 1;
      swellingCounts[w.swellingColor] = (swellingCounts[w.swellingColor] ?? 0) + 1;

      const dType = resolveDischargeType(w);
      dischargeCounts[dType] = (dischargeCounts[dType] ?? 0) + 1;

      if (w.hasOdor) odorYes += 1;

      totalPain += w.painLevel;
      if (w.painLevel <= 3) painBuckets.mild += 1;
      else if (w.painLevel <= 6) painBuckets.moderate += 1;
      else painBuckets.severe += 1;

      const score = Math.min(5, Math.max(1, Math.round(w.satisfaction)));
      totalSatisfaction += w.satisfaction;
      satisfactionCounts[score] = (satisfactionCounts[score] ?? 0) + 1;
    }

    const totalWounds = woundChecks.length;
    const avgSatisfaction = totalWounds > 0 ? totalSatisfaction / totalWounds : 0;
    const avgPain = totalWounds > 0 ? totalPain / totalWounds : 0;

    const woundColorChart = WOUND_ORDER.map((color) => ({
      key: color,
      name: WOUND_COLOR_META[color].label,
      severity: WOUND_COLOR_META[color].severityLabel,
      count: woundColorCounts[color],
      color: WOUND_COLOR_META[color].swatch,
    }));

    const swellingChart = SWELLING_ORDER.map((sw) => ({
      key: sw,
      name: SWELLING_COLOR_META[sw].label,
      severity: SWELLING_COLOR_META[sw].severityLabel,
      count: swellingCounts[sw],
      color: SWELLING_COLOR_META[sw].swatch,
    }));

    const satisfactionChart = [1, 2, 3, 4, 5].map((level) => ({
      level,
      name: `${level} ดาว`,
      label: SATISFACTION_LABELS[level],
      count: satisfactionCounts[level] ?? 0,
      fill: STAR_CUTE_PALETTE[level].fill,
      stroke: STAR_CUTE_PALETTE[level].stroke,
    }));

    const dischargeOdorChart = [
      { key: 'none', name: 'ไม่มีน้ำเหลือง', count: dischargeCounts.none, fill: '#CBD5DC' },
      { key: 'serous', name: 'น้ำเหลือง', count: dischargeCounts.serous, fill: '#EF4444' },
      { key: 'pus', name: 'มีหนอง', count: dischargeCounts.pus, fill: '#B91C1C' },
      { key: 'odorNo', name: 'ไม่มีกลิ่น', count: totalWounds - odorYes, fill: '#94A3B8' },
      { key: 'odorYes', name: 'มีกลิ่น', count: odorYes, fill: '#DC2626' },
    ];

    const painChart = [
      { key: 'mild', name: 'น้อย (1–3)', count: painBuckets.mild, color: '#16A34A' },
      { key: 'moderate', name: 'ปานกลาง (4–6)', count: painBuckets.moderate, color: '#EAB308' },
      { key: 'severe', name: 'มาก (7–10)', count: painBuckets.severe, color: '#DC2626' },
    ];

    const babyChart = (['boy', 'girl', 'twins'] as BabyType[]).map((type) => ({
      key: type,
      name: BABY_TYPE_META[type].label,
      count: babyCounts[type],
      color: type === 'boy' ? '#38BDF8' : type === 'girl' ? '#F472B6' : '#A78BFA',
    }));

    return {
      uniqueWoundPatients: woundPatientKeys.size,
      highRiskWoundPatients: highRiskWoundKeys.size,
      totalWounds,
      avgSatisfaction,
      avgPain,
      odorYes,
      odorNo: totalWounds - odorYes,
      woundColorCounts,
      woundColorChart,
      swellingCounts,
      swellingChart,
      dischargeCounts,
      dischargeOdorChart,
      satisfactionCounts,
      satisfactionChart,
      painBuckets,
      painChart,
      babyCounts,
      babyChart,
    };
  }, [woundChecks]);

  if (loading) {
    return (
      <div className="space-y-5 sm:space-y-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 bg-white border border-[#E0E7EB] rounded-lg animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
          <div className="lg:col-span-7 h-72 bg-white border border-[#E0E7EB] rounded-lg animate-pulse" />
          <div className="lg:col-span-5 h-72 bg-white border border-[#E0E7EB] rounded-lg animate-pulse" />
        </div>
      </div>
    );
  }

  const totalWounds = analytics.totalWounds;
  const roundedAvgStar = Math.round(analytics.avgSatisfaction);
  const avgStarLabel =
    totalWounds > 0 ? SATISFACTION_LABELS[Math.min(5, Math.max(1, roundedAvgStar))] : '0 คะแนน';
  const toPct = (count: number, total: number) => (total > 0 ? Math.round((count / total) * 100) : 0);

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Top Action Bar with Export Excel */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
        <p className="text-xs sm:text-sm text-[#526470] leading-snug">
          สรุปข้อมูลการเฝ้าระวังแผลฝีเย็บ ผลวิเคราะห์ และความพึงพอใจ
        </p>
        <button
          type="button"
          onClick={() => exportFullReportToExcel(woundChecks)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[42px] sm:min-h-[38px] text-xs font-semibold text-[#15803D] bg-white hover:bg-[#F0FDF4] border border-[#86EFAC] rounded-md transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <FileSpreadsheet className="w-4 h-4 shrink-0" />
          <span>Export Excel (.xlsx)</span>
        </button>
      </div>

      {/* Row 1: Primary KPI Summary Strip */}
      <div className="bg-[#E0E7EB] border border-[#E0E7EB] rounded-lg overflow-hidden grid grid-cols-2 lg:grid-cols-4 gap-px">
        <div className="bg-white p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-[#526470] leading-snug">เฝ้าระวังแผลฝีเย็บ</p>
            <p className="mt-2 text-2xl sm:text-3xl font-semibold tabular-nums font-mono text-[#0F6A6E]">
              {analytics.uniqueWoundPatients}
              <span className="ml-1 text-xs sm:text-sm font-sans font-normal text-[#6E818C]">ราย</span>
            </p>
          </div>
          <p className="mt-2 text-[11px] sm:text-xs text-[#6E818C] leading-snug tabular-nums">
            จากผู้บันทึกทั้งหมด
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-[#526470] leading-snug">บันทึกทั้งหมด</p>
            <p className="mt-2 text-2xl sm:text-3xl font-semibold tabular-nums font-mono text-[#0F212B]">
              {totalWounds}
              <span className="ml-1 text-xs sm:text-sm font-sans font-normal text-[#6E818C]">ครั้ง</span>
            </p>
          </div>
          <p className="mt-2 text-[11px] sm:text-xs text-[#6E818C] leading-snug tabular-nums">
            ปวดเฉลี่ย {totalWounds > 0 ? analytics.avgPain.toFixed(1) : '0.0'} / 10
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-[#526470] leading-snug">กลุ่มเสี่ยงสูง / วิกฤต</p>
            <p
              className={`mt-2 text-2xl sm:text-3xl font-semibold tabular-nums font-mono ${
                analytics.highRiskWoundPatients > 0 ? 'text-[#B91C1C]' : 'text-[#0F212B]'
              }`}
            >
              {analytics.highRiskWoundPatients}
              <span className="ml-1 text-xs sm:text-sm font-sans font-normal text-[#6E818C]">ราย</span>
            </p>
          </div>
          <p className="mt-2 text-[11px] sm:text-xs text-[#6E818C] leading-snug">
            ต้องติดตามใกล้ชิด
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <p className="text-xs font-medium text-[#526470] leading-snug">ความพึงพอใจเฉลี่ย</p>
            <div className="mt-2 flex items-center gap-1.5 sm:gap-2">
              <Star className="w-5 h-5 sm:w-6 sm:h-6 fill-[#F9A8D4] text-[#EC4899] shrink-0" />
              <span className="text-2xl sm:text-3xl font-semibold tabular-nums font-mono text-[#BE185D]">
                {totalWounds > 0 ? analytics.avgSatisfaction.toFixed(1) : '0.0'}
              </span>
              <span className="text-xs font-mono text-[#9D174D]/70">/ 5</span>
            </div>
          </div>
          <p className="mt-2 text-[11px] sm:text-xs text-[#6E818C] leading-snug tabular-nums">
            {totalWounds > 0 ? `${avgStarLabel} (${totalWounds} ครั้ง)` : 'จาก 0 การประเมิน'}
          </p>
        </div>
      </div>

      {/* Row 2: Wound Color Chart + Satisfaction Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6">
        <div className="lg:col-span-7 bg-white border border-[#E0E7EB] rounded-lg p-4 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5">
            <div>
              <h2 className="text-sm font-semibold text-[#0F212B] leading-snug">
                กราฟลักษณะสีแผลฝีเย็บ
              </h2>
              <p className="text-xs text-[#526470] mt-0.5 tabular-nums">
                รวม {totalWounds} ครั้ง ({analytics.uniqueWoundPatients} ราย)
              </p>
            </div>
            <button
              type="button"
              onClick={onNavigateWounds}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F6A6E] hover:underline whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
            >
              <span>ดูผลแผลทั้งหมด</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-52 sm:h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.woundColorChart} barSize={44}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E0E7EB" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#4E616D' }} axisLine={false} tickLine={false} />
                <YAxis
                  allowDecimals={false}
                  domain={[0, (max: number) => Math.max(4, max + 1)]}
                  tick={{ fontSize: 11, fill: '#526470' }}
                  axisLine={false}
                  tickLine={false}
                  width={28}
                />
                <Tooltip
                  cursor={{ fill: '#F6F8F9' }}
                  formatter={(value, _name, item) => [
                    `${value} ครั้ง (${toPct(Number(value), totalWounds)}%)`,
                    `สี${item.payload.name} (${item.payload.severity})`,
                  ]}
                  contentStyle={{ borderRadius: 6, border: '1px solid #E0E7EB', fontSize: 12 }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {analytics.woundColorChart.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
            {WOUND_ORDER.map((color) => {
              const meta = WOUND_COLOR_META[color];
              const count = analytics.woundColorCounts[color];
              return (
                <div key={color} className="bg-[#FAFBFB] border border-[#EBF0F2] rounded-md p-2.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                      style={{ backgroundColor: meta.swatch }}
                      aria-hidden="true"
                    />
                    <span className="font-medium text-[#0F212B]">{meta.label}</span>
                  </div>
                  <p className={`mt-1 text-[11px] font-medium ${meta.textClass}`}>{meta.severityLabel}</p>
                  <p className="mt-0.5 font-mono tabular-nums text-[#526470]">
                    {count} ({toPct(count, totalWounds)}%)
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Satisfaction Chart Card */}
        <div className="lg:col-span-5 bg-white border border-[#E0E7EB] rounded-lg p-4 sm:p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-[#0F212B] leading-snug">
                กราฟระดับความพึงพอใจ
              </h2>
              <p className="text-xs text-[#526470] mt-0.5 leading-snug">
                คะแนนดาว 1–5 จากการประเมินทั้งหมด
              </p>
            </div>

            <div className="bg-[#FDF2F8] border border-[#FBCFE8] rounded-lg p-3.5 sm:p-4 flex items-center justify-between gap-3">
              <div>
                <div className="flex items-baseline gap-1.5">
                  <span className="text-3xl font-semibold font-mono tabular-nums text-[#BE185D]">
                    {totalWounds > 0 ? analytics.avgSatisfaction.toFixed(1) : '0.0'}
                  </span>
                  <span className="text-xs font-mono text-[#9D174D]/80">/ 5.0</span>
                </div>
                <p className="mt-0.5 text-xs font-medium text-[#9D174D]">{avgStarLabel}</p>
              </div>
              <div className="flex items-center gap-0.5" aria-label={`คะแนนเฉลี่ย ${analytics.avgSatisfaction.toFixed(1)} จาก 5`}>
                {[1, 2, 3, 4, 5].map((star) => {
                  const filled = totalWounds > 0 && star <= roundedAvgStar;
                  return (
                    <Star
                      key={star}
                      className="w-5 h-5"
                      style={
                        filled
                          ? { fill: STAR_CUTE_PALETTE[star].fill, color: STAR_CUTE_PALETTE[star].stroke }
                          : { fill: '#FFFFFF', color: '#FBCFE8' }
                      }
                    />
                  );
                })}
              </div>
            </div>

            <div className="h-44 sm:h-48">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.satisfactionChart} barSize={32}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E0E7EB" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#4E616D' }} axisLine={false} tickLine={false} />
                  <YAxis
                    allowDecimals={false}
                    domain={[0, (max: number) => Math.max(4, max + 1)]}
                    tick={{ fontSize: 11, fill: '#526470' }}
                    axisLine={false}
                    tickLine={false}
                    width={24}
                  />
                  <Tooltip
                    cursor={{ fill: '#FDF2F8' }}
                    formatter={(value, _name, item) => [
                      `${value} ครั้ง (${toPct(Number(value), totalWounds)}%)`,
                      item.payload.label,
                    ]}
                    contentStyle={{ borderRadius: 6, border: '1px solid #FBCFE8', fontSize: 12 }}
                  />
                  <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                    {analytics.satisfactionChart.map((entry) => (
                      <Cell key={entry.level} fill={entry.fill} stroke={entry.stroke} strokeWidth={1.5} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E0E7EB] flex items-center justify-between gap-2 text-xs">
            <span className="text-[#526470]">ระดับพึงพอใจ – พึงพอใจมาก (4–5 ดาว)</span>
            <span className="font-mono font-semibold tabular-nums text-[#BE185D] whitespace-nowrap">
              {toPct(
                (analytics.satisfactionCounts[4] ?? 0) + (analytics.satisfactionCounts[5] ?? 0),
                totalWounds
              )}
              %
            </span>
          </div>
        </div>
      </div>

      {/* Row 3: Swelling Chart + Discharge/Odor Chart + Pain Chart */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Swelling */}
        <div className="bg-white border border-[#E0E7EB] rounded-lg p-4 sm:p-6 space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-[#0F212B] leading-snug">กราฟระดับการบวม</h2>
            <p className="text-xs text-[#526470] mt-0.5">เขียว (ปกติ) · เหลือง · แดง</p>
          </div>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.swellingChart} barSize={38}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E0E7EB" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#4E616D' }} axisLine={false} tickLine={false} />
                <YAxis
                  allowDecimals={false}
                  domain={[0, (max: number) => Math.max(4, max + 1)]}
                  tick={{ fontSize: 11, fill: '#526470' }}
                  axisLine={false}
                  tickLine={false}
                  width={24}
                />
                <Tooltip
                  cursor={{ fill: '#F6F8F9' }}
                  formatter={(value, _name, item) => [
                    `${value} ครั้ง (${toPct(Number(value), totalWounds)}%)`,
                    `${item.payload.name} (${item.payload.severity})`,
                  ]}
                  contentStyle={{ borderRadius: 6, border: '1px solid #E0E7EB', fontSize: 12 }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {analytics.swellingChart.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-[11px] text-center">
            {SWELLING_ORDER.map((sw) => (
              <div key={sw} className="bg-[#FAFBFB] border border-[#EBF0F2] rounded p-1.5">
                <p className={SWELLING_COLOR_META[sw].textClass}>{SWELLING_COLOR_META[sw].severityLabel}</p>
                <p className="font-mono font-semibold tabular-nums text-[#0F212B]">{analytics.swellingCounts[sw]}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Discharge & Odor */}
        <div className="bg-white border border-[#E0E7EB] rounded-lg p-4 sm:p-6 space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-[#0F212B] leading-snug">กราฟน้ำเหลือง / หนอง & กลิ่น</h2>
            <p className="text-xs text-[#526470] mt-0.5">สีแดง = พบความผิดปกติที่ต้องเฝ้าระวัง</p>
          </div>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.dischargeOdorChart} layout="vertical" barSize={16} margin={{ left: 10, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E0E7EB" horizontal={false} />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  domain={[0, (max: number) => Math.max(4, max + 1)]}
                  tick={{ fontSize: 11, fill: '#526470' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  tick={{ fontSize: 11, fill: '#4E616D' }}
                  axisLine={false}
                  tickLine={false}
                  width={78}
                />
                <Tooltip
                  cursor={{ fill: '#F6F8F9' }}
                  formatter={(value) => [`${value} ครั้ง (${toPct(Number(value), totalWounds)}%)`, 'จำนวน']}
                  contentStyle={{ borderRadius: 6, border: '1px solid #E0E7EB', fontSize: 12 }}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                  {analytics.dischargeOdorChart.map((entry) => (
                    <Cell key={entry.key} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-[11px] text-center">
            {DISCHARGE_ORDER.map((dt) => (
              <div
                key={dt}
                className={`border rounded p-1.5 ${
                  dt !== 'none' && analytics.dischargeCounts[dt] > 0
                    ? 'bg-[#EF4444] border-[#DC2626] text-white'
                    : 'bg-white border-[#CBD5DC] text-[#0F212B]'
                }`}
              >
                <p className="leading-snug">{DISCHARGE_TYPE_META[dt].label}</p>
                <p className="font-mono font-semibold tabular-nums">{analytics.dischargeCounts[dt]}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Pain Level */}
        <div className="bg-white border border-[#E0E7EB] rounded-lg p-4 sm:p-6 space-y-3 md:col-span-2 lg:col-span-1">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0F212B] leading-snug">กราฟระดับความเจ็บปวด</h2>
              <p className="text-xs text-[#526470] mt-0.5">แบ่งช่วง 1–3 · 4–6 · 7–10</p>
            </div>
            <span className="text-xs font-mono font-semibold tabular-nums text-[#0F212B] whitespace-nowrap">
              เฉลี่ย {totalWounds > 0 ? analytics.avgPain.toFixed(1) : '0.0'}/10
            </span>
          </div>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.painChart} barSize={38}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E0E7EB" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#4E616D' }} axisLine={false} tickLine={false} />
                <YAxis
                  allowDecimals={false}
                  domain={[0, (max: number) => Math.max(4, max + 1)]}
                  tick={{ fontSize: 11, fill: '#526470' }}
                  axisLine={false}
                  tickLine={false}
                  width={24}
                />
                <Tooltip
                  cursor={{ fill: '#F6F8F9' }}
                  formatter={(value) => [`${value} ครั้ง (${toPct(Number(value), totalWounds)}%)`, 'จำนวน']}
                  contentStyle={{ borderRadius: 6, border: '1px solid #E0E7EB', fontSize: 12 }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {analytics.painChart.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-[11px] text-center">
            <div className="bg-[#F0FDF4] border border-[#BBF7D0] rounded p-1.5 text-[#15803D]">
              <p>น้อย</p>
              <p className="font-mono font-semibold tabular-nums">{analytics.painBuckets.mild}</p>
            </div>
            <div className="bg-[#FEFCE8] border border-[#FEF08A] rounded p-1.5 text-[#A16207]">
              <p>ปานกลาง</p>
              <p className="font-mono font-semibold tabular-nums">{analytics.painBuckets.moderate}</p>
            </div>
            <div className="bg-[#FEF2F2] border border-[#FECACA] rounded p-1.5 text-[#B91C1C]">
              <p>มาก</p>
              <p className="font-mono font-semibold tabular-nums">{analytics.painBuckets.severe}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Row 4: Baby Sex / Twins Summary */}
      <div className="bg-white border border-[#E0E7EB] rounded-lg p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
          <div>
            <h2 className="text-sm font-semibold text-[#0F212B] leading-snug">
              สรุปทารกแรกเกิด (ลูกชาย / ลูกสาว / แฝด)
            </h2>
            <p className="text-xs text-[#526470] mt-0.5 tabular-nums">
              นับรวมแยกตามรายบุคคลไม่ซ้ำกัน
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          <div className="md:col-span-5 grid grid-cols-3 gap-2.5">
            {(['boy', 'girl', 'twins'] as BabyType[]).map((type) => {
              const meta = BABY_TYPE_META[type];
              return (
                <div
                  key={type}
                  style={{ backgroundColor: meta.activeBg }}
                  className="border border-[#E0E7EB] rounded-lg p-3 flex flex-col items-center gap-1.5 text-center"
                >
                  <BabyIcon type={type} className={type === 'twins' ? 'w-9 h-7' : 'w-7 h-7'} />
                  <span className={`text-xs font-medium leading-snug ${meta.textClass}`}>
                    {meta.label}
                  </span>
                  <span className={`text-lg font-semibold font-mono tabular-nums ${meta.textClass}`}>
                    {analytics.babyCounts[type]}
                  </span>
                </div>
              );
            })}
          </div>
          <div className="md:col-span-7 h-44">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics.babyChart} barSize={44}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E0E7EB" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#4E616D' }} axisLine={false} tickLine={false} />
                <YAxis
                  allowDecimals={false}
                  domain={[0, (max: number) => Math.max(4, max + 1)]}
                  tick={{ fontSize: 11, fill: '#526470' }}
                  axisLine={false}
                  tickLine={false}
                  width={28}
                />
                <Tooltip
                  cursor={{ fill: '#F6F8F9' }}
                  formatter={(value) => [`${value} ราย`, 'จำนวน']}
                  contentStyle={{ borderRadius: 6, border: '1px solid #E0E7EB', fontSize: 12 }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {analytics.babyChart.map((entry) => (
                    <Cell key={entry.key} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Wound Feed */}
      {woundChecks.length > 0 && (
        <div className="bg-white border border-[#E0E7EB] rounded-lg overflow-hidden">
          <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#E0E7EB] flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#0F212B] leading-snug">
                ผลติดตามแผลฝีเย็บล่าสุด
              </h2>
              <p className="text-xs text-[#526470] mt-0.5 leading-snug">แสดง 5 รายการล่าสุด</p>
            </div>
            <button
              type="button"
              onClick={onNavigateWounds}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0F6A6E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>ดูทั้งหมด</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-[#E0E7EB]">
            {woundChecks.slice(0, 5).map((w) => {
              const rMeta = RISK_META[w.riskLevel];
              const wMeta = WOUND_COLOR_META[w.woundColor];
              const sMeta = SWELLING_COLOR_META[w.swellingColor];
              const dMeta = DISCHARGE_TYPE_META[resolveDischargeType(w)];
              return (
                <div key={w.id} className="px-4 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-sm font-semibold text-[#0F212B] break-words">{w.patientName}</span>
                      <BabyBadge type={w.babyType} />
                      {(w.hn || w.bedNumber) && (
                        <span className="text-[11px] font-mono tabular-nums text-[#6E818C]">
                          {[w.hn, w.bedNumber ? `เตียง ${w.bedNumber}` : ''].filter(Boolean).join(' · ')}
                        </span>
                      )}
                      <span className={`font-semibold ${rMeta.textClass}`}>{rMeta.shortLabel}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#526470]">
                      <span className="font-mono tabular-nums">ปวด {w.painLevel}/10</span>
                      <span className={`inline-flex items-center gap-1 ${wMeta.textClass}`}>
                        <span
                          className="w-2 h-2 rounded-full border border-black/15 shrink-0"
                          style={{ backgroundColor: wMeta.swatch }}
                          aria-hidden="true"
                        />
                        {wMeta.label}
                      </span>
                      <span className={`inline-flex items-center gap-1 ${sMeta.textClass}`}>
                        <span
                          className="w-2 h-2 rounded-full border border-black/15 shrink-0"
                          style={{ backgroundColor: sMeta.swatch }}
                          aria-hidden="true"
                        />
                        บวม{sMeta.label}
                      </span>
                      <span className={dMeta.textClass}>{dMeta.label}</span>
                      <span className={w.hasOdor ? 'text-[#B91C1C] font-medium' : ''}>
                        กลิ่น: {w.hasOdor ? 'มี' : 'ไม่มี'}
                      </span>
                    </div>
                  </div>
                  <div className="flex sm:flex-col sm:items-end justify-between gap-1 shrink-0">
                    <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums text-[#BE185D]">
                      <Star className="w-3.5 h-3.5 fill-[#F9A8D4] text-[#EC4899]" />
                      <span>{w.satisfaction}/5</span>
                    </span>
                    <span className="text-[11px] text-[#6E818C] tabular-nums whitespace-nowrap">
                      {formatThaiDateTime(w.createdAt)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
