import { ClipboardEvent, KeyboardEvent, useRef } from 'react';

interface ThaiIdInputProps {
  value: string;
  onChange: (digits: string) => void;
}

const TOTAL_DIGITS = 13;
const DASH_AFTER = new Set([0, 4, 9, 11]); // 1-4-5-2-1 Thai National ID grouping

export function ThaiIdInput({ value, onChange }: ThaiIdInputProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const cleanDigits = value.replace(/\D/g, '').slice(0, TOTAL_DIGITS);
  const digits = Array.from({ length: TOTAL_DIGITS }, (_, i) => cleanDigits[i] ?? '');

  const focusBox = (index: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_DIGITS - 1, index));
    refs.current[clamped]?.focus();
    refs.current[clamped]?.select();
  };

  const updateDigitAt = (index: number, nextChar: string) => {
    const arr = [...digits];
    arr[index] = nextChar;
    onChange(arr.join('').replace(/\D/g, '').slice(0, TOTAL_DIGITS));
  };

  const handleChange = (index: number, raw: string) => {
    const onlyNums = raw.replace(/\D/g, '');
    if (!onlyNums) {
      updateDigitAt(index, '');
      return;
    }

    if (onlyNums.length === 1) {
      updateDigitAt(index, onlyNums);
      if (index < TOTAL_DIGITS - 1) {
        focusBox(index + 1);
      }
      return;
    }

    // Handles mobile autofill or multi-character input
    const arr = [...digits];
    let writeIdx = onlyNums.length >= TOTAL_DIGITS ? 0 : index;
    for (const ch of onlyNums) {
      if (writeIdx >= TOTAL_DIGITS) break;
      arr[writeIdx] = ch;
      writeIdx += 1;
    }
    onChange(arr.join('').slice(0, TOTAL_DIGITS));
    focusBox(Math.min(writeIdx, TOTAL_DIGITS - 1));
  };

  const handleKeyDown = (index: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        e.preventDefault();
        updateDigitAt(index, '');
      } else if (index > 0) {
        e.preventDefault();
        updateDigitAt(index - 1, '');
        focusBox(index - 1);
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      e.preventDefault();
      focusBox(index - 1);
    } else if (e.key === 'ArrowRight' && index < TOTAL_DIGITS - 1) {
      e.preventDefault();
      focusBox(index + 1);
    }
  };

  const handlePaste = (index: number, e: ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '');
    if (!pasted) return;
    handleChange(index, pasted);
  };

  const isComplete = cleanDigits.length === TOTAL_DIGITS;

  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2.5">
        <label className="block text-xs font-medium text-[#4E616D]">
          เลขบัตรประชาชน (13 หลัก)
        </label>
        <div className="flex items-center gap-2 text-[11px] tabular-nums">
          <span className={isComplete ? 'text-[#15803D] font-semibold' : 'text-[#6E818C]'}>
            {cleanDigits.length}/13
          </span>
          {cleanDigits.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onChange('');
                focusBox(0);
              }}
              className="text-[#0F6A6E] hover:underline cursor-pointer"
            >
              ล้าง
            </button>
          )}
        </div>
      </div>

      <div
        className="flex items-center gap-[2px] w-full sm:w-fit max-w-full"
        role="group"
        aria-label="กรอกเลขบัตรประชาชน 13 หลัก"
      >
        {digits.map((digit, index) => (
          <div key={index} className="contents">
            <input
              ref={(el) => {
                refs.current[index] = el;
              }}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              maxLength={TOTAL_DIGITS}
              value={digit}
              onChange={(e) => handleChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={(e) => handlePaste(index, e)}
              onFocus={(e) => e.target.select()}
              aria-label={`หลักที่ ${index + 1}`}
              className={`flex-1 min-w-0 max-w-[24px] sm:flex-none sm:w-[22px] h-7 sm:h-8 p-0 text-center text-xs font-mono font-semibold tabular-nums rounded border transition-colors focus:outline-none focus:ring-1 ${
                digit
                  ? isComplete
                    ? 'bg-[#F0FDF4] border-[#15803D] text-[#15803D] focus:ring-[#15803D]'
                    : 'bg-white border-[#0F6A6E] text-[#0F212B] focus:ring-[#0F6A6E]'
                  : 'bg-white border-[#CBD5DC] text-[#0F212B] focus:border-[#0F6A6E] focus:ring-[#0F6A6E]'
              }`}
            />
            {DASH_AFTER.has(index) && (
              <span
                className="text-[#94A3B8] font-mono text-[10px] select-none shrink-0 leading-none"
                aria-hidden="true"
              >
                -
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
