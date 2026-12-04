import React, { useState, useRef } from 'react';
import { findGlossaryDefinition } from '../data/glossary';

interface GlossaryTermProps {
  /** Raw SECOP value to look up (e.g. contrato.modalidad_de_contratacion). */
  term: string | null | undefined;
  className?: string;
}

/**
 * Wraps a SECOP value (modalidad, estado, etc.) with a hover definition when it matches
 * a known term in the glossary. Renders the plain value, unwrapped, when there's no match —
 * safe to use on any field without risking an empty/broken display.
 */
export function GlossaryTerm({ term, className = '' }: GlossaryTermProps) {
  const definition = findGlossaryDefinition(term);
  const [show, setShow] = useState(false);
  const [placement, setPlacement] = useState<'top' | 'bottom'>('top');
  const triggerRef = useRef<HTMLSpanElement>(null);

  if (!term) return null;
  if (!definition) return <>{term}</>;

  const handleOpen = () => {
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setPlacement(rect.top < 160 ? 'bottom' : 'top');
    }
    setShow(true);
  };

  return (
    <span
      ref={triggerRef}
      onMouseEnter={handleOpen}
      onMouseLeave={() => setShow(false)}
      onFocus={handleOpen}
      onBlur={() => setShow(false)}
      tabIndex={0}
      className={`relative inline cursor-help border-b border-dotted border-slate-400 dark:border-slate-600 hover:border-indigo-600 dark:hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors ${className}`}
    >
      {term}
      {show && (
        <span
          className={`absolute left-1/2 -translate-x-1/2 w-64 max-w-[300px] p-3 bg-slate-800/95 dark:bg-slate-900/95 backdrop-blur-md text-slate-100 text-[11px] leading-relaxed rounded-xl shadow-2xl border border-slate-700/80 dark:border-slate-800 pointer-events-none text-left font-normal normal-case whitespace-normal break-words z-50 ${
            placement === 'bottom' ? 'top-full mt-2' : 'bottom-full mb-2'
          }`}
        >
          {definition}
        </span>
      )}
    </span>
  );
}

export default GlossaryTerm;
