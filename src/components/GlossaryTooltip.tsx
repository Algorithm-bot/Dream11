import { useState, useRef, useEffect } from 'react';
import { GlossaryTerm } from '../lib/cricketGlossary';

interface GlossaryTooltipProps {
  term: string;
  children: React.ReactNode;
  position?: 'top' | 'bottom' | 'left' | 'right';
  showShort?: boolean;
}

export function GlossaryTooltip({
  term,
  children,
  position = 'top',
  showShort = true,
}: GlossaryTooltipProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  const [glossaryTerm, setGlossaryTerm] = useState<GlossaryTerm | null>(null);

  useEffect(() => {
    import('../lib/cricketGlossary').then(({ getGlossaryTerm }) => {
      const gt = getGlossaryTerm(term);
      if (gt) setGlossaryTerm(gt);
    });
  }, [term]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  if (!glossaryTerm) {
    return <>{children}</>;
  }

  const positionClasses = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-3',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-3',
    left: 'right-full top-1/2 -translate-y-1/2 mr-3',
    right: 'left-full top-1/2 -translate-y-1/2 ml-3',
  };

  const arrowClasses = {
    top: 'top-full left-1/2 -translate-x-1/2 border-t-[var(--tooltip-color)] border-transparent border-x-6',
    bottom: 'bottom-full left-1/2 -translate-x-1/2 border-b-[var(--tooltip-color)] border-transparent border-x-6',
    left: 'left-full top-1/2 -translate-y-1/2 border-l-[var(--tooltip-color)] border-transparent border-y-6',
    right: 'right-full top-1/2 -translate-y-1/2 border-r-[var(--tooltip-color)] border-transparent border-y-6',
  };

  const tooltipColor = '#00ffcc';

  return (
    <div
      ref={wrapperRef}
      className="inline-block relative"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => { setIsHovered(false); if (!isOpen) setIsOpen(false); }}
      onClick={() => setIsOpen(!isOpen)}
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setIsOpen(!isOpen); } }}
      role="button"
      aria-expanded={isOpen}
      aria-haspopup="dialog"
      aria-label={`Learn about ${glossaryTerm.term}`}
      style={{ '--tooltip-color': tooltipColor } as React.CSSProperties}
    >
      {children}
      {/* Help indicator - now using retro INFO badge instead of ? */}
      <span className="inline-block ml-1 badge badge-cyan px-1.5 py-0.5" aria-hidden="true">
        INFO
      </span>

      {(isHovered || isOpen) && glossaryTerm && (
        <div
          ref={tooltipRef}
          className={`absolute z-50 w-80 px-4 py-3 text-xs rounded-lg opacity-100 transition-opacity duration-100 ${positionClasses[position]}`}
          role="tooltip"
          aria-label={glossaryTerm.term}
          style={{
            background: 'linear-gradient(135deg, #0d0d1a 0%, #1a1a2e 100%)',
            border: '3px solid #00ffcc',
            boxShadow: '8px 8px 0 rgba(0,0,0,0.5), 0 0 30px rgba(0,255,204,0.2)',
            fontFamily: '"Space Mono", monospace',
          }}
        >
          <div className="flex items-center justify-between mb-2">
            <div className="font-bold text-neon-cyan text-sm uppercase tracking-wider">{glossaryTerm.term}</div>
            {isOpen && (
              <button
                onClick={(e) => { e.stopPropagation(); setIsOpen(false); }}
                className="text-neon-magenta hover:text-neon-yellow transition-colors font-bold"
                aria-label="Close tooltip"
              >
                [X]
              </button>
            )}
          </div>
          <div className="text-gray-300 leading-relaxed whitespace-pre-wrap">{showShort ? glossaryTerm.shortDefinition : glossaryTerm.longDefinition}</div>

          {showShort && !isOpen && (
            <div className="mt-2 text-center text-neon-yellow text-xs font-bold">CLICK FOR MORE</div>
          )}

          {isOpen && !showShort && (
            <div className="mt-2 pt-2 border-t border-neon-cyan/30">
              <div className="text-gray-300 text-xs leading-relaxed">{glossaryTerm.longDefinition}</div>
              <button
                onClick={(e) => { e.stopPropagation(); setIsOpen(false); }}
                className="mt-2 text-neon-magenta hover:text-neon-yellow transition-colors font-bold text-xs"
              >
                [CLOSE]
              </button>
            </div>
          )}

          <div className={`absolute w-0 h-0 border-6 ${arrowClasses[position]}`} aria-hidden="true" />
        </div>
      )}
    </div>
  );
}

/**
 * Wrapper that automatically detects cricket terms in text and adds tooltips
 */
interface AutoGlossaryProps {
  text: string;
  className?: string;
}

export function AutoGlossary({ text, className = '' }: AutoGlossaryProps) {
  const [terms, setTerms] = useState<Array<{ term: string; match: string; index: number }>>([]);

  useEffect(() => {
    import('../lib/cricketGlossary').then(({ findGlossaryTermsInText }) => {
      setTerms(findGlossaryTermsInText(text));
    });
  }, [text]);

  if (terms.length === 0) {
    return <span className={className}>{text}</span>;
  }

  const parts: Array<{ text: string; term?: string }> = [];
  let lastIndex = 0;

  for (const { term, match, index } of terms) {
    if (index > lastIndex) {
      parts.push({ text: text.slice(lastIndex, index) });
    }
    parts.push({ text: match, term });
    lastIndex = index + match.length;
  }

  if (lastIndex < text.length) {
    parts.push({ text: text.slice(lastIndex) });
  }

  return (
    <span className={className}>
      {parts.map((part, i) => part.term ? (
        <GlossaryTooltip key={i} term={part.term}>
          <span className="underline decoration-dotted decoration-neon-cyan cursor-help" title="Click for definition">
            {part.text}
          </span>
        </GlossaryTooltip>
      ) : (
        <span key={i}>{part.text}</span>
      ))}
    </span>
  );
}

/**
 * Simple inline help icon with tooltip - now using retro INFO badge
 */
export function HelpIcon({ term, label }: { term: string; label?: string }) {
  const [glossaryTerm, setGlossaryTerm] = useState<GlossaryTerm | null>(null);

  useEffect(() => {
    import('../lib/cricketGlossary').then(({ getGlossaryTerm }) => {
      const gt = getGlossaryTerm(term);
      if (gt) setGlossaryTerm(gt);
    });
  }, [term]);

  if (!glossaryTerm) return null;

  return (
    <GlossaryTooltip term={term} position="right">
      <button
        type="button"
        className="p-1 text-neon-cyan hover:text-neon-yellow transition-colors rounded"
        aria-label={label || `What is ${glossaryTerm.term}?`}
      >
        <span className="badge badge-cyan px-2 py-0.5">INFO</span>
      </button>
    </GlossaryTooltip>
  );
}

export function HelpIconInline({ term }: { term: string }) {
  return <HelpIcon term={term} />;
}