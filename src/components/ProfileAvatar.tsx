import React, { useEffect, useState } from 'react';
import { User } from 'lucide-react';

interface ProfileAvatarProps {
  name: string;
  photoDataUrl: string | null;
  size?: 'sm' | 'md' | 'lg';
}

export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  name,
  photoDataUrl,
  size = 'sm',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoDataUrl]);

  const sizeClass =
    size === 'lg'
      ? 'w-24 h-24 text-2xl'
      : size === 'md'
        ? 'w-9 h-9 text-sm'
        : 'w-8 h-8 text-xs';

  const iconSizeClass =
    size === 'lg' ? 'w-9 h-9' : size === 'md' ? 'w-4 h-4' : 'w-4 h-4';

  const trimmed = name.trim();
  const initial = trimmed ? Array.from(trimmed)[0].toUpperCase() : '';

  return (
    <span
      className={`${sizeClass} rounded-full overflow-hidden border border-[#000000]/20 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] text-[#000000] dark:text-[#F5F5F5] flex items-center justify-center shrink-0 select-none`}
    >
      {photoDataUrl && !imgFailed ? (
        <img
          src={photoDataUrl}
          alt={trimmed ? `${trimmed}'s profile photo` : 'Profile photo'}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : initial ? (
        <span className="font-semibold leading-none">{initial}</span>
      ) : (
        <User className={`${iconSizeClass} text-[#666666] dark:text-[#999999]`} aria-hidden="true" />
      )}
    </span>
  );
};
