
import { useState } from 'react';
import { MatchSummary } from '../types';
import { Header } from '../components/Header';
import { MatchPicker } from '../components/MatchPicker';

interface HomeProps {
  onMatchSelect: (match: MatchSummary) => void;
  onWhatIfSubmit: (text: string) => void;
}

export function Home({ onMatchSelect, onWhatIfSubmit }: HomeProps) {
  const [whatIfText, setWhatIfText] = useState('');

  const handleWhatIfSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (whatIfText.trim()) {
      onWhatIfSubmit(whatIfText.trim());
    }
  };

  return (
    <div className="min-h-screen">
      <Header onHomeClick={() => {}} />

      <main className="container-main py-8 md:py-12 relative z-10">

        {/* Hero Section */}
        <section className="section text-center animate-fade-in-down">
          <h1 className="text-hero font-bold text-primary mb-4 flex items-center justify-center gap-2">
            What-If Machine
            <span className="hero-cursor" aria-hidden="true"></span>
          </h1>

          <p className="text-body-lg text-secondary mb-8 max-w-2xl mx-auto leading-relaxed">
            Settle cricket's greatest arguments. Pick a famous IPL chase,
            change one moment, and see how the story rewrites itself.
          </p>

          {/* Plain-English What-If Input */}
          <form onSubmit={handleWhatIfSubmit} className="max-w-xl mx-auto">
            <label htmlFor="whatif-input" className="sr-only">
              Ask a what-if question
            </label>

            <div className="flex gap-3">
              <input
                id="whatif-input"
                type="text"
                value={whatIfText}
                onChange={e => setWhatIfText(e.target.value)}
                placeholder='e.g. "What if Pollard survived the 16th over?"'
                className="input flex-1 text-base"
                aria-label="Ask a what-if question in plain English"
                maxLength={300}
              />

              <button
                type="submit"
                disabled={!whatIfText.trim()}
                className="btn-primary px-6 whitespace-nowrap"
              >
                Explore
              </button>
            </div>

            <p className="text-caption text-muted mt-2">
              Type any what-if. The AI will parse it into an edit you can
              review before simulating.
            </p>
          </form>
        </section>

        {/* Match Picker */}
        <section className="section animate-fade-in-up">
          <div className="text-center mb-8">
            <span className="section-eyebrow">+ Explore IPL Chases +</span>
            <h2 className="text-heading font-bold mt-2">
              Explore IPL Chases
            </h2>

            <p className="text-body text-secondary mt-3 max-w-2xl mx-auto">
              Search matches, filter by season, team or result, and select
              a chase to explore what could have happened differently.
            </p>
          </div>

          <MatchPicker onSelect={onMatchSelect} />
        </section>

        {/* Footer */}
        <footer className="mt-16 pt-8 text-center text-body text-muted animate-fade-in-up border-t border-[var(--color-border)]">
          <p className="mb-1">
            Data sourced from{' '}
            <a
              href="https://cricsheet.org/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary hover:text-primary-hover underline"
            >
              Cricsheet
            </a>{' '}
            under their open data licence.
          </p>

          <p>
            Simulations use historical data and are estimates, not predictions.
          </p>
        </footer>

      </main>
    </div>
  );
}
