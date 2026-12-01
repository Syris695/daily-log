import React, { useEffect, useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!showIOSGuide) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowIOSGuide(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showIOSGuide]);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#000000] dark:text-[#F5F5F5] border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 whitespace-nowrap shrink-0 cursor-pointer"
      >
        Install
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-medium text-[#000000] dark:text-[#F5F5F5] border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-100 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Install
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] p-6">
              <h3 id="ios-install-title" className="text-base font-semibold text-[#000000] dark:text-[#F5F5F5]">
                Install Traker
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-[#666666] dark:text-[#999999]">
                1. Tap the <strong className="text-[#000000] dark:text-[#F5F5F5]">Share</strong> button in the Safari toolbar.
                <br />
                2. Scroll down and tap <strong className="text-[#000000] dark:text-[#F5F5F5]">Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[44px] rounded-xl border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] dark:bg-[#F5F5F5] px-4 py-2 text-sm font-medium text-[#FFFFFF] dark:text-[#0A0A0A] hover:opacity-85 active:scale-[0.99] transition-all duration-100 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
