import React, { useEffect } from 'react';
import {
  CheckSquare,
  FileText,
  MinusCircle,
  OctagonAlert,
  Plus,
  Quote,
} from 'lucide-react';

export type AddMenuOption = 'task' | 'note' | 'slipUp' | 'blocker' | 'motivation';

interface AddFabMenuProps {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
  onSelect: (option: AddMenuOption) => void;
}

const MENU_ITEMS: Array<{
  id: AddMenuOption;
  label: string;
  Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}> = [
  { id: 'task', label: 'Task', Icon: CheckSquare },
  { id: 'note', label: 'Note', Icon: FileText },
  { id: 'slipUp', label: 'Slip-up', Icon: MinusCircle },
  { id: 'blocker', label: 'Blocker', Icon: OctagonAlert },
  { id: 'motivation', label: 'Motivation line', Icon: Quote },
];

export const AddFabMenu: React.FC<AddFabMenuProps> = ({
  isOpen,
  onToggle,
  onClose,
  onSelect,
}) => {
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

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/20 dark:bg-black/45"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {isOpen && (
        <div
          role="menu"
          aria-label="Add item menu"
          className="fixed bottom-36 right-5 sm:bottom-38 sm:right-8 z-30 w-52 rounded-2xl border border-[#000000]/20 dark:border-[#333333] bg-[#FFFFFF] dark:bg-[#0A0A0A] p-1.5 shadow-sm space-y-0.5"
        >
          {MENU_ITEMS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="menuitem"
              onClick={() => onSelect(id)}
              className="w-full min-h-[42px] px-3 rounded-xl flex items-center gap-2.5 text-left text-sm font-medium text-[#000000] dark:text-[#F5F5F5] hover:bg-[#F4F4F4] dark:hover:bg-[#161616] active:scale-[0.99] transition-all duration-100 cursor-pointer"
            >
              <Icon
                className="w-4 h-4 shrink-0 text-[#666666] dark:text-[#999999]"
                aria-hidden={true}
              />
              <span>{label}</span>
            </button>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={onToggle}
        aria-label={isOpen ? 'Close add menu' : 'Open add menu'}
        aria-expanded={isOpen}
        aria-haspopup="menu"
        className="fixed bottom-20 right-5 sm:bottom-22 sm:right-8 z-30 w-14 h-14 rounded-full border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] flex items-center justify-center hover:opacity-90 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-150 cursor-pointer"
      >
        <Plus
          className={`w-6 h-6 transition-transform duration-150 ${isOpen ? 'rotate-45' : ''}`}
          aria-hidden="true"
        />
      </button>
    </>
  );
};
