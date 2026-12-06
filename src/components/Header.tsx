import { ReactNode } from 'react'

interface HeaderProps {
  onHomeClick: () => void
  children?: ReactNode
}

export function Header({ onHomeClick, children }: HeaderProps) {
  return (
    <header className="w-full bg-transparent">
      <div className="container-main relative z-10">
        <div className="flex items-center justify-between h-16">
          <button
            onClick={onHomeClick}
            className="flex items-center gap-3 btn-ghost"
            aria-label="What-If Machine - Home"
          >
            <div className="relative">
              <div
                className="w-10 h-10 rounded-[4px] flex items-center justify-center"
                style={{
                  background: 'var(--color-primary)',
                  boxShadow: 'var(--shadow-primary)',
                }}
              >
                <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm1 17h-2v-2h2v2zm2.07-7.75l-.9.92C13.45 12.9 13 13.5 13 15h-2v-.5c0-1.1.45-2.1 1.17-2.83l1.24-1.26c.37-.36.59-.86.59-1.41 0-1.1-.9-2-2s-2 .9-2 2H8c0-2.21 1.79-4 4-4s4 1.79 4 4c0 .88-.36 1.68-.95 2.25z" />
                </svg>
              </div>
            </div>
            <span className="text-heading font-bold text-primary font-brand hidden sm:inline-block">
              What-If Machine
            </span>
          </button>

          <div className="flex items-center gap-3">
            {children}
          </div>
        </div>
      </div>
    </header>
  )
}