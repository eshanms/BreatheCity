import React, { useState } from 'react';
import { BookOpen, Info } from 'lucide-react';
import { CONTEXTUAL_HELP_ENTRIES, type ContextualHelpTopicId } from '../../data/contextualHelp';
import { ModalSheet } from './ModalSheet';

interface InfoTriggerProps {
  topicId: ContextualHelpTopicId;
  label?: string;
  compact?: boolean;
  onOpenLearnTopic?: (slug?: string) => void;
  className?: string;
}

/**
 * Accessible contextual information icon/button opening a plain-language ModalSheet
 * explaining metrics, standards, or uncertainty without cluttering the primary layout.
 */
export const InfoTrigger: React.FC<InfoTriggerProps> = ({
  topicId,
  label,
  compact = true,
  onOpenLearnTopic,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const entry = CONTEXTUAL_HELP_ENTRIES[topicId];

  if (!entry) return null;

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        aria-label={label ?? `Learn about ${entry.title}`}
        title={entry.title}
        className={`bc-tab relative inline-flex items-center gap-1.5 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#11163F] ${
          compact
            ? "h-6 w-6 justify-center border border-[#DCEBFF] bg-[#EAF3FF]/60 text-[#68748A] before:absolute before:-inset-2.5 before:content-[''] hover:scale-105 hover:border-[#93C5FD] hover:bg-[#DCEBFF] hover:text-[#11163F] dark:border-[#24326B] dark:bg-[#192359]/60 dark:text-[#C9DFFF]/80 dark:hover:text-[#EAF3FF]"
            : "min-h-[36px] border border-[#C9DFFF] bg-white px-3.5 py-1.5 text-xs font-medium text-[#11163F] before:absolute before:-inset-y-1 before:inset-x-0 before:content-[''] hover:border-[#93C5FD] hover:bg-[#EAF3FF] dark:border-[#24326B] dark:bg-[#192359] dark:text-[#EAF3FF] dark:hover:bg-[#223070]"
        } ${className}`}
      >
        {compact && <Info className="h-3.5 w-3.5" />}
        {!compact && <span>{label ?? 'Explain'}</span>}
      </button>

      <ModalSheet
        open={open}
        onClose={() => setOpen(false)}
        title={entry.title}
        subtitle={entry.subtitle}
      >
        <div className="space-y-4 text-sm leading-relaxed text-[#11163F]/85 dark:text-[#EAF3FF]/90">
          <p>{entry.plainExplanation}</p>

          <div className="rounded-2xl border border-[#DCEBFF] bg-[#EAF3FF]/70 p-3.5 dark:border-[#24326B] dark:bg-[#182152]">
            <p className="text-xs font-semibold tracking-wide text-[#11163F] dark:text-[#C9DFFF]">
              Practical Example
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#68748A] dark:text-[#C9DFFF]/80">
              {entry.practicalExample}
            </p>
          </div>

          {entry.unitOrScale && (
            <p className="font-mono text-xs text-[#68748A] dark:text-[#C9DFFF]/70">
              {entry.unitOrScale}
            </p>
          )}

          {onOpenLearnTopic && (
            <div className="border-t border-[#DCEBFF] pt-3 dark:border-[#24326B]">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onOpenLearnTopic(entry.learnTopicSlug);
                }}
                className="bc-btn-primary inline-flex min-h-[40px] items-center gap-2 rounded-full bg-[#11163F] px-4 py-2 text-xs font-semibold text-white dark:bg-[#EAF3FF] dark:text-[#11163F]"
              >
                <BookOpen className="h-3.5 w-3.5" />
                <span>Explore in Learning Centre</span>
              </button>
            </div>
          )}
        </div>
      </ModalSheet>
    </>
  );
};
