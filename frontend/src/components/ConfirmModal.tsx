import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void | Promise<void>;
}

interface ConfirmModalProps {
  dialog: ConfirmDialogState | null;
  onCancel: () => void;
}

export function ConfirmModal({ dialog, onCancel }: ConfirmModalProps) {
  useEffect(() => {
    if (!dialog) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [dialog, onCancel]);

  if (!dialog) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-[#141D13]/50 p-4 backdrop-blur-[2px]"
      onClick={onCancel}
    >
      <div
        className="ui-pop w-full max-w-md rounded-xl border border-[#BEC383] bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-[#E2E7CE] px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FEE2E2] text-[#991B1B]">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#1F291A]">{dialog.title}</h2>
              <p className="text-[11px] text-[#56634E]">Esta ação não pode ser desfeita</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md p-1 text-[#56634E] hover:text-[#1F291A]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-5 py-4 text-xs leading-relaxed text-[#34402D]">
          {dialog.message}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-[#E2E7CE] px-5 py-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg px-3.5 py-1.5 text-xs font-medium text-[#56634E] hover:text-[#1F291A]"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={async () => {
              await dialog.onConfirm();
            }}
            className="rounded-lg bg-[#B91C1C] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#991B1B] transition-colors"
          >
            {dialog.confirmLabel || 'Excluir'}
          </button>
        </div>
      </div>
    </div>
  );
}
