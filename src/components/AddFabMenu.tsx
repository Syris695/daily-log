import React from 'react';
import {
  FileText,
  MinusCircle,
  OctagonAlert,
  Plus,
  Quote,
} from 'lucide-react';

export type AddMenuOption = 'note' | 'slipUp' | 'blocker' | 'motivation';

export const SECONDARY_ADD_MENU_ITEMS: Array<{
  id: AddMenuOption;
  label: string;
  Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }>;
}> = [
  { id: 'note', label: 'Note', Icon: FileText },
  { id: 'slipUp', label: 'Slip-up', Icon: MinusCircle },
  { id: 'blocker', label: 'Blocker', Icon: OctagonAlert },
  { id: 'motivation', label: 'Motivation line', Icon: Quote },
];

interface AddFabMenuProps {
  onAddTask: () => void;
}

export const AddFabMenu: React.FC<AddFabMenuProps> = ({ onAddTask }) => {
  return (
    <button
      type="button"
      onClick={onAddTask}
      aria-label="Add task"
      className="fixed bottom-20 right-5 sm:bottom-22 sm:right-8 z-30 w-14 h-14 rounded-full border border-[#000000] dark:border-[#FFFFFF] bg-[#000000] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#0A0A0A] flex items-center justify-center hover:opacity-90 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#000000] dark:focus-visible:outline-[#FFFFFF] transition-all duration-150 cursor-pointer"
    >
      <Plus className="w-6 h-6" aria-hidden="true" />
    </button>
  );
};
