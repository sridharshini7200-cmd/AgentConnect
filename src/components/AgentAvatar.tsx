interface AgentAvatarProps {
  name: string;
  size?: 'sm' | 'md' | 'lg';
  ring?: boolean;
}

const BRAND_STYLES: Record<string, { bg: string; accent: string; mono: string }> = {
  Swiggy: {
    bg: 'bg-gradient-to-br from-orange-500 to-amber-600',
    accent: 'ring-orange-400/70',
    mono: 'SW',
  },
  Flipkart: {
    bg: 'bg-gradient-to-br from-blue-600 to-indigo-700',
    accent: 'ring-blue-400/70',
    mono: 'FK',
  },
  PhonePe: {
    bg: 'bg-gradient-to-br from-violet-600 to-indigo-600',
    accent: 'ring-violet-400/70',
    mono: 'PP',
  },
  'HDFC Bank': {
    bg: 'bg-gradient-to-br from-slate-700 to-blue-800',
    accent: 'ring-sky-400/70',
    mono: 'HD',
  },
  'Bajaj Auto': {
    bg: 'bg-gradient-to-br from-cyan-700 to-slate-800',
    accent: 'ring-indigo-300/70',
    mono: 'BA',
  },
};

export function AgentAvatar({ name, size = 'md', ring = false }: AgentAvatarProps) {
  const brand = BRAND_STYLES[name];
  const initials =
    brand?.mono ||
    name
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('') ||
    'AG';

  const sizeClass =
    size === 'lg'
      ? 'w-14 h-14 text-base'
      : size === 'sm'
        ? 'w-8 h-8 text-xs'
        : 'w-10 h-10 text-xs';

  const ringClass = ring
    ? `ring-2 ring-offset-2 ring-offset-white dark:ring-offset-[#191B20] ${
        brand?.accent || 'ring-indigo-400/70'
      }`
    : '';

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} ${ringClass} ${
        brand?.bg || 'bg-gradient-to-br from-indigo-500 to-slate-700'
      } rounded-full flex items-center justify-center font-display font-bold text-white tracking-tight shrink-0 select-none shadow-xs`}
    >
      {initials}
    </div>
  );
}
