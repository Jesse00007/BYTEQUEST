import React from 'react';

interface PraxisLogoProps {
  variant?: 'full' | 'mark' | 'compact' | 'hero';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  showTagline?: boolean;
}

export const PraxisLogo: React.FC<PraxisLogoProps> = ({
  variant = 'full',
  size = 'md',
  className = '',
  showTagline = false,
}) => {
  const iconDimensions = {
    xs: 'w-6 h-6',
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-12 h-12',
    xl: 'w-16 h-16',
  }[size];

  const heroDimensions = {
    xs: 'w-16 h-16',
    sm: 'w-24 h-24',
    md: 'w-32 h-32',
    lg: 'w-40 h-40',
    xl: 'w-44 h-44 sm:w-52 sm:h-52',
  }[size];

  const textSizeClasses = {
    xs: 'text-sm',
    sm: 'text-base',
    md: 'text-lg sm:text-xl',
    lg: 'text-2xl',
    xl: 'text-3xl',
  }[size];

  const subtextSizeClasses = {
    xs: 'text-[7.5px] tracking-[0.25em]',
    sm: 'text-[8.5px] tracking-[0.28em]',
    md: 'text-[9.5px] tracking-[0.3em]',
    lg: 'text-[11px] tracking-[0.32em]',
    xl: 'text-[12px] tracking-[0.35em]',
  }[size];

  if (variant === 'hero') {
    return (
      <div className={`inline-flex flex-col items-center select-none ${className}`}>
        <div
          className={`relative shrink-0 overflow-hidden rounded-3xl transition-all ${heroDimensions} dark:bg-[#F7F5F0] dark:p-2 dark:ring-1 dark:ring-gold/50 dark:shadow-2xl`}
        >
          <img
            src="/assets/aistudio/Gemini_Generated_Image_82qlc782qlc782ql_02479b3a.jpg"
            alt="PRAXIS FITNESS Logo"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain mix-blend-multiply scale-110 dark:scale-100 rounded-2xl"
          />
        </div>
        {showTagline && (
          <span
            className={`font-mono uppercase text-muted font-semibold mt-1.5 ${subtextSizeClasses}`}
          >
            Theory Into Action
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* Cropped Precision Striped P Monogram */}
      <div
        className={`relative shrink-0 flex items-center justify-center rounded-xl transition-all ${iconDimensions} dark:bg-[#F7F5F0] dark:p-1 dark:ring-1 dark:ring-gold/45`}
      >
        <img
          src="/logo-mark.png"
          alt="PRAXIS"
          referrerPolicy="no-referrer"
          className="w-full h-full object-contain mix-blend-multiply drop-shadow-[0_2px_8px_rgba(35,26,22,0.08)]"
        />
      </div>

      {/* Wordmark */}
      {variant !== 'mark' && (
        <div className="flex flex-col justify-center leading-none">
          <div className="flex items-baseline gap-1.5">
            <span
              className={`font-display font-black uppercase text-ink tracking-tight ${textSizeClasses}`}
            >
              PRAXIS
            </span>
            <span
              className={`font-display font-bold uppercase text-gold-text tracking-widest ${textSizeClasses}`}
            >
              FITNESS
            </span>
          </div>
          {showTagline && (
            <span
              className={`font-mono uppercase text-muted font-semibold mt-0.5 ${subtextSizeClasses}`}
            >
              Theory Into Action
            </span>
          )}
        </div>
      )}
    </div>
  );
};
