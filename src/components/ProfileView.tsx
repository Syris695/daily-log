import React, { useEffect, useRef, useState } from 'react';
import { Camera, ChevronLeft, Pencil, X } from 'lucide-react';
import { MAX_PROFILE_NAME_LENGTH, type LocalProfile } from '../services/profileStorage';
import { ImageCropperModal, type CropMode } from './ImageCropperModal';
import { ProfileAvatar } from './ProfileAvatar';

interface ProfileViewProps {
  profile: LocalProfile;
  onUpdateProfile: (next: LocalProfile) => boolean;
  onShowToast: (message: string) => void;
  onBack: () => void;
}

interface PreviewTarget {
  src: string;
  alt: string;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  onUpdateProfile,
  onShowToast,
  onBack,
}) => {
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const backgroundInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const previewTouchStartYRef = useRef<number | null>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [isEditingName, setIsEditingName] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);

  const [draftName, setDraftName] = useState(profile.name);
  const [draftPhoto, setDraftPhoto] = useState<string | null>(profile.photoDataUrl);
  const [draftBackground, setDraftBackground] = useState<string | null>(profile.backgroundDataUrl);

  const [cropFile, setCropFile] = useState<File | null>(null);
  const [cropMode, setCropMode] = useState<CropMode>('avatar');

  const [preview, setPreview] = useState<PreviewTarget | null>(null);

  // Sync drafts when exiting edit mode or when profile prop changes externally while viewing
  useEffect(() => {
    if (!isEditing) {
      setDraftName(profile.name);
      setDraftPhoto(profile.photoDataUrl);
      setDraftBackground(profile.backgroundDataUrl);
    }
  }, [profile, isEditing]);

  useEffect(() => {
    if (isEditing && isEditingName) {
      const timer = window.setTimeout(() => nameInputRef.current?.focus(), 20);
      return () => window.clearTimeout(timer);
    }
  }, [isEditing, isEditingName]);

  const hasUnsavedChanges =
    isEditing &&
    (draftName !== profile.name ||
      draftPhoto !== profile.photoDataUrl ||
      draftBackground !== profile.backgroundDataUrl);

  const handleRequestBack = () => {
    if (preview) {
      setPreview(null);
      return;
    }
    if (cropFile) {
      setCropFile(null);
      return;
    }
    if (isEditing && hasUnsavedChanges) {
      setShowDiscardConfirm(true);
      return;
    }
    if (isEditing) {
      setIsEditing(false);
      setIsEditingName(false);
      return;
    }
    onBack();
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (preview) {
          setPreview(null);
        } else if (showDiscardConfirm) {
          setShowDiscardConfirm(false);
        } else if (!cropFile) {
          if (isEditing && hasUnsavedChanges) {
            setShowDiscardConfirm(true);
          } else if (isEditing) {
            setIsEditing(false);
            setIsEditingName(false);
          } else {
            onBack();
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [preview, showDiscardConfirm, cropFile, isEditing, hasUnsavedChanges, onBack]);

  const enterEditMode = () => {
    setDraftName(profile.name);
    setDraftPhoto(profile.photoDataUrl);
    setDraftBackground(profile.backgroundDataUrl);
    setIsEditingName(false);
    setShowDiscardConfirm(false);
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    setDraftName(profile.name);
    setDraftPhoto(profile.photoDataUrl);
    setDraftBackground(profile.backgroundDataUrl);
    setIsEditingName(false);
    setShowDiscardConfirm(false);
    setIsEditing(false);
  };

  const handleSave = () => {
    const trimmed = draftName.trim().slice(0, MAX_PROFILE_NAME_LENGTH);
    // Do not allow an empty name; if empty, keep the old name
    const nextName = trimmed.length > 0 ? trimmed : profile.name;

    const nextProfile: LocalProfile = {
      name: nextName,
      photoDataUrl: draftPhoto,
      backgroundDataUrl: draftBackground,
    };

    const saved = onUpdateProfile(nextProfile);
    if (!saved) {
      onShowToast('Image too large, try a smaller one');
      return;
    }

    setDraftName(nextName);
    setIsEditingName(false);
    setShowDiscardConfirm(false);
    setIsEditing(false);
    onShowToast('Saved');
  };

  const handleFileSelected = (
    e: React.ChangeEvent<HTMLInputElement>,
    mode: CropMode
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setCropMode(mode);
    setCropFile(file);
  };

  const displayName = isEditing ? draftName : profile.name;
  const displayPhoto = isEditing ? draftPhoto : profile.photoDataUrl;
  const displayBackground = isEditing ? draftBackground : profile.backgroundDataUrl;

  return (
    <section aria-label="Profile" className="space-y-5">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleRequestBack}
          aria-label="Back"
          className="min-h-[44px] min-w-[44px] -ml-1.5 rounded-xl flex items-center justify-center text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.98] transition-all duration-100 cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" aria-hidden="true" />
        </button>
        <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#000000] dark:text-[#F5F5F5]">
          Profile
        </h1>
      </div>

      {/* Discard changes confirmation (when tapping Back with unsaved edits) */}
      {showDiscardConfirm && (
        <div
          role="alertdialog"
          aria-label="Discard changes"
          className="rounded-2xl border border-[#000000] dark:border-[#FFFFFF] bg-[#F4F4F4] dark:bg-[#161616] p-4 space-y-3"
        >
          <p className="text-sm font-medium text-[#000000] dark:text-[#F5F5F5]">
            Discard changes?
          </p>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowDiscardConfirm(false)}
              className="min-h-[44px] px-4 rounded-xl border border-[#000000]/25 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-xs font-medium text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all cursor-pointer"
            >
              Keep editing
            </button>
            <button
              type="button"
              onClick={() => {
                handleCancelEdit();
                onBack();
              }}
              className="min-h-[44px] px-4 rounded-xl border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-xs font-medium hover:opacity-85 active:scale-[0.99] transition-all cursor-pointer"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      {/* Main Profile Card */}
      <div className="relative rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] overflow-hidden">
        {/* Cover / background image */}
        <div className="relative w-full aspect-[3/1] bg-[#E5E5E5] dark:bg-[#242424] overflow-hidden">
          {displayBackground ? (
            !isEditing ? (
              <button
                type="button"
                onClick={() =>
                  setPreview({
                    src: displayBackground,
                    alt: 'Background image preview',
                  })
                }
                aria-label="Preview background image"
                className="block w-full h-full cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF]"
              >
                <img
                  src={displayBackground}
                  alt="Profile background"
                  className="w-full h-full object-cover"
                />
              </button>
            ) : (
              <img
                src={displayBackground}
                alt="Profile background"
                className="w-full h-full object-cover"
              />
            )
          ) : null}

          {/* View mode: single small pen icon top-right */}
          {!isEditing && (
            <button
              type="button"
              onClick={enterEditMode}
              aria-label="Edit profile"
              className="absolute top-2 right-2 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF]"
            >
              <span className="w-8 h-8 rounded-full border border-[#000000]/15 dark:border-white/20 bg-[#FFFFFF]/90 dark:bg-[#0A0A0A]/85 text-[#000000] dark:text-[#F5F5F5] flex items-center justify-center shadow-sm">
                <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </button>
          )}

          {/* Edit mode: camera/image button on background */}
          {isEditing && (
            <button
              type="button"
              onClick={() => backgroundInputRef.current?.click()}
              aria-label="Change background image"
              className="absolute top-2 right-2 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF]"
            >
              <span className="w-9 h-9 rounded-full border border-white/25 bg-[#000000]/70 text-[#FFFFFF] flex items-center justify-center">
                <Camera className="w-4 h-4" aria-hidden="true" />
              </span>
            </button>
          )}
        </div>

        {/* Hidden file inputs (only triggered from edit mode camera buttons) */}
        <input
          ref={avatarInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => handleFileSelected(e, 'avatar')}
          className="sr-only"
          aria-label="Upload profile photo"
        />
        <input
          ref={backgroundInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => handleFileSelected(e, 'background')}
          className="sr-only"
          aria-label="Upload background image"
        />

        {/* Avatar overlapping bottom edge of background + Name below */}
        <div className="px-5 pb-6 flex flex-col items-center">
          <div className="relative -mt-12">
            {!isEditing ? (
              displayPhoto ? (
                <button
                  type="button"
                  onClick={() =>
                    setPreview({
                      src: displayPhoto,
                      alt: profile.name.trim()
                        ? `${profile.name.trim()}'s profile photo`
                        : 'Profile photo',
                    })
                  }
                  aria-label="Preview profile photo"
                  className="block rounded-full ring-4 ring-[#F4F4F4] dark:ring-[#161616] cursor-pointer active:scale-[0.98] transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF]"
                >
                  <ProfileAvatar
                    name={displayName}
                    photoDataUrl={displayPhoto}
                    size="lg"
                  />
                </button>
              ) : (
                <div className="rounded-full ring-4 ring-[#F4F4F4] dark:ring-[#161616]">
                  <ProfileAvatar
                    name={displayName}
                    photoDataUrl={null}
                    size="lg"
                  />
                </div>
              )
            ) : (
              <div className="relative">
                <div className="rounded-full ring-4 ring-[#F4F4F4] dark:ring-[#161616]">
                  <ProfileAvatar
                    name={displayName}
                    photoDataUrl={displayPhoto}
                    size="lg"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => avatarInputRef.current?.click()}
                  aria-label="Change profile photo"
                  className="absolute -bottom-1 -right-1 min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF]"
                >
                  <span className="w-8 h-8 rounded-full border-2 border-[#F4F4F4] dark:border-[#161616] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] flex items-center justify-center">
                    <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Name display / edit */}
          <div className="mt-4 w-full flex flex-col items-center">
            {!isEditing ? (
              <p
                className={`text-lg font-semibold text-center break-words ${
                  displayName.trim()
                    ? 'text-[#000000] dark:text-[#F5F5F5]'
                    : 'text-[#666666] dark:text-[#999999]'
                }`}
              >
                {displayName.trim() || 'No name set'}
              </p>
            ) : isEditingName ? (
              <div className="w-full max-w-xs space-y-1.5">
                <input
                  ref={nameInputRef}
                  id="offline-profile-name"
                  type="text"
                  value={draftName}
                  maxLength={MAX_PROFILE_NAME_LENGTH}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      setIsEditingName(false);
                    }
                  }}
                  onBlur={() => setIsEditingName(false)}
                  placeholder="Your name"
                  aria-label="Profile name"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#000000] dark:border-[#FFFFFF] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-sm font-medium text-center text-[#000000] dark:text-[#F5F5F5] placeholder:text-[#666666] dark:placeholder:text-[#999999] focus:outline-none"
                />
                <p className="text-[11px] text-center text-[#666666] dark:text-[#999999] tabular-nums">
                  {draftName.length}/{MAX_PROFILE_NAME_LENGTH}
                </p>
              </div>
            ) : (
              <div className="flex items-center justify-center gap-1 max-w-full">
                <span
                  className={`text-lg font-semibold break-words ${
                    draftName.trim()
                      ? 'text-[#000000] dark:text-[#F5F5F5]'
                      : 'text-[#666666] dark:text-[#999999]'
                  }`}
                >
                  {draftName.trim() || 'No name set'}
                </span>
                <button
                  type="button"
                  onClick={() => setIsEditingName(true)}
                  aria-label="Edit name"
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] hover:bg-[#EAEAEA] dark:hover:bg-[#222222] active:scale-[0.98] transition-all cursor-pointer"
                >
                  <Pencil className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>

          {/* Remove photo / background options in edit mode */}
          {isEditing && (draftPhoto || draftBackground) && (
            <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
              {draftPhoto && (
                <button
                  type="button"
                  onClick={() => setDraftPhoto(null)}
                  className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] hover:bg-[#EAEAEA] dark:hover:bg-[#222222] transition-colors cursor-pointer"
                >
                  Remove photo
                </button>
              )}
              {draftBackground && (
                <button
                  type="button"
                  onClick={() => setDraftBackground(null)}
                  className="min-h-[44px] px-3 rounded-xl text-xs font-medium text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] hover:bg-[#EAEAEA] dark:hover:bg-[#222222] transition-colors cursor-pointer"
                >
                  Remove background
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Edit mode Save / Cancel actions */}
      {isEditing && (
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCancelEdit}
            className="min-h-[48px] px-4 rounded-2xl border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-sm font-medium text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="min-h-[48px] px-4 rounded-2xl border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] text-sm font-semibold hover:opacity-90 active:scale-[0.99] transition-all cursor-pointer"
          >
            Save
          </button>
        </div>
      )}

      <p className="text-xs text-[#666666] dark:text-[#999999] px-1">
        Saved locally on this device only.
      </p>

      {/* Full-screen read-only image preview */}
      {preview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={preview.alt}
          className="fixed inset-0 z-50 bg-black/95 flex items-center justify-center p-4"
          onClick={() => setPreview(null)}
          onTouchStart={(e) => {
            previewTouchStartYRef.current = e.touches[0]?.clientY ?? null;
          }}
          onTouchEnd={(e) => {
            const startY = previewTouchStartYRef.current;
            const endY = e.changedTouches[0]?.clientY ?? null;
            previewTouchStartYRef.current = null;
            if (startY !== null && endY !== null && Math.abs(endY - startY) > 70) {
              setPreview(null);
            }
          }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setPreview(null);
            }}
            aria-label="Close preview"
            className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-full bg-white/15 text-[#FFFFFF] flex items-center justify-center hover:bg-white/25 active:scale-[0.96] transition-all cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
          <img
            src={preview.src}
            alt={preview.alt}
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[85vh] object-contain rounded-lg select-none"
          />
        </div>
      )}

      {/* Plain-canvas cropper modal */}
      <ImageCropperModal
        file={cropFile}
        mode={cropMode}
        onCancel={() => setCropFile(null)}
        onError={(msg) => onShowToast(msg)}
        onApply={(dataUrl) => {
          if (cropMode === 'avatar') {
            setDraftPhoto(dataUrl);
          } else {
            setDraftBackground(dataUrl);
          }
          setCropFile(null);
        }}
      />
    </section>
  );
};
