import React from 'react';
import logoSrc from '../../assets/logo.png';

interface BrandLogoProps {
  className?: string;
  compact?: boolean;
  large?: boolean;
  suffix?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  className = '',
  compact = false,
  large = false,
  suffix,
}) => (
  <div
    className={`flex min-w-0 items-center ${compact ? 'justify-center' : 'gap-2.5'} ${className}`}
    aria-label={`Reproutes${suffix ? ` ${suffix}` : ''}`}
  >
    <img
      src={logoSrc}
      alt="Reproutes"
      className={`shrink-0 object-contain ${
        large
          ? 'h-24 sm:h-28 md:h-32 lg:h-36 w-auto max-w-full drop-shadow-lg'
          : compact
          ? 'h-10 sm:h-12 w-auto'
          : 'h-12 sm:h-14 w-auto'
      }`}
    />
    {suffix && !compact && (
      <span className="text-sm font-bold text-slate-400">{suffix}</span>
    )}
  </div>
);
