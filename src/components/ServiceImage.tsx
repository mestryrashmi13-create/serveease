import { useState } from 'react';
import { Wrench, Zap, Droplets, Sparkles, Refrigerator } from 'lucide-react';

interface ServiceImageProps {
  src?: string;
  alt: string;
  categorySlug?: string;
  className?: string;
}

export function ServiceImage({ src, alt, categorySlug, className = '' }: ServiceImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const Icon =
      categorySlug === 'electrical'
        ? Zap
        : categorySlug === 'plumbing'
          ? Droplets
          : categorySlug === 'cleaning'
            ? Sparkles
            : categorySlug === 'appliance'
              ? Refrigerator
              : Wrench;
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#EBF5F4] via-[#F6F9FA] to-[#E2E9ED] text-[#0B2233] ${className}`}
        role="img"
        aria-label={alt}
      >
        <Icon className="w-8 h-8 text-[#0D7E78] mb-2" strokeWidth={1.6} />
        <span className="text-xs font-medium text-[#4A6070] px-4 text-center line-clamp-1">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
