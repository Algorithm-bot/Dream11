import { useState } from 'react'
import { Home } from './pages/Home'
import { MatchPage } from './pages/Match'
import { HowItWorks } from './pages/HowItWorks'
import { Header } from './components/Header'
import type { MatchSummary, Edit, SimResult } from './types'

type Screen = 'home' | 'match' | 'how-it-works'

interface AppState {
  screen: Screen
  selectedMatch: MatchSummary | null
  edit: Edit | null
  simResults: {
    baseline: SimResult
    counterfactual: SimResult
    swing: number
    pValue: number
    matchId: string
    edit: Edit
  } | null
}

function App() {
  const [state, setState] = useState<AppState>({
    screen: 'home',
    selectedMatch: null,
    edit: null,
    simResults: null,
  })

  const handleMatchSelect = (match: MatchSummary) => {
    setState(prev => ({
      ...prev,
      screen: 'match',
      selectedMatch: match,
      edit: null,
      simResults: null,
    }))
  }

  const handleWhatIfSubmit = (text: string) => {
    // For now, just navigate to the first curated match with the text
    // In a full implementation, this would parse the text via the AI API
    console.log('What-if submitted:', text)
  }

  const handleSimulationComplete = (results: {
    baseline: SimResult
    counterfactual: SimResult
    swing: number
    pValue: number
    matchId: string
    edit: Edit
  }) => {
    setState(prev => ({
      ...prev,
      simResults: results,
    }))
  }

  const handleBackToHome = () => {
    setState({
      screen: 'home',
      selectedMatch: null,
      edit: null,
      simResults: null,
    })
  }

  return (
    <div className="min-h-screen relative">
      {/* Cricket background decorations */}
      <div className="cricket-bg" aria-hidden="true" />
      <div className="cricket-bat-bg" aria-hidden="true" />

      {/* Skip to main content link */}
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:top-4 focus:left-4 focus:z-50 focus:px-4 focus:py-2 focus:bg-neon-cyan focus:text-[#001100] focus:rounded focus:border-2 focus:border-neon-cyan">
        SKIP TO MAIN CONTENT
      </a>

      <Header onHomeClick={handleBackToHome} />

      <main id="main-content" role="main" className="relative z-10">
        {state.screen === 'home' && (
          <Home
            onMatchSelect={handleMatchSelect}
            onWhatIfSubmit={handleWhatIfSubmit}
          />
        )}

        {state.screen === 'match' && state.selectedMatch && (
          <MatchPage
            matchId={state.selectedMatch.match_id}
            onBack={handleBackToHome}
            onSimulationComplete={handleSimulationComplete}
          />
        )}

        {state.screen === 'how-it-works' && (
          <HowItWorks onBack={handleBackToHome} />
        )}
      </main>
    </div>
  )
}

export default App