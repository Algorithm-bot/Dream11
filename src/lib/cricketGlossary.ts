/**
 * Cricket terminology glossary for non-cricket fans.
 * Maps cricket jargon to plain English explanations.
 */

export interface GlossaryTerm {
  term: string;
  shortDefinition: string;
  longDefinition: string;
  aliases: string[]; // other terms that map to this definition
}

export const CRICKET_GLOSSARY: Record<string, GlossaryTerm> = {
  over: {
    term: 'Over',
    shortDefinition: 'A set of 6 legal deliveries (balls) bowled by the same bowler',
    longDefinition: 'In cricket, an "over" consists of 6 legal balls bowled by one bowler from one end of the pitch. After 6 balls, the bowler changes and bowling switches to the other end. A T20 match has 20 overs per team (120 balls total).',
    aliases: ['overs'],
  },
  ball: {
    term: 'Ball',
    shortDefinition: 'A single delivery bowled by the bowler to the batter',
    longDefinition: 'Each "ball" is one attempt by the bowler to dismiss the batter or restrict runs. 6 balls make 1 over. "Ball 3 of Over 5" means the 3rd delivery in the 5th set of 6.',
    aliases: ['delivery', 'deliveries'],
  },
  wicket: {
    term: 'Wicket / Dismissal',
    shortDefinition: 'When a batter gets out - the batting team loses one of their 10 wickets',
    longDefinition: 'A "wicket" falls when a batter is dismissed (gets out). Common ways: bowled (ball hits stumps), caught (fielder catches ball before it touches ground), LBW (leg before wicket), run out. Each team has 10 wickets - when all are lost, the innings ends.',
    aliases: ['wickets', 'dismissal', 'out', 'getting out'],
  },
  dotBall: {
    term: 'Dot Ball',
    shortDefinition: 'A ball where no runs are scored',
    longDefinition: 'A "dot ball" (shown as • in scorecards) is when the batter faces a legal delivery but scores zero runs. It\'s a good result for the bowling team. The name comes from the dot symbol used in traditional scorebooks.',
    aliases: ['dot', 'dot balls'],
  },
  boundary: {
    term: 'Boundary (Four/Six)',
    shortDefinition: 'Ball hits or crosses the boundary rope - 4 runs if it bounces first, 6 if it doesn\'t',
    longDefinition: 'When the batter hits the ball to the edge of the field: "Four" (4 runs) = ball bounces before crossing boundary rope. "Six" (6 runs) = ball crosses boundary on the full without bouncing. These are the biggest scoring shots.',
    aliases: ['four', 'six', 'boundaries'],
  },
  wide: {
    term: 'Wide',
    shortDefinition: 'Ball bowled too far from batter to reach - 1 run awarded, ball re-bowled',
    longDefinition: 'A "wide" is called when the bowler delivers the ball too far from the batter for them to reasonably hit it. The batting team gets 1 run automatically, and the ball must be bowled again (doesn\'t count toward the 6 balls in the over).',
    aliases: ['wides'],
  },
  noBall: {
    term: 'No-Ball',
    shortDefinition: 'Illegal delivery (e.g., overstepping crease) - 1 run + free hit next ball',
    longDefinition: 'A "no-ball" is an illegal delivery, most commonly when the bowler\'s front foot lands beyond the crease line. The batting team gets 1 run, the ball is re-bowled, AND the next ball is a "free hit" where the batter can only be out by run-out.',
    aliases: ['no-ball', 'noball', 'no balls'],
  },
  run: {
    term: 'Run',
    shortDefinition: 'Basic unit of scoring - batters run between the wickets',
    longDefinition: 'A "run" is scored when both batters successfully run to the opposite ends of the pitch after the ball is hit. 1, 2, or 3 runs are common from running; 4 or 6 are boundaries. The team with more runs wins.',
    aliases: ['runs', 'scoring'],
  },
  batter: {
    term: 'Batter / Batsman',
    shortDefinition: 'The player currently trying to hit the ball and score runs',
    longDefinition: 'The "batter" (traditionally "batsman") is the player holding the bat, trying to hit the ball and score runs. There are two batters on the field at once: the "striker" (facing the bowler) and "non-striker" (at the other end).',
    aliases: ['batsman', 'batsmen', 'striker', 'non-striker'],
  },
  bowler: {
    term: 'Bowler',
    shortDefinition: 'The player delivering the ball to the batter',
    longDefinition: 'The "bowler" runs in and delivers the ball toward the batter. Each bowler can bowl a maximum of 4 overs in T20. The bowling team rotates bowlers to create different challenges for batters.',
    aliases: ['bowling'],
  },
  innings: {
    term: 'Innings',
    shortDefinition: 'One team\'s turn to bat (or bowl) - ends when 10 wickets fall or 20 overs complete',
    longDefinition: 'An "innings" is one team\'s complete turn to bat. In T20, it lasts maximum 20 overs (120 balls) or until 10 wickets fall. The second innings is a "chase" - the batting team tries to score more runs than the first team.',
    aliases: ['inning'],
  },
  chase: {
    term: 'Run Chase / Second Innings',
    shortDefinition: 'Batting second, trying to exceed the target score set by the first team',
    longDefinition: 'When a team bats second, they have a "target" (runs needed to win). This is called a "chase" or "run chase". They must score the target runs within 20 overs and 10 wickets. The required run rate (RRR) shows how fast they need to score.',
    aliases: ['run chase', 'chasing', 'target'],
  },
  target: {
    term: 'Target',
    shortDefinition: 'Runs needed to win when batting second (first team\'s score + 1)',
    longDefinition: 'The "target" is the number of runs the chasing team needs to win. If Team A scores 180, Team B\'s target is 181. The current score vs target shows how the chase is progressing.',
    aliases: ['target score'],
  },
  runRate: {
    term: 'Run Rate (RR / CRR / RRR)',
    shortDefinition: 'Runs scored per over - CRR = current, RRR = required to win',
    longDefinition: 'Run rate measures scoring speed: CRR (Current Run Rate) = runs scored ÷ overs faced. RRR (Required Run Rate) = runs needed ÷ overs remaining. If RRR > CRR, the chase is getting harder.',
    aliases: ['rr', 'crr', 'rrr', 'current run rate', 'required run rate'],
  },
  powerplay: {
    term: 'Powerplay',
    shortDefinition: 'First 6 overs - only 2 fielders allowed outside inner circle',
    longDefinition: 'The "powerplay" is overs 1-6 where fielding restrictions apply (only 2 fielders allowed beyond the 30-yard circle). This makes it easier to score boundaries. Batters often attack aggressively during this phase.',
    aliases: ['powerplays'],
  },
  deathOvers: {
    term: 'Death Overs / Slog Overs',
    shortDefinition: 'Final overs (typically 16-20) - batters attack, bowlers use yorkers/slower balls',
    longDefinition: 'The "death overs" (usually overs 16-20) are the final phase where batters take maximum risks to score quickly. Bowlers respond with specialized deliveries like yorkers (aimed at feet) and slower balls. High-scoring, high-pressure phase.',
    aliases: ['death', 'slog overs', 'end overs'],
  },
  freeHit: {
    term: 'Free Hit',
    shortDefinition: 'After a no-ball - batter can only be out by run-out on next ball',
    longDefinition: 'A "free hit" is awarded after a no-ball. On the next delivery, the batter cannot be dismissed by most methods (caught, bowled, LBW, stumped) - only run-out is possible. This encourages aggressive hitting.',
    aliases: ['free-hit'],
  },
  lbw: {
    term: 'LBW (Leg Before Wicket)',
    shortDefinition: 'Batter out if ball hits leg in front of stumps and would have hit stumps',
    longDefinition: 'LBW is a dismissal where the ball hits the batter\'s leg (or body) in line with the stumps, and the umpire judges it would have gone on to hit the stumps. The batter cannot be out LBW if the ball pitched outside leg stump or hit bat first.',
    aliases: ['leg before wicket'],
  },
  yorker: {
    term: 'Yorker',
    shortDefinition: 'Ball aimed at batter\'s feet - very hard to hit, used in death overs',
    longDefinition: 'A "yorker" is a delivery pitched right at the batter\'s toes/crease, making it extremely difficult to hit. It\'s a key weapon for bowlers in the death overs because it prevents boundaries and often causes wickets.',
    aliases: [],
  },
};

/**
 * Get a glossary term by key (case-insensitive)
 */
export function getGlossaryTerm(key: string): GlossaryTerm | undefined {
  const normalized = key.toLowerCase();
  // Direct match
  if (CRICKET_GLOSSARY[normalized]) return CRICKET_GLOSSARY[normalized];
  // Check aliases
  for (const [, v] of Object.entries(CRICKET_GLOSSARY)) {
    if (v.aliases.some(a => a.toLowerCase() === normalized)) return v;
  }
  return undefined;
}

/**
 * Get all glossary terms for a glossary page
 */
export function getAllGlossaryTerms(): GlossaryTerm[] {
  return Object.values(CRICKET_GLOSSARY);
}

/**
 * Find terms mentioned in text and return them for tooltip annotation
 */
export function findGlossaryTermsInText(text: string): Array<{ term: string; match: string; index: number }> {
  const results: Array<{ term: string; match: string; index: number }> = [];

  for (const [key, value] of Object.entries(CRICKET_GLOSSARY)) {
    const termsToCheck = [key, ...value.aliases];
    for (const term of termsToCheck) {
      const regex = new RegExp(`\\b${term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi');
      let match;
      while ((match = regex.exec(text)) !== null) {
        results.push({ term: key, match: match[0], index: match.index });
      }
    }
  }

  // Sort by position in text
  return results.sort((a, b) => a.index - b.index);
}