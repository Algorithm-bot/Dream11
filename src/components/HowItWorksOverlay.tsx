
import { useEffect, useState } from 'react';
import { GridQuestionLogo } from './GridQuestionLogo';

interface HowItWorksOverlayProps {
  isOpen: boolean;
  onClose: () => void;
}

type GuideTab = 'overview' | 'edits' | 'math' | 'charts';

export function HowItWorksOverlay({ isOpen, onClose }: HowItWorksOverlayProps) {
  const [activeTab, setActiveTab] = useState<GuideTab>('overview');

  useEffect(() => {
    if (!isOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const tabs: { id: GuideTab; step: string; label: string }[] = [
    { id: 'overview', step: '01', label: 'How It Works' },
    { id: 'edits', step: '02', label: 'Make Changes' },
    { id: 'math', step: '03', label: 'Behind the Scenes' },
    { id: 'charts', step: '04', label: 'Understand Results' },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="how-it-works-title"
      onClick={onClose}
      style={{
        backgroundColor: 'rgba(31, 30, 28, 0.65)',
        backdropFilter: 'blur(2px)',
      }}
    >
      <div
        className="w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={e => e.stopPropagation()}
        style={{
          backgroundColor: 'var(--color-bg-card, #FFFDF9)',
          border: '2.5px solid var(--color-secondary, #3D3A35)',
          borderRadius: 'var(--radius-lg, 8px)',
          boxShadow: '8px 8px 0px var(--color-primary, #DF633A)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-4 border-b-2"
          style={{
            backgroundColor: 'var(--color-bg, #FAF4E8)',
            borderColor: 'var(--color-border, #E5D8C0)',
          }}
        >
          <div className="flex items-center gap-3">
            <GridQuestionLogo size={36} className="shrink-0" />
            <div>
              <span className="font-mono text-xs uppercase tracking-widest text-muted block">
                A Simple Guide
              </span>
              <h2
                id="how-it-works-title"
                className="font-bold text-lg sm:text-xl text-secondary leading-tight"
              >
                Inside the What-If Machine
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="btn-secondary font-mono text-sm px-3 py-1.5 cursor-pointer"
          >
            ESC ✕
          </button>
        </div>

        {/* Tabs */}
        <div
          className="grid grid-cols-2 sm:grid-cols-4 border-b-2"
          role="tablist"
          style={{
            backgroundColor: 'var(--color-bg-hover, #F5ECD8)',
            borderColor: 'var(--color-border, #E5D8C0)',
          }}
        >
          {tabs.map(tab => {
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className="px-3 py-3 text-left sm:text-center font-mono text-xs sm:text-sm transition-colors cursor-pointer border-b-2 sm:border-b-0 sm:border-r last:border-r-0"
                style={{
                  backgroundColor: isActive
                    ? 'var(--color-bg-card, #FFFDF9)'
                    : 'transparent',
                  borderColor: 'var(--color-border, #E5D8C0)',
                  color: isActive
                    ? 'var(--color-primary, #DF633A)'
                    : 'var(--color-secondary, #3D3A35)',
                  fontWeight: isActive ? 700 : 500,
                }}
              >
                <span className="opacity-60 mr-1.5">{tab.step}.</span>
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Content */}
        <div className="p-5 sm:p-7 overflow-y-auto space-y-6 text-secondary leading-relaxed">

          {/* TAB 1: HOW IT WORKS */}
          {activeTab === 'overview' && (
            <>
              <div
                className="p-4 rounded"
                style={{
                  backgroundColor: 'var(--color-primary-light, #FDF3ED)',
                  border: '1.5px solid var(--color-primary, #DF633A)',
                }}
              >
                <h3 className="font-bold text-base mb-2">
                  What exactly does this app do?
                </h3>
                <p className="text-sm">
                  Ever wondered what would have happened if a player hadn't
                  dropped that catch? Or if a batter had hit a six instead of
                  getting out?
                </p>
                <p className="text-sm mt-2">
                  This app lets you change moments from real IPL matches and
                  see how things might have turned out differently. Think of
                  it as going back in time and changing one decision!
                </p>
              </div>

              <div className="space-y-3">
                <h3 className="font-mono text-xs uppercase tracking-wider text-primary font-bold">
                  How does it work?
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="card p-4">
                    <div className="font-mono text-xs font-bold text-primary mb-2">
                      STEP 1 · GO BACK IN TIME
                    </div>
                    <h4 className="font-bold mb-1">Replay the real match</h4>
                    <p className="text-sm">
                      First, the app remembers everything that actually
                      happened before the moment you want to change.
                      The score, wickets, players and overs all stay exactly
                      the same.
                    </p>
                  </div>

                  <div className="card p-4">
                    <div className="font-mono text-xs font-bold text-primary mb-2">
                      STEP 2 · CHANGE SOMETHING
                    </div>
                    <h4 className="font-bold mb-1">Create your own version</h4>
                    <p className="text-sm">
                      Now you can change a ball, save a batter from getting
                      out, add a wicket or replace a player. Everything
                      after that moment follows your changes.
                    </p>
                  </div>

                  <div className="card p-4">
                    <div className="font-mono text-xs font-bold text-primary mb-2">
                      STEP 3 · PLAY IT AGAIN
                    </div>
                    <h4 className="font-bold mb-1">Run 10,000 simulations</h4>
                    <p className="text-sm">
                      The app plays out the rest of the match 10,000 times:
                      5,000 times with the original events and 5,000 times
                      with your changes. Each game can have a different
                      outcome, just like real cricket!
                    </p>
                  </div>

                  <div className="card p-4">
                    <div className="font-mono text-xs font-bold text-primary mb-2">
                      STEP 4 · COMPARE THE RESULTS
                    </div>
                    <h4 className="font-bold mb-1">See what changed</h4>
                    <p className="text-sm">
                      Finally, the app compares both versions and tells you
                      whether your change helped or hurt the chasing team's
                      chances of winning.
                    </p>
                  </div>
                </div>
              </div>

              <div className="card p-4" style={{ backgroundColor: 'var(--color-bg, #FAF4E8)' }}>
                <h4 className="font-bold mb-2">Why play the match 10,000 times?</h4>
                <p className="text-sm">
                  Because cricket is unpredictable! A batter might hit a six
                  in one game and get caught in another. Running the match
                  thousands of times helps us understand the overall chances
                  of winning instead of relying on just one lucky or unlucky
                  result.
                </p>
                <p className="text-sm mt-2 font-semibold">
                  In short: We don't predict exactly what will happen.
                  We calculate what is most likely to happen.
                </p>
              </div>
            </>
          )}

          {/* TAB 2: MAKE CHANGES */}
          {activeTab === 'edits' && (
            <>
              <p className="text-sm">
                Click on any ball in the match timeline or open the player
                replacement option. You can make one change or combine
                multiple changes to create your dream alternate match.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="card-elevated p-4">
                  <span className="badge badge-primary font-mono text-xs mb-2 inline-block">
                    CHANGE A BALL
                  </span>
                  <h3 className="font-bold text-base mb-1">What if that ball went differently?</h3>
                  <p className="text-sm">
                    Turn a dot ball into a six, a four into a single, or even
                    make a batter get out. You can also change a delivery
                    into a wide or no-ball.
                  </p>
                  <p className="text-sm mt-2 text-muted">
                    Example: What if Dhoni had hit a six instead of a single?
                  </p>
                </div>

                <div className="card-elevated p-4">
                  <span className="badge badge-success font-mono text-xs mb-2 inline-block">
                    SAVE A BATTER
                  </span>
                  <h3 className="font-bold text-base mb-1">What if that catch was dropped?</h3>
                  <p className="text-sm">
                    Give a dismissed batter another chance. They stay at the
                    crease instead of walking back to the dressing room.
                  </p>
                  <p className="text-sm mt-2 text-muted">
                    Example: What if Kohli survived that LBW decision?
                  </p>
                </div>

                <div className="card-elevated p-4">
                  <span className="badge badge-error font-mono text-xs mb-2 inline-block">
                    ADD A WICKET
                  </span>
                  <h3 className="font-bold text-base mb-1">What if another wicket fell?</h3>
                  <p className="text-sm">
                    Get a batter out on a ball they originally survived.
                    The next batter comes in, and the innings continues
                    unless the team loses all 10 wickets.
                  </p>
                </div>

                <div className="card-elevated p-4">
                  <span className="badge badge-warning font-mono text-xs mb-2 inline-block">
                    CHANGE A PLAYER
                  </span>
                  <h3 className="font-bold text-base mb-1">What if someone else played?</h3>
                  <p className="text-sm">
                    Replace a batter or bowler with another player. The app
                    uses the replacement player's past IPL performance to
                    work out how they might have performed.
                  </p>
                  <p className="text-sm mt-2 text-muted">
                    Example: What if Bumrah bowled instead of another bowler
                    in the final overs?
                  </p>
                </div>
              </div>

              <div className="card p-4" style={{ backgroundColor: 'var(--color-bg, #FAF4E8)' }}>
                <h4 className="font-bold mb-2">
                  Don't worry, cricket rules still apply!
                </h4>
                <p className="text-sm mb-2">
                  The app understands the basic rules of cricket and follows
                  them automatically:
                </p>
                <ul className="text-sm list-disc pl-5 space-y-2">
                  <li>
                    <strong>Changing ends:</strong> Batters switch ends after
                    an odd number of runs and at the end of an over.
                  </li>
                  <li>
                    <strong>Bowling rules:</strong> A bowler cannot bowl
                    consecutive overs or more than 4 overs in an IPL innings.
                  </li>
                  <li>
                    <strong>Wide and no-ball:</strong> These give the batting
                    team an extra run without using up a legal delivery.
                    A no-ball also gives the batter a Free Hit next.
                  </li>
                  <li>
                    <strong>Match ends:</strong> The simulation stops when
                    the team wins, loses all 10 wickets or runs out of overs.
                  </li>
                </ul>
              </div>
            </>
          )}

          {/* TAB 3: BEHIND THE SCENES */}
          {activeTab === 'math' && (
            <>
              <div
                className="p-4 rounded"
                style={{
                  backgroundColor: 'var(--color-primary-light, #FDF3ED)',
                  border: '1.5px solid var(--color-primary, #DF633A)',
                }}
              >
                <h3 className="font-bold mb-2">
                  So, how does the app know what might happen next?
                </h3>
                <p className="text-sm">
                  It doesn't just pick random numbers! It looks at how players
                  have actually performed in the IPL, considers the match
                  situation and uses that information to create realistic
                  possible outcomes.
                </p>
              </div>

              <div className="space-y-3">
                <div className="card p-4">
                  <h3 className="font-bold text-base mb-2">
                    1. It only looks at past performance
                  </h3>
                  <p className="text-sm">
                    Imagine we're recreating a match from 2016. The app only
                    looks at player performances from 2008 to 2015.
                    It doesn't use anything that happened after 2016.
                  </p>
                  <p className="text-sm mt-2 text-muted">
                    Why? Because we shouldn't know the future when recreating
                    the past!
                  </p>
                </div>

                <div className="card p-4">
                  <h3 className="font-bold text-base mb-2">
                    2. It doesn't judge players on too few balls
                  </h3>
                  <p className="text-sm">
                    Imagine a batter hits two sixes in just five balls.
                    Does that mean they'll hit sixes almost every time?
                    Of course not!
                  </p>
                  <p className="text-sm mt-2">
                    So the app balances a player's personal record with the
                    average IPL performance. This prevents a few lucky balls
                    from making someone look unrealistically good or bad.
                  </p>
                </div>

                <div className="card p-4">
                  <h3 className="font-bold text-base mb-2">
                    3. It considers who's batting and who's bowling
                  </h3>
                  <p className="text-sm">
                    A great batter facing a great bowler is very different
                    from facing an inexperienced bowler. The app considers
                    both players' records before deciding what might happen.
                  </p>
                  <p className="text-sm mt-2">
                    It also understands the difference between the Powerplay,
                    middle overs and death overs.
                  </p>
                </div>

                <div className="card p-4">
                  <h3 className="font-bold text-base mb-2">
                    4. It understands match pressure
                  </h3>
                  <p className="text-sm">
                    Chasing 60 runs in 10 overs is very different from chasing
                    60 runs in the final 3 overs!
                  </p>
                  <p className="text-sm mt-2">
                    The app considers the required run rate, wickets remaining
                    and overs left. When the pressure increases, the chances
                    of taking risks and hitting boundaries can change too.
                  </p>
                </div>

                <div className="card p-4">
                  <h3 className="font-bold text-base mb-2">
                    5. Both versions get a fair comparison
                  </h3>
                  <p className="text-sm">
                    Imagine testing two players in exactly the same weather
                    and pitch conditions. That makes the comparison fairer.
                  </p>
                  <p className="text-sm mt-2">
                    The app uses the same random events for both the original
                    match and your edited match. This helps us understand
                    whether your change actually made a difference, rather
                    than just getting lucky.
                  </p>
                </div>
              </div>

              <div className="card p-4" style={{ backgroundColor: 'var(--color-bg, #FAF4E8)' }}>
                <h4 className="font-bold mb-1">The important thing to remember</h4>
                <p className="text-sm">
                  The app is not guessing the future or claiming to know
                  exactly what a player would have done. It's using real
                  historical IPL data to calculate thousands of possible
                  outcomes.
                </p>
              </div>
            </>
          )}

          {/* TAB 4: UNDERSTAND RESULTS */}
          {activeTab === 'charts' && (
            <>
              <div
                className="p-4 rounded"
                style={{
                  backgroundColor: 'var(--color-primary-light, #FDF3ED)',
                  border: '1.5px solid var(--color-primary, #DF633A)',
                }}
              >
                <h3 className="font-bold mb-2">
                  You've run the simulation. Now what?
                </h3>
                <p className="text-sm">
                  The results show how the original match compares with your
                  alternate version. Here's how to understand everything
                  without needing a statistics degree!
                </p>
              </div>

              <div className="space-y-3">
                <div className="card p-4">
                  <h3 className="font-bold text-base text-primary mb-2">
                    1. Win Probability
                  </h3>
                  <p className="text-sm">
                    This tells you how often the chasing team won out of
                    5,000 attempts.
                  </p>
                  <div className="mt-3 p-3 rounded" style={{ backgroundColor: 'var(--color-bg, #FAF4E8)' }}>
                    <p className="text-sm font-mono font-bold">Example:</p>
                    <p className="text-sm">Original match: 40% chance of winning</p>
                    <p className="text-sm">Your version: 60% chance of winning</p>
                    <p className="text-sm font-semibold mt-2">
                      Your change improved the team's chances by 20 percentage
                      points!
                    </p>
                  </div>
                </div>

                <div className="card p-4">
                  <h3 className="font-bold text-base text-primary mb-2">
                    2. Net Win Probability Change
                  </h3>
                  <p className="text-sm">
                    This is simply the difference between the two win
                    probabilities.
                  </p>
                  <ul className="text-sm list-disc pl-5 mt-2 space-y-1">
                    <li>Positive number = Your change helped.</li>
                    <li>Negative number = Your change hurt.</li>
                    <li>Close to zero = Your change made little difference.</li>
                  </ul>
                </div>

                <div className="card p-4">
                  <h3 className="font-bold text-base text-primary mb-2">
                    3. Confidence Interval & P-Value
                  </h3>
                  <p className="text-sm">
                    These help us understand whether the change is likely
                    meaningful or could just be random luck.
                  </p>
                  <p className="text-sm mt-2">
                    Think of it this way: if the result changes by just 1%,
                    that might be normal variation. But if the improvement is
                    large and consistent, we have stronger evidence that
                    your change mattered.
                  </p>
                  <p className="text-sm mt-2 text-muted">
                    A 95% confidence interval gives a range of uncertainty.
                    A p-value below 0.05 is commonly treated as evidence
                    that the observed difference is statistically meaningful.
                  </p>
                </div>

                <div className="card p-4">
                  <h3 className="font-bold text-base text-primary mb-2">
                    4. Final Score & Match Outcomes
                  </h3>
                  <p className="text-sm">
                    See the different ways your alternate match could end:
                  </p>
                  <ul className="text-sm list-disc pl-5 mt-2 space-y-1">
                    <li>How many runs teams scored.</li>
                    <li>How many wickets they had left when they won.</li>
                    <li>How many runs they lost by.</li>
                  </ul>
                  <p className="text-sm mt-2">
                    This helps you understand not just who won, but how
                    comfortably they won or lost.
                  </p>
                </div>

                <div className="card p-4">
                  <h3 className="font-bold text-base text-primary mb-2">
                    5. Sample Match Timelines
                  </h3>
                  <p className="text-sm">
                    These graphs show 40 examples of how different simulated
                    chases played out, ball by ball.
                  </p>
                  <p className="text-sm mt-2">
                    The horizontal line represents the target. You can see
                    which teams reached it early and which ones struggled
                    along the way.
                  </p>
                </div>
              </div>

              <div className="card p-4" style={{ backgroundColor: 'var(--color-bg, #FAF4E8)' }}>
                <h4 className="font-bold mb-1">One last thing!</h4>
                <p className="text-sm">
                  These results are based on mathematical simulations, not
                  actual alternate match results. They show what could have
                  happened, not what definitely would have happened.
                </p>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex items-center justify-between px-5 py-3.5 border-t-2"
          style={{
            backgroundColor: 'var(--color-bg, #FAF4E8)',
            borderColor: 'var(--color-border, #E5D8C0)',
          }}
        >
          <span className="font-mono text-xs text-muted">
            10,000 Simulations · IPL Historical Data
          </span>

          <button
            type="button"
            onClick={onClose}
            className="btn-primary font-mono text-xs sm:text-sm px-5 py-2 cursor-pointer"
          >
            Got It — Back to App
          </button>
        </div>
      </div>
    </div>
  );
}
