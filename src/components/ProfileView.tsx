import React, { useEffect, useRef, useState } from 'react';
import { Camera, ChevronLeft } from 'lucide-react';
import {
  compressProfileImage,
  MAX_PROFILE_NAME_LENGTH,
  type LocalProfile,
} from '../services/profileStorage';
import { ProfileAvatar } from './ProfileAvatar';

interface ProfileViewProps {
  profile: LocalProfile;
  onUpdateProfile: (next: LocalProfile) => void;
  onPhotoUpdatedToast: (message: string) => void;
  onBack: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  onUpdateProfile,
  onPhotoUpdatedToast,
  onBack,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isProcessingPhoto, setIsProcessingPhoto] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBack]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsProcessingPhoto(true);
    try {
      const compressedDataUrl = await compressProfileImage(file);
      onUpdateProfile({ ...profile, photoDataUrl: compressedDataUrl });
      onPhotoUpdatedToast('Photo updated');
    } catch {
      onPhotoUpdatedToast('Invalid image');
    } finally {
      setIsProcessingPhoto(false);
    }
  };

  return (
    <section aria-label="Profile" className="space-y-6">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to Settings"
          className="min-h-[40px] min-w-[40px] -ml-1.5 rounded-xl flex items-center justify-center text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.98] transition-all duration-100 cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </button>
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#000000] dark:text-[#F5F5F5]">
          Profile
        </h1>
      </div>

      {/* Photo picker card */}
      <div className="rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] p-6 flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isProcessingPhoto}
          aria-label="Choose profile photo"
          className="relative group rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] active:scale-[0.97] transition-transform duration-100 cursor-pointer disabled:opacity-60"
        >
          <ProfileAvatar
            name={profile.name}
            photoDataUrl={profile.photoDataUrl}
            size="lg"
          />
          <span
            aria-hidden="true"
            className="absolute bottom-0 right-0 w-8 h-8 rounded-full border-2 border-[#F4F4F4] dark:border-[#161616] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] flex items-center justify-center"
          >
            <Camera className="w-3.5 h-3.5" />
          </span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => void handlePhotoChange(e)}
          className="sr-only"
          aria-label="Upload profile photo"
        />

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isProcessingPhoto}
            className="text-xs font-medium text-[#000000] dark:text-[#F5F5F5] hover:underline cursor-pointer"
          >
            {isProcessingPhoto
              ? 'Processing...'
              : profile.photoDataUrl
                ? 'Change photo'
                : 'Add photo'}
          </button>

          {profile.photoDataUrl && (
            <button
              type="button"
              onClick={() => {
                onUpdateProfile({ ...profile, photoDataUrl: null });
                onPhotoUpdatedToast('Photo removed');
              }}
              className="text-xs font-medium text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] cursor-pointer"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      {/* Name field */}
      <div className="space-y-2">
        <label
          htmlFor="offline-profile-name"
          className="block text-xs font-semibold uppercase tracking-wider text-[#666666] dark:text-[#999999] px-1"
        >
          Name
        </label>
        <input
          id="offline-profile-name"
          type="text"
          value={profile.name}
          maxLength={MAX_PROFILE_NAME_LENGTH}
          onChange={(e) =>
            onUpdateProfile({ ...profile, name: e.target.value })
          }
          placeholder="Your name"
          className="w-full min-h-[48px] px-4 py-3 rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] text-sm text-[#000000] dark:text-[#F5F5F5] placeholder:text-[#666666] dark:placeholder:text-[#999999] focus:outline-none focus:border-[#000000] dark:focus:border-[#FFFFFF]"
        />
        <p className="text-xs text-[#666666] dark:text-[#999999] px-1">
          Saved locally on this device only.
        </p>
      </div>
    </section>
  );
};
