import React from 'react';
import { CheckSquare, Flame, Settings } from 'lucide-react';

export type BottomTab = 'main' | 'habits' | 'settings';

interface BottomTabBarProps {
  activeTab: BottomTab;
  onSelectTab: (tab: BottomTab) => void;
}

const TABS: Array<{
  id: BottomTab;
  label: string;
  Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}> = [
  { id: 'main', label: 'Main', Icon: CheckSquare },
  { id: 'habits', label: 'Habits', Icon: Flame },
  { id: 'settings', label: 'Settings', Icon: Settings },
];

export const BottomTabBar: React.FC<BottomTabBarProps> = ({ activeTab, onSelectTab }) => {
  return (
    <nav
      aria-label="Primary navigation"
      className="fixed bottom-0 inset-x-0 z-30 border-t border-[#000000]/15 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A]"
    >
      <div className="mx-auto max-w-2xl grid grid-cols-3 h-16 px-2">
        {TABS.map(({ id, label, Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelectTab(id)}
              aria-current={isActive ? 'page' : undefined}
              className={`flex flex-col items-center justify-center gap-1 rounded-xl my-1 transition-all duration-100 active:scale-[0.98] cursor-pointer ${
                isActive
                  ? 'text-[#000000] dark:text-[#F5F5F5] font-semibold'
                  : 'text-[#666666] dark:text-[#999999] hover:text-[#000000] dark:hover:text-[#F5F5F5]'
              }`}
            >
              <Icon className="w-4 h-4" aria-hidden={true} />
              <span className="text-[11px] leading-none">{label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
