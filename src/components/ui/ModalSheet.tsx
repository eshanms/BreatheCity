import React, { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

interface ModalSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return candidates.filter((el) => {
    if (el.hasAttribute('disabled') || el.getAttribute('aria-hidden') === 'true') {
      return false;
    }
    const style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden') {
      return false;
    }
    return el.getClientRects().length > 0;
  });
}

/**
 * Responsive dialog: renders as a slide-up bottom sheet on mobile viewports
 * and a centered modal dialog on tablet/desktop viewports.
 */
export const ModalSheet: React.FC<ModalSheetProps> = ({
  open,
  onClose,
  title,
  subtitle,
  children,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const subtitleId = useId();

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const panel = panelRef.current;
    if (panel) {
      const initialFocusables = getFocusableElements(panel);
      (initialFocusables[0] ?? panel).focus();
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key !== 'Tab' || !panelRef.current) return;

      const currentPanel = panelRef.current;
      const focusables = getFocusableElements(currentPanel);

      if (focusables.length === 0) {
        e.preventDefault();
        currentPanel.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;

      if (!active || !currentPanel.contains(active)) {
        e.preventDefault();
        (e.shiftKey ? last : first).focus();
        return;
      }

      if (e.shiftKey) {
        if (active === first || active === currentPanel) {
          e.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    const onFocusIn = (e: FocusEvent) => {
      const currentPanel = panelRef.current;
      if (!currentPanel) return;
      const target = e.target;
      if (target instanceof Node && !currentPanel.contains(target)) {
        const focusables = getFocusableElements(currentPanel);
        (focusables[0] ?? currentPanel).focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('focusin', onFocusIn);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('focusin', onFocusIn);
      document.body.style.overflow = prevOverflow;
      const prev = previousFocusRef.current;
      if (prev && prev.isConnected) {
        prev.focus();
      }
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#11163F]/40 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={subtitle ? subtitleId : undefined}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className="animate-view-enter flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-3xl border border-[#C9DFFF] bg-white shadow-[0_24px_64px_rgba(17,22,63,0.18)] focus:outline-none dark:border-[#24326B] dark:bg-[#11163F] sm:max-w-lg sm:rounded-3xl"
      >
        {/* Mobile drag handle indicator */}
        <div className="pt-3 sm:hidden" aria-hidden="true">
          <div className="mx-auto h-1.5 w-10 rounded-full bg-[#C9DFFF] dark:bg-[#24326B]" />
        </div>

        <div className="flex items-start justify-between gap-4 border-b border-[#DCEBFF] px-5 py-4 dark:border-[#24326B]">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="font-display text-lg font-bold text-[#11163F] dark:text-[#EAF3FF]"
            >
              {title}
            </h2>
            {subtitle && (
              <p
                id={subtitleId}
                className="mt-0.5 text-sm text-[#68748A] dark:text-[#C9DFFF]/75"
              >
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl text-[#68748A] transition-colors hover:bg-[#EAF3FF] hover:text-[#11163F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#11163F] dark:text-[#C9DFFF]/75 dark:hover:bg-[#1B245B] dark:hover:text-[#EAF3FF]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 pb-safe">{children}</div>
      </div>
    </div>
  );
};
