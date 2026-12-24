import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

export type ToastType = 'success' | 'error' | 'info';

export interface Toast {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastState {
  toasts: Toast[];
  add: (message: string, type?: ToastType) => void;
  remove: (id: string) => void;
}

export const useToastStore = create<ToastState>()(
  devtools(
    (set) => ({
      toasts: [],
      add: (message, type = 'info') =>
        set(
          (s) => ({
            toasts: [
              ...s.toasts,
              { id: crypto.randomUUID(), message, type },
            ],
          }),
          false,
          'toasts/add'
        ),
      remove: (id) =>
        set(
          (s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }),
          false,
          'toasts/remove'
        ),
    }),
    { name: 'ToastStore' }
  )
);
