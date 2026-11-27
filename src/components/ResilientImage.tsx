import { useState } from 'react';
import { Utensils } from 'lucide-react';

interface ResilientImageProps {
  src?: string;
  alt: string;
  className?: string;
}

export function ResilientImage({ src, alt, className = '' }: ResilientImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-emerald-50 via-white to-orange-50 text-emerald-800 border border-emerald-100 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Utensils className="w-7 h-7 text-emerald-700/70 mb-1.5" />
        <span className="text-xs font-medium text-emerald-900/70 px-3 text-center line-clamp-1">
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
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
