import { ReactNode, useState } from 'react'
import { getAllGlossaryTerms } from '../lib/cricketGlossary'

interface HeaderProps {
  onHomeClick: () => void
  children?: ReactNode
}

export function Header({ onHomeClick, children }: HeaderProps) {
  const [showGlossary, setShowGlossary] = useState(false);
  const terms = getAllGlossaryTerms();

  return (
    <header className="sticky top-0 z-40 border-b-4 relative"
            style={{
              background: 'linear-gradient(180deg, #0a0a0f 0%, #0d0d1a 50%, #0a0a0f 100%)',
              borderColor: '#00ffcc',
              borderBottomWidth: '4px',
              boxShadow: '0 4px 0 #003322, 0 8px 0 #001100, 0 0 30px rgba(0,255,204,0.2)'
            }}>
      {/* Top neon accent bar */}
      <div className="absolute top-0 left-0 right-0 h-1"
           style={{
             background: 'linear-gradient(90deg, #00ffcc, #ff0066, #ffcc00, #00ffff)',
             backgroundSize: '300% 100%',
             animation: 'neon-border 3s linear infinite'
           }} />

      <div className="container mx-auto px-4 relative z-10">
        <div className="flex items-center justify-between h-20">
          <button
            onClick={onHomeClick}
            className="flex items-center gap-4 group"
            aria-label="WHAT-IF MACHINE - HOME"
          >
            <div className="relative">
              <div className="w-12 h-12 rounded border-4 flex items-center justify-center group-hover:animate-pixel-bounce transition-all duration-200"
                   style={{
                     background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                     borderColor: '#00ffcc',
                     boxShadow: '4px 4px 0 #000, inset 0 0 0 2px #003322'
                   }}>
                <svg className="w-7 h-7 text-neon-cyan animate-pixel-bounce" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true" style={{ filter: 'drop-shadow(0 0 8px #00ffcc)' }}>
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17h-2v-2h2v2zm2.07-7.75l-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2s-2 .9-2 2H8c0-2.21 1.79-4 4-4s4 1.79 4 4c0 .88-.36 1.68-.95 2.25z"/>
                </svg>
              </div>
              {/* Particle effect */}
              <div className="absolute -top-2 -right-2 w-2 h-2 rounded-full opacity-0 group-hover:opacity-100 group-hover:animate-pixel-bounce transition-all duration-300"
                   style={{
                     background: 'linear-gradient(135deg, #ff0066, #ffcc00)',
                     boxShadow: '0 0 10px #ff0066',
                     border: '2px solid #0a0a0f'
                   }} />
            </div>
            <span className="arcade-title hidden sm:inline-block">WHAT-IF MACHINE</span>
          </button>

          <div className="flex items-center gap-4">
            {children}

            {/* Glossary Button */}
            <div className="relative">
              <button
                onClick={() => setShowGlossary(!showGlossary)}
                className="btn-secondary px-4 py-2"
                aria-label={showGlossary ? 'CLOSE CRICKET DATABASE' : 'OPEN CRICKET DATABASE'}
                aria-expanded={showGlossary}
              >
                <span className="flex items-center gap-2">
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  <span>DATABASE</span>
                </span>
              </button>

              {showGlossary && (
                <div className="absolute right-0 top-full mt-3 w-96 z-50 animate-fade-in-down card"
                     style={{
                       maxHeight: '60vh',
                       overflow: 'hidden'
                     }}>
                  <div className="panel-header">
                    <span>CRICKET DATABASE</span>
                    <button
                      onClick={() => setShowGlossary(false)}
                      className="btn-secondary px-3 py-1 text-xs"
                      aria-label="CLOSE DATABASE"
                    >
                      [X]
                    </button>
                  </div>
                  <div className="max-h-96 overflow-y-auto space-y-2 p-4">
                    {terms.map(term => (
                      <div key={term.term} className="p-3 rounded border-2 hover-lift transition-all duration-100 group cursor-default"
                           style={{
                             background: 'linear-gradient(135deg, #0a0a0f 0%, #1a1a2e 100%)',
                             borderColor: '#003322',
                           }}>
                        <div className="font-bold text-neon-cyan text-sm uppercase tracking-wider group-hover:text-neon-yellow transition-colors">{term.term}</div>
                        <div className="text-gray-300 text-xs leading-relaxed mt-1">{term.shortDefinition}</div>
                        {term.aliases.length > 0 && (
                          <div className="text-neon-magenta text-xs mt-1">AKA: {term.aliases.join(', ')}</div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="p-3 border-t text-center" style={{ borderColor: '#003322' }}>
                    <p className="text-xs text-gray-500">CLICK TERMS IN APP FOR QUICK DEFINITION</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}