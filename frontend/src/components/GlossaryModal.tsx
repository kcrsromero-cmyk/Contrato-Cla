import React, { useMemo, useState } from 'react';
import { BookOpen, Search, X } from 'lucide-react';
import { GLOSSARY } from '../data/glossary';

interface GlossaryModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function GlossaryModal({ isOpen, onClose }: GlossaryModalProps) {
  const [query, setQuery] = useState('');

  const terms = useMemo(() => {
    const entries = Object.entries(GLOSSARY).sort(([a], [b]) => a.localeCompare(b));
    const normalizedQuery = query.trim().toLowerCase();
    if (!normalizedQuery) return entries;
    return entries.filter(
      ([term, def]) => term.toLowerCase().includes(normalizedQuery) || def.toLowerCase().includes(normalizedQuery)
    );
  }, [query]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100000] flex items-center justify-center p-4 bg-slate-900/60 dark:bg-slate-950/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-2xl max-h-[85vh] bg-white dark:bg-slate-900 rounded-3xl shadow-2xl overflow-hidden border border-slate-200 dark:border-slate-800 animate-scale-up flex flex-col">
        <div className="p-6 pb-4 border-b border-slate-100 dark:border-slate-800 flex items-start justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-50 dark:bg-indigo-900/30 rounded-2xl flex items-center justify-center text-indigo-600 dark:text-indigo-400 border border-indigo-100 dark:border-indigo-800/50">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">Glosario de Contratación Pública</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">Términos técnicos del SECOP explicados en lenguaje sencillo</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar un término (ej: licitación, CDP, interventoría)..."
              className="w-full pl-9 pr-4 py-2.5 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl text-sm focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 outline-none transition-all text-slate-900 dark:text-white placeholder-slate-400"
            />
          </div>
        </div>

        <div className="overflow-y-auto p-4 space-y-3 custom-scrollbar">
          {terms.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 text-center py-8">
              No encontramos ningún término que coincida con "{query}".
            </p>
          ) : (
            terms.map(([term, definition]) => (
              <div
                key={term}
                className="p-3.5 bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 rounded-xl"
              >
                <h3 className="text-sm font-bold text-indigo-700 dark:text-indigo-400 mb-1">{term}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{definition}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
