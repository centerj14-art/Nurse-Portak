import { BABY_TYPE_META, BabyType } from '../types/clinical';

interface BabyIconProps {
  type: BabyType;
  className?: string;
}

/** Cute maternity-ward SVG icons for baby boy, baby girl, and twins */
export function BabyIcon({ type, className = 'w-6 h-6' }: BabyIconProps) {
  if (type === 'boy') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <circle cx="18" cy="18" r="17" fill="#E0F2FE" stroke="#38BDF8" strokeWidth="1.5" />
        {/* Cute little hair tuft */}
        <path
          d="M15.5 9.5C16.2 7.2 19.6 6.8 20.5 9.2"
          stroke="#0284C7"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {/* Face */}
        <circle cx="18" cy="19" r="9.5" fill="#FFF7ED" stroke="#0284C7" strokeWidth="1.4" />
        {/* Ears */}
        <circle cx="8.2" cy="19" r="1.8" fill="#FFF7ED" stroke="#0284C7" strokeWidth="1.3" />
        <circle cx="27.8" cy="19" r="1.8" fill="#FFF7ED" stroke="#0284C7" strokeWidth="1.3" />
        {/* Eyes */}
        <circle cx="14.5" cy="18.2" r="1.2" fill="#0F212B" />
        <circle cx="21.5" cy="18.2" r="1.2" fill="#0F212B" />
        {/* Rosy cheeks */}
        <circle cx="12.5" cy="21" r="1.5" fill="#BAE6FD" />
        <circle cx="23.5" cy="21" r="1.5" fill="#BAE6FD" />
        {/* Smile */}
        <path d="M15.3 22C16.2 23.2 19.8 23.2 20.7 22" stroke="#0284C7" strokeWidth="1.4" strokeLinecap="round" />
        {/* Tiny blue collar */}
        <path d="M13 28.5C14.8 30.2 21.2 30.2 23 28.5" stroke="#0284C7" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (type === 'girl') {
    return (
      <svg viewBox="0 0 36 36" fill="none" className={className} aria-hidden="true">
        <circle cx="18" cy="18" r="17" fill="#FDF2F8" stroke="#F472B6" strokeWidth="1.5" />
        {/* Cute hair bow */}
        <path d="M18 10L13.5 7.4C12.7 7 12 7.8 12.6 8.8L13.5 10.6C13.9 11.4 14.9 11.6 15.6 11.1L18 10Z" fill="#EC4899" />
        <path d="M18 10L22.5 7.4C23.3 7 24 7.8 23.4 8.8L22.5 10.6C22.1 11.4 21.1 11.6 20.4 11.1L18 10Z" fill="#EC4899" />
        <circle cx="18" cy="10" r="1.4" fill="#BE185D" />
        {/* Face */}
        <circle cx="18" cy="19.5" r="9.3" fill="#FFF7ED" stroke="#DB2777" strokeWidth="1.4" />
        {/* Ears */}
        <circle cx="8.4" cy="19.5" r="1.8" fill="#FFF7ED" stroke="#DB2777" strokeWidth="1.3" />
        <circle cx="27.6" cy="19.5" r="1.8" fill="#FFF7ED" stroke="#DB2777" strokeWidth="1.3" />
        {/* Eyes */}
        <circle cx="14.5" cy="18.7" r="1.2" fill="#0F212B" />
        <circle cx="21.5" cy="18.7" r="1.2" fill="#0F212B" />
        {/* Rosy cheeks */}
        <circle cx="12.5" cy="21.5" r="1.6" fill="#FBCFE8" />
        <circle cx="23.5" cy="21.5" r="1.6" fill="#FBCFE8" />
        {/* Smile */}
        <path d="M15.3 22.4C16.2 23.6 19.8 23.6 20.7 22.4" stroke="#DB2777" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }

  // twins
  return (
    <svg viewBox="0 0 44 36" fill="none" className={className} aria-hidden="true">
      <rect x="1" y="1" width="42" height="34" rx="17" fill="#F5F3FF" stroke="#A78BFA" strokeWidth="1.5" />
      {/* Left baby (boyish sky accent) */}
      <path d="M12.5 11.2C13 9.5 15.2 9.4 15.8 11" stroke="#0284C7" strokeWidth="1.3" strokeLinecap="round" />
      <circle cx="14.2" cy="19" r="7" fill="#FFF7ED" stroke="#0284C7" strokeWidth="1.3" />
      <circle cx="11.8" cy="18.4" r="1" fill="#0F212B" />
      <circle cx="16.6" cy="18.4" r="1" fill="#0F212B" />
      <circle cx="10.4" cy="20.6" r="1.2" fill="#BAE6FD" />
      <circle cx="18" cy="20.6" r="1.2" fill="#BAE6FD" />
      <path d="M12.4 21.4C13.2 22.3 15.2 22.3 16 21.4" stroke="#0284C7" strokeWidth="1.2" strokeLinecap="round" />
      {/* Right baby (girlish pink bow) */}
      <path d="M29.8 12L26.7 10.2C26.2 9.9 25.8 10.5 26.2 11.2L26.8 12.2L29.8 12Z" fill="#EC4899" />
      <path d="M29.8 12L32.9 10.2C33.4 9.9 33.8 10.5 33.4 11.2L32.8 12.2L29.8 12Z" fill="#EC4899" />
      <circle cx="29.8" cy="12" r="1" fill="#BE185D" />
      <circle cx="29.8" cy="19.3" r="7" fill="#FFF7ED" stroke="#DB2777" strokeWidth="1.3" />
      <circle cx="27.4" cy="18.7" r="1" fill="#0F212B" />
      <circle cx="32.2" cy="18.7" r="1" fill="#0F212B" />
      <circle cx="26" cy="20.9" r="1.2" fill="#FBCFE8" />
      <circle cx="33.6" cy="20.9" r="1.2" fill="#FBCFE8" />
      <path d="M28 21.7C28.8 22.6 30.8 22.6 31.6 21.7" stroke="#DB2777" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  );
}

interface BabyBadgeProps {
  type?: BabyType;
  showLabel?: boolean;
  size?: 'sm' | 'md';
}

export function BabyBadge({ type, showLabel = true, size = 'sm' }: BabyBadgeProps) {
  if (!type) return null;
  const meta = BABY_TYPE_META[type];
  const iconClass =
    type === 'twins'
      ? size === 'sm'
        ? 'w-7 h-5 shrink-0'
        : 'w-9 h-7 shrink-0'
      : size === 'sm'
        ? 'w-5 h-5 shrink-0'
        : 'w-7 h-7 shrink-0';

  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${meta.textClass}`}>
      <BabyIcon type={type} className={iconClass} />
      {showLabel && (
        <span className={size === 'sm' ? 'text-xs font-medium' : 'text-sm font-semibold'}>
          {meta.label}
        </span>
      )}
    </span>
  );
}
