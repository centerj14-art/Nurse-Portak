import { FormEvent, useState } from 'react';
import { LogOut, Printer } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { FIREBASE_PROJECT_ID } from '../lib/firebase';
import { updateNurseProfile } from '../lib/firestoreService';

export function ProfileSettingsView() {
  const { user, profile, refreshProfile, signOutUser } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.displayName ?? user?.displayName ?? '');
  const [ward, setWard] = useState(profile?.ward ?? 'หอผู้ป่วยหลังคลอด 1');
  const [licenseNo, setLicenseNo] = useState(profile?.licenseNo ?? '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setMessage(null);
    try {
      await updateNurseProfile(user.uid, { displayName, ward, licenseNo });
      refreshProfile({ displayName, ward, licenseNo });
      setMessage('บันทึกข้อมูลโปรไฟล์พยาบาลเรียบร้อยแล้ว');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div className="bg-white border border-[#E0E7EB] rounded-lg p-6">
        <div className="flex items-center gap-4 pb-5 border-b border-[#E0E7EB]">
          {user?.photoURL ? (
            <img
              src={user.photoURL}
              alt={displayName || 'Nurse profile'}
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-full object-cover border border-[#E0E7EB]"
            />
          ) : (
            <div className="w-12 h-12 rounded-full bg-[#EBF4F4] text-[#0F6A6E] flex items-center justify-center font-semibold text-base">
              {(displayName || 'N').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div>
            <h2 className="text-base font-semibold text-[#0F212B]">{profile?.displayName || user?.displayName}</h2>
            <p className="text-xs text-[#526470]">{user?.email}</p>
          </div>
        </div>

        <form onSubmit={(e) => void handleSave(e)} className="pt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-[#4E616D] mb-1.5">ชื่อ-สกุลที่แสดง</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              maxLength={120}
              required
              className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#4E616D] mb-1.5">หอผู้ป่วยประจำ</label>
              <input
                type="text"
                value={ward}
                onChange={(e) => setWard(e.target.value)}
                maxLength={80}
                className="w-full px-3 py-2 text-sm border border-[#CBD5DC] rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#4E616D] mb-1.5">เลขที่ใบประกอบวิชาชีพ</label>
              <input
                type="text"
                value={licenseNo}
                onChange={(e) => setLicenseNo(e.target.value)}
                maxLength={40}
                placeholder="เช่น พว. 00000"
                className="w-full px-3 py-2 text-sm font-mono border border-[#CBD5DC] rounded-md"
              />
            </div>
          </div>

          {message && <p className="text-xs text-[#0F6A6E]">{message}</p>}

          <div className="pt-2 flex items-center justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-[#0F6A6E] hover:bg-[#0B5255] rounded-md disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'กำลังบันทึก...' : 'บันทึกโปรไฟล์'}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white border border-[#E0E7EB] rounded-lg p-6 space-y-4">
        <h3 className="text-sm font-semibold text-[#0F212B]">ข้อมูลฐานข้อมูลและการส่งต่อเวร</h3>
        <div className="text-xs text-[#526470] space-y-1.5">
          <p>
            ระบบฐานข้อมูล: <span className="text-[#0F212B] font-medium">Nurse Portal (Firebase Firestore)</span>
          </p>
          <p>
            Project ID: <span className="font-mono text-[#0F212B]">{FIREBASE_PROJECT_ID}</span>
          </p>
          <p>สิทธิ์เข้าถึงข้อมูลถูกจำกัดเฉพาะบัญชี Gmail ที่เข้าสู่ระบบและยืนยันตัวตนแล้วเท่านั้น</p>
        </div>

        <div className="pt-3 border-t border-[#E0E7EB] flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#4E616D] hover:text-[#0F212B] border border-[#CBD5DC] rounded-md cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>พิมพ์สรุปรายงาน</span>
          </button>
          <button
            type="button"
            onClick={() => void signOutUser()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] border border-[#FECACA] rounded-md cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>ออกจากระบบ</span>
          </button>
        </div>
      </div>
    </div>
  );
}
