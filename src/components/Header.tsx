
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
         

          <div className="flex items-center gap-3">
            {children}
          </div>
        </div>
      </div>
    </header>
  )
}