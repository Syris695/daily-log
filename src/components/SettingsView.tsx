import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight, Download, Palette, Trash2, Upload, Volume2, VolumeX } from 'lucide-react';
import { type Theme } from '../hooks/useTheme';
import { getAppIconOption } from '../services/appIcon';
import { type LocalProfile } from '../services/profileStorage';
import { AppearanceView } from './AppearanceView';
import { ProfileAvatar } from './ProfileAvatar';
import { ProfileView } from './ProfileView';

export type SettingsSubView = 'root' | 'profile' | 'appearance';

interface SettingsViewProps {
  theme: Theme;
  soundEnabled: boolean;
  appIconId: string;
  profile: LocalProfile;
  subView: SettingsSubView;
  onChangeSubView: (next: SettingsSubView) => void;
  onUpdateProfile: (next: LocalProfile) => void;
  onShowToast: (message: string) => void;
  onToggleTheme: () => void;
  onToggleSound: () => void;
  onSelectAppIcon: (iconId: string) => void;
  onDeleteAllData: () => void;
  onExport: () => void;
  onImportFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  theme,
  soundEnabled,
  appIconId,
  profile,
  subView,
  onChangeSubView,
  onUpdateProfile,
  onShowToast,
  onToggleTheme,
  onToggleSound,
  onSelectAppIcon,
  onDeleteAllData,
  onExport,
  onImportFile,
}) => {
  const importInputRef = useRef<HTMLInputElement>(null);
  const [isConfirmingReset, setIsConfirmingReset] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(5);

  useEffect(() => {
    if (!isConfirmingReset) return;
    setSecondsLeft(5);

    const intervalId = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsConfirmingReset(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isConfirmingReset]);

  if (subView === 'profile') {
    return (
      <ProfileView
        profile={profile}
        onUpdateProfile={onUpdateProfile}
        onPhotoUpdatedToast={onShowToast}
        onBack={() => onChangeSubView('root')}
      />
    );
  }

  if (subView === 'appearance') {
    return (
      <AppearanceView
        theme={theme}
        appIconId={appIconId}
        onToggleTheme={onToggleTheme}
        onSelectAppIcon={onSelectAppIcon}
        onBack={() => onChangeSubView('root')}
      />
    );
  }

  const currentIcon = getAppIconOption(appIconId);
  const displayName = profile.name.trim();

  return (
    <section aria-label="Settings" className="space-y-3">
      <h1 className="text-lg sm:text-xl font-semibold tracking-tight text-[#000000] dark:text-[#F5F5F5]">
        Settings
      </h1>

      <div className="space-y-2.5">
        {/* Profile entry */}
        <button
          type="button"
          onClick={() => onChangeSubView('profile')}
          className="w-full min-h-[56px] px-4 py-3 rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] flex items-center justify-between gap-4 hover:border-[#000000] dark:hover:border-[#FFFFFF] active:scale-[0.99] transition-all duration-100 cursor-pointer"
        >
          <span className="flex items-center gap-3 min-w-0">
            <ProfileAvatar
              name={profile.name}
              photoDataUrl={profile.photoDataUrl}
              size="md"
            />
            <span className="text-sm font-medium text-[#000000] dark:text-[#F5F5F5]">
              Profile
            </span>
          </span>
          <span className="flex items-center gap-2 text-xs font-medium text-[#666666] dark:text-[#999999] min-w-0">
            <span className="truncate max-w-[140px]">
              {displayName || 'Name & photo'}
            </span>
            <ChevronRight className="w-4 h-4 shrink-0" aria-hidden="true" />
          </span>
        </button>

        {/* Appearance entry (opens dedicated Appearance screen) */}
        <button
          type="button"
          onClick={() => onChangeSubView('appearance')}
          className="w-full min-h-[52px] px-4 py-3 rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] flex items-center justify-between gap-4 hover:border-[#000000] dark:hover:border-[#FFFFFF] active:scale-[0.99] transition-all duration-100 cursor-pointer"
        >
          <span className="flex items-center gap-3 text-sm font-medium text-[#000000] dark:text-[#F5F5F5]">
            <Palette className="w-4 h-4" aria-hidden="true" />
            <span>Appearance</span>
          </span>
          <span className="flex items-center gap-2 text-xs font-medium text-[#666666] dark:text-[#999999]">
            <span>{theme === 'dark' ? 'Dark' : 'Light'}</span>
            <img
              src={currentIcon.icon192}
              alt=""
              aria-hidden="true"
              className="w-5 h-5 rounded-[22%] object-contain"
            />
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </span>
        </button>

        {/* Completion sound toggle */}
        <button
          type="button"
          role="switch"
          aria-checked={soundEnabled}
          onClick={onToggleSound}
          className="w-full min-h-[52px] px-4 py-3 rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] flex items-center justify-between gap-4 hover:border-[#000000] dark:hover:border-[#FFFFFF] active:scale-[0.99] transition-all duration-100 cursor-pointer"
        >
          <span className="flex items-center gap-3 text-sm font-medium text-[#000000] dark:text-[#F5F5F5]">
            {soundEnabled ? (
              <Volume2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <VolumeX className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Completion sound</span>
          </span>
          <span
            className={`inline-flex items-center w-10 h-6 rounded-full p-0.5 border transition-colors ${
              soundEnabled
                ? 'border-[#000000] bg-[#000000] dark:border-[#FFFFFF] dark:bg-[#F5F5F5] justify-end'
                : 'border-[#000000]/40 bg-[#FFFFFF] dark:border-[#555555] dark:bg-[#0A0A0A] justify-start'
            }`}
          >
            <span
              className={`w-4 h-4 rounded-full ${
                soundEnabled
                  ? 'bg-[#FFFFFF] dark:bg-[#0A0A0A]'
                  : 'bg-[#000000] dark:bg-[#999999]'
              }`}
            />
          </span>
        </button>

        {/* Delete All Data (placed above Export & Import) */}
        <div className="pt-1">
          {isConfirmingReset ? (
            <div className="rounded-2xl border border-[#000000] dark:border-[#FFFFFF] bg-[#F4F4F4] dark:bg-[#161616] p-4 space-y-3">
              <p className="text-xs leading-relaxed text-[#000000] dark:text-[#F5F5F5]">
                This will permanently erase all tasks, notes, slip-ups, blockers, habits, streak history, and completed items on this device. This action is irreversible.
              </p>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsConfirmingReset(false)}
                  className="min-h-[38px] px-3.5 rounded-xl border border-[#000000]/25 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-xs font-medium text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={secondsLeft > 0}
                  onClick={() => {
                    setIsConfirmingReset(false);
                    onDeleteAllData();
                  }}
                  className={`min-h-[38px] px-3.5 rounded-xl border text-xs font-medium tabular-nums transition-all duration-100 ${
                    secondsLeft > 0
                      ? 'border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#666666] dark:text-[#999999] cursor-not-allowed'
                      : 'border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] hover:opacity-85 active:scale-[0.99] cursor-pointer'
                  }`}
                >
                  {secondsLeft > 0
                    ? `Confirm delete (${secondsLeft}s)`
                    : 'Confirm Delete All Data'}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsConfirmingReset(true)}
              className="w-full min-h-[52px] px-4 py-3 rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] flex items-center justify-between gap-4 hover:border-[#000000] dark:hover:border-[#FFFFFF] active:scale-[0.99] transition-all duration-100 cursor-pointer"
            >
              <span className="flex items-center gap-3 text-sm font-medium text-[#000000] dark:text-[#F5F5F5]">
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Delete All Data</span>
              </span>
              <span className="text-xs text-[#666666] dark:text-[#999999]">
                Reset app
              </span>
            </button>
          )}
        </div>

        {/* Export & Import */}
        <div className="grid grid-cols-2 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onExport}
            className="min-h-[48px] px-4 py-2.5 rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] flex items-center justify-center gap-2 text-sm font-medium text-[#000000] dark:text-[#F5F5F5] hover:border-[#000000] dark:hover:border-[#FFFFFF] active:scale-[0.99] transition-all duration-100 cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Export</span>
          </button>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            className="min-h-[48px] px-4 py-2.5 rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] flex items-center justify-center gap-2 text-sm font-medium text-[#000000] dark:text-[#F5F5F5] hover:border-[#000000] dark:hover:border-[#FFFFFF] active:scale-[0.99] transition-all duration-100 cursor-pointer"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Import</span>
          </button>

          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            onChange={onImportFile}
            className="sr-only"
            aria-label="Import backup JSON"
          />
        </div>
      </div>
    </section>
  );
};
