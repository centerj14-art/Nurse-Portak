import { useEffect, useState } from 'react';
import {
  Activity,
  FileSpreadsheet,
  HeartPulse,
  LogOut,
  Menu,
  Star,
  X,
} from 'lucide-react';
import { exportWoundsToExcel } from './lib/excel';
import { BabyBadge } from './components/BabyIcon';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { EpisiotomyWoundView } from './components/EpisiotomyWoundView';
import { OverviewView } from './components/OverviewView';
import { ProfileSettingsView } from './components/ProfileSettingsView';
import {
  CreateWoundCheckInput,
  createWoundCheck,
  subscribeToWoundChecks,
} from './lib/firestoreService';
import {
  DISCHARGE_TYPE_META,
  RISK_META,
  SWELLING_COLOR_META,
  WOUND_COLOR_META,
  WoundCheck,
  formatThaiDateTime,
  formatThaiId,
  resolveDischargeType,
} from './types/clinical';

type MainMenu = 'wound' | 'monitor' | 'profile';
type MonitorSubTab = 'overview' | 'wounds';

function PortalWorkspace() {
  const { user, profile, authReady, signOutUser } = useAuth();
  const [mainMenu, setMainMenu] = useState<MainMenu>('wound');
  const [monitorTab, setMonitorTab] = useState<MonitorSubTab>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [woundChecks, setWoundChecks] = useState<WoundCheck[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const uid = user?.uid;

  useEffect(() => {
    if (!authReady || !uid) {
      setWoundChecks([]);
      setDataLoading(false);
      return;
    }

    setDataLoading(true);
    setDataError(null);

    const unsubWounds = subscribeToWoundChecks(
      uid,
      (rows) => {
        setWoundChecks(rows);
        setDataLoading(false);
      },
      (err) => {
        setDataError(err.message);
        setDataLoading(false);
      }
    );

    return () => {
      unsubWounds();
    };
  }, [authReady, uid]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#F6F8F9] flex items-center justify-center">
        <p className="text-sm text-[#526470]">กำลังตรวจสอบการเข้าสู่ระบบ...</p>
      </div>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  const handleSaveWoundCheck = async (input: CreateWoundCheckInput) => {
    if (!user) return;
    const recorderName = profile?.displayName || user.displayName || user.email || 'พยาบาลวิชาชีพ';
    await createWoundCheck(user.uid, recorderName, input);
    setToast('บันทึกผลการติดตามแผลฝีเย็บเรียบร้อยแล้ว');
  };

  // Exactly 2 primary navigation menus
  const primaryMenus: { key: 'wound' | 'monitor'; label: string; icon: typeof Activity }[] = [
    { key: 'wound', label: 'ติดตามแผลฝีเย็บ', icon: HeartPulse },
    { key: 'monitor', label: 'Nurse Monitor', icon: Activity },
  ];

  const handleSelectMenu = (menu: MainMenu) => {
    setMainMenu(menu);
    setMobileMenuOpen(false);
  };

  const pageTitle =
    mainMenu === 'wound'
      ? 'ติดตามแผลฝีเย็บ'
      : mainMenu === 'monitor'
        ? 'Nurse Monitor'
        : 'โปรไฟล์และการตั้งค่า';

  const avgSatisfaction =
    woundChecks.length > 0
      ? (woundChecks.reduce((acc, w) => acc + w.satisfaction, 0) / woundChecks.length).toFixed(1)
      : '—';

  const highRiskWoundCount = woundChecks.filter(
    (w) => w.riskLevel === 'high' || w.riskLevel === 'critical'
  ).length;

  return (
    <div className="min-h-screen bg-[#F6F8F9] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-64 shrink-0 bg-white border-r border-[#E0E7EB] sticky top-0 h-screen">
        <div className="h-16 px-6 flex items-center border-b border-[#E0E7EB]">
          <span className="font-display text-lg font-bold tracking-tight text-[#0F212B] whitespace-nowrap">
            Nurse Portal
          </span>
        </div>

        <nav className="flex-1 p-4 space-y-1.5" aria-label="เมนูหลัก">
          {primaryMenus.map((item) => {
            const Icon = item.icon;
            const active = mainMenu === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelectMenu(item.key)}
                className={`w-full flex items-center justify-between px-3.5 py-3 text-sm rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#EBF4F4] text-[#0F6A6E] font-semibold'
                    : 'text-[#4E616D] hover:bg-[#F6F8F9] hover:text-[#0F212B] font-medium'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E0E7EB] space-y-3">
          <button
            type="button"
            onClick={() => handleSelectMenu('profile')}
            className="w-full flex items-center gap-2.5 px-1.5 py-1.5 rounded-md hover:bg-[#F6F8F9] transition-colors text-left cursor-pointer"
          >
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={profile?.displayName || 'Nurse'}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-[#E0E7EB] shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-[#EBF4F4] text-[#0F6A6E] flex items-center justify-center text-xs font-semibold shrink-0">
                {(profile?.displayName || 'N').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#0F212B] truncate">
                {profile?.displayName || user.displayName || 'พยาบาลวิชาชีพ'}
              </p>
              <p className="text-[11px] text-[#6E818C] truncate">{user.email}</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => void signOutUser()}
            className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#526470] hover:text-[#0F212B] hover:bg-[#F6F8F9] rounded-md transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>ออกจากระบบ</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 lg:hidden bg-[#0F212B]/40 flex">
          <div className="w-[min(288px,85vw)] bg-white h-full flex flex-col border-r border-[#E0E7EB]">
            <div className="h-14 sm:h-16 px-4 sm:px-5 flex items-center justify-between border-b border-[#E0E7EB]">
              <span className="font-display text-lg font-bold text-[#0F212B]">Nurse Portal</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-[#526470]"
                aria-label="ปิดเมนู"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-4 space-y-1.5">
              {primaryMenus.map((item) => {
                const Icon = item.icon;
                const active = mainMenu === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => handleSelectMenu(item.key)}
                    className={`w-full flex items-center justify-between px-3.5 py-3 text-sm rounded-md ${
                      active ? 'bg-[#EBF4F4] text-[#0F6A6E] font-semibold' : 'text-[#4E616D]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#E0E7EB] space-y-2">
              <button
                type="button"
                onClick={() => handleSelectMenu('profile')}
                className="w-full text-left px-3 py-2 text-xs text-[#4E616D]"
              >
                โปรไฟล์ ({user.email})
              </button>
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs font-medium text-[#B91C1C]"
              >
                <LogOut className="w-4 h-4" />
                <span>ออกจากระบบ</span>
              </button>
            </div>
          </div>
          <button
            type="button"
            className="flex-1"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="ปิดเมนูด้านข้าง"
          />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 sm:h-16 bg-white border-b border-[#E0E7EB] px-3.5 sm:px-8 flex items-center justify-between gap-2.5 sm:gap-4 sticky top-0 z-20">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-1.5 text-[#4E616D] hover:text-[#0F212B] min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0"
              aria-label="เปิดเมนู"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-[15px] sm:text-lg font-semibold text-[#0F212B] leading-tight truncate">
              {pageTitle}
            </h1>
          </div>
        </header>

        <main className="flex-1 p-3.5 sm:p-8 max-w-[1280px] w-full mx-auto space-y-5 sm:space-y-6">
          {dataError && (
            <div className="p-3.5 sm:p-4 bg-[#FEF2F2] border border-[#FECACA] rounded-md text-xs text-[#B91C1C] break-words">
              พบข้อผิดพลาดในการโหลดข้อมูลจาก Firebase: {dataError}
            </div>
          )}

          {toast && (
            <div
              className="fixed bottom-4 left-3.5 right-3.5 sm:left-auto sm:right-6 sm:bottom-6 sm:max-w-sm z-50 bg-[#0F212B] text-white text-xs font-medium px-4 py-3 rounded-md shadow-lg leading-snug"
              role="status"
            >
              {toast}
            </div>
          )}

          {mainMenu === 'wound' ? (
            <EpisiotomyWoundView
              woundChecks={woundChecks}
              loading={dataLoading}
              onSaveWoundCheck={handleSaveWoundCheck}
            />
          ) : mainMenu === 'profile' ? (
            <ProfileSettingsView />
          ) : (
            <div className="space-y-6">
              {/* Sub-navigation inside Nurse Monitor */}
              <div className="flex items-center gap-1 p-1 bg-[#EBF0F2] rounded-lg w-full sm:w-fit overflow-x-auto max-w-full">
                {(
                  [
                    { key: 'overview', label: 'แดชบอร์ด' },
                    { key: 'wounds', label: `ผลแผลฝีเย็บ (${woundChecks.length})` },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setMonitorTab(tab.key)}
                    className={`px-3 sm:px-3.5 py-2 sm:py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer flex-1 sm:flex-initial ${
                      monitorTab === tab.key
                        ? 'bg-white text-[#0F212B] shadow-xs'
                        : 'text-[#526470] hover:text-[#0F212B]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {monitorTab === 'overview' ? (
                <OverviewView
                  woundChecks={woundChecks}
                  loading={dataLoading}
                  onNavigateWounds={() => setMonitorTab('wounds')}
                />
              ) : (
                <div className="space-y-5 sm:space-y-6">
                  {/* Wound checks KPI summary inside Nurse Monitor */}
                  <div className="bg-[#E0E7EB] border border-[#E0E7EB] rounded-lg overflow-hidden grid grid-cols-2 sm:grid-cols-3 gap-px">
                    <div className="bg-white p-4 sm:p-5">
                      <p className="text-xs font-medium text-[#526470] leading-snug">บันทึกแผลฝีเย็บทั้งหมด</p>
                      <p className="mt-1.5 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-[#0F212B]">
                        {woundChecks.length}
                      </p>
                    </div>
                    <div className="bg-white p-4 sm:p-5">
                      <p className="text-xs font-medium text-[#526470] leading-snug">แผลเสี่ยงสูง / วิกฤต</p>
                      <p
                        className={`mt-1.5 text-xl sm:text-2xl font-semibold font-mono tabular-nums ${
                          highRiskWoundCount > 0 ? 'text-[#B91C1C]' : 'text-[#0F212B]'
                        }`}
                      >
                        {highRiskWoundCount}
                      </p>
                    </div>
                    <div className="bg-white p-4 sm:p-5 col-span-2 sm:col-span-1">
                      <p className="text-xs font-medium text-[#526470] leading-snug">ความพึงพอใจเฉลี่ย</p>
                      <p className="mt-1.5 inline-flex items-center gap-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-[#BE185D]">
                        <Star className="w-5 h-5 fill-[#F9A8D4] text-[#EC4899] shrink-0" />
                        <span>{avgSatisfaction} / 5</span>
                      </p>
                    </div>
                  </div>

                  <div className="bg-white border border-[#E0E7EB] rounded-lg overflow-hidden">
                    <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#E0E7EB] flex flex-wrap items-center justify-between gap-2.5">
                      <h2 className="text-sm font-semibold text-[#0F212B] leading-snug">
                        รายการติดตามแผลฝีเย็บทั้งหมด
                      </h2>
                      <div className="flex items-center gap-2.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => exportWoundsToExcel(woundChecks)}
                          disabled={woundChecks.length === 0}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#15803D] bg-white hover:bg-[#F0FDF4] border border-[#BBF7D0] rounded-md disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
                          <span>Export Excel</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSelectMenu('wound')}
                          className="text-xs font-medium text-[#0F6A6E] hover:underline whitespace-nowrap shrink-0 cursor-pointer py-1"
                        >
                          + บันทึกเพิ่ม
                        </button>
                      </div>
                    </div>

                    {woundChecks.length === 0 ? (
                      <div className="p-8 sm:p-10 text-center text-sm text-[#4E616D]">
                        ยังไม่มีบันทึกการติดตามแผลฝีเย็บ
                      </div>
                    ) : (
                      <>
                        {/* Mobile stacked card list */}
                        <div className="md:hidden divide-y divide-[#E0E7EB]">
                          {woundChecks.map((w) => {
                            const rMeta = RISK_META[w.riskLevel];
                            const dType = resolveDischargeType(w);
                            const dMeta = DISCHARGE_TYPE_META[dType];
                            const wMeta = WOUND_COLOR_META[w.woundColor];
                            const sMeta = SWELLING_COLOR_META[w.swellingColor];
                            return (
                              <div key={w.id} className="p-4 space-y-2.5">
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p className="text-sm font-semibold text-[#0F212B] break-words leading-snug">
                                        {w.patientName}
                                      </p>
                                      <BabyBadge type={w.babyType} />
                                    </div>
                                    {(w.hn || w.bedNumber || w.nationalId) && (
                                      <p className="text-[11px] font-mono tabular-nums text-[#6E818C] mt-0.5 break-all">
                                        {[
                                          w.hn,
                                          w.bedNumber ? `เตียง ${w.bedNumber}` : '',
                                          w.nationalId ? formatThaiId(w.nationalId) : '',
                                        ]
                                          .filter(Boolean)
                                          .join(' · ')}
                                      </p>
                                    )}
                                  </div>
                                  <span className={`text-xs font-semibold shrink-0 whitespace-nowrap ${rMeta.textClass}`}>
                                    {rMeta.shortLabel}
                                  </span>
                                </div>

                                <div className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs pt-1">
                                  <div>
                                    <span className="text-[#6E818C] block">ระดับความเจ็บ</span>
                                    <span className="font-mono font-semibold tabular-nums text-[#0F212B]">
                                      {w.painLevel} / 10
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-[#6E818C] block">ความพึงพอใจ</span>
                                    <span className="inline-flex items-center gap-1 font-mono font-semibold tabular-nums text-[#BE185D]">
                                      <Star className="w-3.5 h-3.5 fill-[#F9A8D4] text-[#EC4899] shrink-0" />
                                      <span>{w.satisfaction} / 5</span>
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-[#6E818C] block">สีแผล</span>
                                    <span className={`inline-flex items-center gap-1.5 font-medium leading-snug ${wMeta.textClass}`}>
                                      <span
                                        className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                                        style={{ backgroundColor: wMeta.swatch }}
                                        aria-hidden="true"
                                      />
                                      <span>{wMeta.label} ({wMeta.severityLabel})</span>
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-[#6E818C] block">การบวม</span>
                                    <span className={`inline-flex items-center gap-1.5 font-medium leading-snug ${sMeta.textClass}`}>
                                      <span
                                        className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                                        style={{ backgroundColor: sMeta.swatch }}
                                        aria-hidden="true"
                                      />
                                      <span>{sMeta.label} ({sMeta.severityLabel})</span>
                                    </span>
                                  </div>
                                  <div>
                                    <span className="text-[#6E818C] block">น้ำเหลือง / หนอง</span>
                                    <span className={`leading-snug ${dMeta.textClass}`}>{dMeta.label}</span>
                                  </div>
                                  <div>
                                    <span className="text-[#6E818C] block">กลิ่น</span>
                                    <span className={w.hasOdor ? 'text-[#B91C1C] font-semibold' : 'text-[#4E616D]'}>
                                      {w.hasOdor ? 'มีกลิ่น' : 'ไม่มี'}
                                    </span>
                                  </div>
                                </div>

                                {w.notes && (
                                  <p className="text-xs text-[#526470] bg-[#FAFBFB] border border-[#EBF0F2] rounded px-2.5 py-2 leading-relaxed break-words">
                                    {w.notes}
                                  </p>
                                )}

                                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 pt-1 text-[11px] text-[#6E818C] border-t border-[#F1F5F7]">
                                  <span className="break-words">ผู้บันทึก: {w.recordedBy}</span>
                                  <span className="tabular-nums whitespace-nowrap">{formatThaiDateTime(w.createdAt)}</span>
                                </div>
                              </div>
                            );
                          })}
                        </div>

                        {/* Desktop table */}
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
                                <th className="py-3 px-4 whitespace-nowrap">ความเสี่ยง</th>
                                <th className="py-3 px-4 min-w-[180px]">หมายเหตุ</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#E0E7EB] text-xs">
                              {woundChecks.map((w) => {
                                const rMeta = RISK_META[w.riskLevel];
                                const dMeta = DISCHARGE_TYPE_META[resolveDischargeType(w)];
                                return (
                                  <tr key={w.id} className="hover:bg-[#FAFBFB]">
                                    <td className="py-3 px-4 whitespace-nowrap tabular-nums text-[#526470]">
                                      {formatThaiDateTime(w.createdAt)}
                                    </td>
                                    <td className="py-3 px-4 whitespace-nowrap">
                                      <div className="flex items-center gap-2">
                                        <span className="font-medium text-[#0F212B]">{w.patientName}</span>
                                        <BabyBadge type={w.babyType} />
                                      </div>
                                      {(w.hn || w.bedNumber || w.nationalId) && (
                                        <div className="text-[11px] font-mono tabular-nums text-[#6E818C]">
                                          {[
                                            w.hn,
                                            w.bedNumber ? `เตียง ${w.bedNumber}` : '',
                                            w.nationalId ? formatThaiId(w.nationalId) : '',
                                          ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                        </div>
                                      )}
                                    </td>
                                    <td className="py-3 px-4 whitespace-nowrap text-right font-mono font-semibold tabular-nums text-[#0F212B]">
                                      {w.painLevel}/10
                                    </td>
                                    <td className={`py-3 px-4 whitespace-nowrap font-medium ${WOUND_COLOR_META[w.woundColor].textClass}`}>
                                      <span className="inline-flex items-center gap-1.5">
                                        <span
                                          className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                                          style={{ backgroundColor: WOUND_COLOR_META[w.woundColor].swatch }}
                                          aria-hidden="true"
                                        />
                                        <span>
                                          {WOUND_COLOR_META[w.woundColor].label} ({WOUND_COLOR_META[w.woundColor].severityLabel})
                                        </span>
                                      </span>
                                    </td>
                                    <td className={`py-3 px-4 whitespace-nowrap font-medium ${SWELLING_COLOR_META[w.swellingColor].textClass}`}>
                                      <span className="inline-flex items-center gap-1.5">
                                        <span
                                          className="w-2.5 h-2.5 rounded-full border border-black/15 shrink-0"
                                          style={{ backgroundColor: SWELLING_COLOR_META[w.swellingColor].swatch }}
                                          aria-hidden="true"
                                        />
                                        <span>
                                          {SWELLING_COLOR_META[w.swellingColor].label} ({SWELLING_COLOR_META[w.swellingColor].severityLabel})
                                        </span>
                                      </span>
                                    </td>
                                    <td className={`py-3 px-4 whitespace-nowrap ${dMeta.textClass}`}>
                                      {dMeta.label}
                                    </td>
                                    <td className={`py-3 px-4 whitespace-nowrap ${w.hasOdor ? 'text-[#B91C1C] font-medium' : 'text-[#4E616D]'}`}>
                                      {w.hasOdor ? 'มี' : 'ไม่มี'}
                                    </td>
                                    <td className="py-3 px-4 whitespace-nowrap text-right font-mono font-semibold tabular-nums text-[#BE185D]">
                                      <span className="inline-flex items-center gap-1">
                                        <Star className="w-3.5 h-3.5 fill-[#F9A8D4] text-[#EC4899]" />
                                        <span>{w.satisfaction}/5</span>
                                      </span>
                                    </td>
                                    <td className="py-3 px-4 whitespace-nowrap text-[#4E616D]">
                                      {w.recordedBy}
                                    </td>
                                    <td className={`py-3 px-4 whitespace-nowrap font-medium ${rMeta.textClass}`}>
                                      {rMeta.shortLabel}
                                    </td>
                                    <td className="py-3 px-4 text-[#526470]">{w.notes || '—'}</td>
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
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <PortalWorkspace />
      </AuthProvider>
    </ErrorBoundary>
  );
}
