import { useMemo, useState } from 'react';
import {
  ALERT_STATUS_LABELS,
  AlertStatus,
  RISK_META,
  SurveillanceAlert,
  formatThaiDateTime,
} from '../types/clinical';

interface AlertsViewProps {
  alerts: SurveillanceAlert[];
  loading: boolean;
  onUpdateAlert: (alertId: string, status: 'acknowledged' | 'resolved', note: string) => Promise<void>;
  onOpenPatientById: (patientId: string) => void;
}

export function AlertsView({
  alerts,
  loading,
  onUpdateAlert,
  onOpenPatientById,
}: AlertsViewProps) {
  const [filter, setFilter] = useState<AlertStatus | 'all'>('open');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    if (filter === 'all') return alerts;
    return alerts.filter((a) => a.status === filter);
  }, [alerts, filter]);

  const handleAction = async (alertId: string, status: 'acknowledged' | 'resolved') => {
    setBusyId(alertId);
    try {
      await onUpdateAlert(
        alertId,
        status,
        noteDrafts[alertId] ??
          (status === 'acknowledged' ? 'พยาบาลรับทราบและกำลังประเมินอาการข้างเตียง' : 'ดำเนินการดูแลและติดตามอาการเรียบร้อยแล้ว')
      );
      setNoteDrafts((prev) => {
        const next = { ...prev };
        delete next[alertId];
        return next;
      });
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-1 p-1 bg-[#EBF0F2] rounded-lg w-full sm:w-fit overflow-x-auto max-w-full">
        {(
          [
            { key: 'open', label: `รอดำเนินการ (${alerts.filter((a) => a.status === 'open').length})` },
            { key: 'acknowledged', label: `รับทราบแล้ว (${alerts.filter((a) => a.status === 'acknowledged').length})` },
            { key: 'resolved', label: `จัดการแล้ว (${alerts.filter((a) => a.status === 'resolved').length})` },
            { key: 'all', label: 'ทั้งหมด' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`px-2.5 sm:px-3 py-2 sm:py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              filter === tab.key
                ? 'bg-white text-[#0F212B] shadow-xs'
                : 'text-[#526470] hover:text-[#0F212B]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-[#E0E7EB] rounded-lg divide-y divide-[#E0E7EB]">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 bg-[#F1F5F7] rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-sm text-[#4E616D]">
            ไม่มีรายการแจ้งเตือนในสถานะนี้
          </div>
        ) : (
          filtered.map((alert) => {
            const sevMeta = RISK_META[alert.severity];
            const isResolved = alert.status === 'resolved';
            return (
              <div key={alert.id} className="p-4 sm:p-6 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-1.5 sm:gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className={`text-sm font-semibold leading-snug break-words ${sevMeta.textClass}`}>
                        {alert.title}
                      </span>
                      <span className="text-xs text-[#6E818C]">·</span>
                      <span className="text-xs text-[#526470] whitespace-nowrap">
                        {ALERT_STATUS_LABELS[alert.status]}
                      </span>
                    </div>
                    <p className="text-xs text-[#0F212B] leading-snug break-words">
                      <button
                        type="button"
                        onClick={() => onOpenPatientById(alert.patientId)}
                        className="font-medium hover:text-[#0F6A6E] hover:underline cursor-pointer text-left"
                      >
                        {alert.patientName}
                      </button>
                      <span className="text-[#6E818C] font-mono tabular-nums">
                        {' '}· {alert.hn} · เตียง {alert.bedNumber}
                      </span>
                    </p>
                    <p className="text-xs text-[#4E616D] leading-relaxed break-words">{alert.detail}</p>
                  </div>

                  <span className="text-xs tabular-nums text-[#6E818C] whitespace-nowrap shrink-0">
                    {formatThaiDateTime(alert.createdAt)}
                  </span>
                </div>

                {alert.resolutionNote && isResolved && (
                  <p className="text-xs text-[#15803D] pt-1 leading-relaxed break-words">
                    บันทึกการจัดการ: {alert.resolutionNote}
                  </p>
                )}

                {!isResolved && (
                  <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <input
                      type="text"
                      value={noteDrafts[alert.id] ?? alert.resolutionNote ?? ''}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({ ...prev, [alert.id]: e.target.value }))
                      }
                      maxLength={500}
                      placeholder="บันทึกการพยาบาลหรือผลการติดตาม..."
                      className="flex-1 min-h-[44px] sm:min-h-0 px-3 py-2.5 sm:py-2 text-xs bg-white border border-[#CBD5DC] rounded-md"
                    />
                    <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                      {alert.status === 'open' && (
                        <button
                          type="button"
                          disabled={busyId === alert.id}
                          onClick={() => void handleAction(alert.id, 'acknowledged')}
                          className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-3.5 py-2.5 sm:py-2 text-xs font-medium text-[#4E616D] hover:text-[#0F212B] border border-[#CBD5DC] rounded-md transition-colors cursor-pointer whitespace-nowrap"
                        >
                          รับทราบ
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={busyId === alert.id}
                        onClick={() => void handleAction(alert.id, 'resolved')}
                        className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-4 py-2.5 sm:py-2 text-xs font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] rounded-md transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
                      >
                        {busyId === alert.id ? 'กำลังบันทึก...' : 'ปิดแจ้งเตือน'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
