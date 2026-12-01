import React, { useEffect, useRef } from 'react';
import { Download, Moon, Sun, Upload, Volume2, VolumeX, X } from 'lucide-react';
import { type Theme } from '../hooks/useTheme';

interface SettingsSheetProps {
  isOpen: boolean;
  theme: Theme;
  soundEnabled: boolean;
  onToggleTheme: () => void;
  onToggleSound: () => void;
  onExport: () => void;
  onImportFile: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onClose: () => void;
}

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  isOpen,
  theme,
  soundEnabled,
  onToggleTheme,
  onToggleSound,
  onExport,
  onImportFile,
  onClose,
}) => {
  const importInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/45 dark:bg-black/65"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Settings"
    >
      <div className="animate-sheet-up w-full max-w-2xl rounded-t-2xl border-t border-x border-[#000000] dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] px-4 sm:px-6 pt-4 pb-8">
        <div className="flex items-center justify-between gap-4 pb-3">
          <h2 className="text-sm font-semibold text-[#000000] dark:text-[#F5F5F5]">
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-h-[40px] min-w-[40px] -mr-2 flex items-center justify-center rounded-xl text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-2 space-y-2.5">
          {/* Theme toggle */}
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] flex items-center justify-between gap-4 hover:border-[#000000] dark:hover:border-[#FFFFFF] active:scale-[0.99] transition-all duration-100 cursor-pointer"
          >
            <span className="flex items-center gap-3 text-sm font-medium text-[#000000] dark:text-[#F5F5F5]">
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Appearance</span>
            </span>
            <span className="text-xs font-medium text-[#666666] dark:text-[#999999]">
              {theme === 'dark' ? 'Dark' : 'Light'}
            </span>
          </button>

          {/* Completion sound toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={soundEnabled}
            onClick={onToggleSound}
            className="w-full min-h-[52px] px-4 py-3 rounded-xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] flex items-center justify-between gap-4 hover:border-[#000000] dark:hover:border-[#FFFFFF] active:scale-[0.99] transition-all duration-100 cursor-pointer"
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

          {/* Export & Import */}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                onExport();
                onClose();
              }}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] flex items-center justify-center gap-2 text-sm font-medium text-[#000000] dark:text-[#F5F5F5] hover:border-[#000000] dark:hover:border-[#FFFFFF] active:scale-[0.99] transition-all duration-100 cursor-pointer"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Export</span>
            </button>

            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] flex items-center justify-center gap-2 text-sm font-medium text-[#000000] dark:text-[#F5F5F5] hover:border-[#000000] dark:hover:border-[#FFFFFF] active:scale-[0.99] transition-all duration-100 cursor-pointer"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              <span>Import</span>
            </button>

            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              onChange={(e) => {
                onImportFile(e);
                onClose();
              }}
              className="sr-only"
              aria-label="Import backup JSON"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
