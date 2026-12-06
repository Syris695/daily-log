import React, { useEffect } from 'react';
import { Check, ChevronLeft, Moon, Sun } from 'lucide-react';
import { type Theme } from '../hooks/useTheme';
import { APP_ICON_OPTIONS } from '../services/appIcon';

interface AppearanceViewProps {
  theme: Theme;
  appIconId: string;
  onToggleTheme: () => void;
  onSelectAppIcon: (iconId: string) => void;
  onBack: () => void;
}

export const AppearanceView: React.FC<AppearanceViewProps> = ({
  theme,
  appIconId,
  onToggleTheme,
  onSelectAppIcon,
  onBack,
}) => {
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

  return (
    <section aria-label="Appearance" className="space-y-6">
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
          Appearance
        </h1>
      </div>

      {/* Theme section */}
      <div className="space-y-2.5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-[#666666] dark:text-[#999999] px-1">
          Theme
        </h2>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          className="w-full min-h-[52px] px-4 py-3 rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] flex items-center justify-between gap-4 hover:border-[#000000] dark:hover:border-[#FFFFFF] active:scale-[0.99] transition-all duration-100 cursor-pointer"
        >
          <span className="flex items-center gap-3 text-sm font-medium text-[#000000] dark:text-[#F5F5F5]">
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Theme</span>
          </span>
          <span className="text-xs font-medium text-[#666666] dark:text-[#999999]">
            {theme === 'dark' ? 'Dark' : 'Light'}
          </span>
        </button>
      </div>

      {/* App Icon section */}
      <div className="space-y-3">
        <div className="space-y-1 px-1">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#666666] dark:text-[#999999]">
            App Icon
          </h2>
          <p className="text-xs leading-relaxed text-[#666666] dark:text-[#999999]">
            Already installed the app? Reinstall it to see the new icon.
          </p>
        </div>

        <div className="rounded-2xl border border-[#000000]/15 dark:border-[#333333] bg-[#F4F4F4] dark:bg-[#161616] p-3.5 sm:p-4">
          <div className="grid grid-cols-4 gap-3 sm:gap-4" role="radiogroup" aria-label="App Icon variants">
            {APP_ICON_OPTIONS.map((option) => {
              const isSelected = option.id === appIconId;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  aria-label={option.label}
                  title={option.label}
                  onClick={() => onSelectAppIcon(option.id)}
                  className={`relative aspect-square rounded-[22%] p-0.5 transition-all duration-100 active:scale-[0.96] cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] ${
                    isSelected
                      ? 'ring-2 ring-[#000000] dark:ring-[#FFFFFF] ring-offset-2 ring-offset-[#F4F4F4] dark:ring-offset-[#161616]'
                      : 'opacity-90 hover:opacity-100'
                  }`}
                >
                  <img
                    src={option.icon192}
                    alt={option.label}
                    className="w-full h-full object-contain rounded-[20%]"
                    loading="lazy"
                  />
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full border border-[#FFFFFF] dark:border-[#0A0A0A] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] flex items-center justify-center"
                    >
                      <Check className="w-3 h-3 stroke-[2.75]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
