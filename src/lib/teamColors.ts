// IPL Team Colors for theming
// Colors sourced from official IPL team branding

export const TEAM_COLORS: Record<string, { primary: string; secondary: string; light: string; dark: string }> = {
  'Chennai Super Kings': {
    primary: '#F37021',    // Yellow/Orange
    secondary: '#FFB81C',  // Gold
    light: '#FFF3E0',
    dark: '#E65C00',
  },
  'Mumbai Indians': {
    primary: '#004BA0',    // Blue
    secondary: '#D1AB3E',  // Gold
    light: '#E3F2FD',
    dark: '#003087',
  },
  'Royal Challengers Bangalore': {
    primary: '#EC1C24',    // Red
    secondary: '#000000',  // Black
    light: '#FFEBEE',
    dark: '#C62828',
  },
  'Kolkata Knight Riders': {
    primary: '#3A225D',    // Purple
    secondary: '#D4A017',  // Gold
    light: '#F3E5F5',
    dark: '#2D1B4E',
  },
  'Delhi Capitals': {
    primary: '#17449B',    // Blue
    secondary: '#D91E2D',  // Red
    light: '#E8F0FE',
    dark: '#0D2B7A',
  },
  'Punjab Kings': {
    primary: '#ED1B24',    // Red
    secondary: '#FFFFFF',  // White
    light: '#FFEBEE',
    dark: '#C62828',
  },
  'Rajasthan Royals': {
    primary: '#EA1A80',    // Pink
    secondary: '#0D1B2A',  // Navy
    light: '#FCE4EC',
    dark: '#C2185B',
  },
  'Sunrisers Hyderabad': {
    primary: '#F26522',    // Orange
    secondary: '#000000',  // Black
    light: '#FFF3E0',
    dark: '#E65C00',
  },
  'Gujarat Titans': {
    primary: '#1C1C1C',    // Dark Grey/Black
    secondary: '#A7D9F5',  // Light Blue
    light: '#F5F5F5',
    dark: '#000000',
  },
  'Lucknow Super Giants': {
    primary: '#00A3E0',    // Sky Blue
    secondary: '#FFFFFF',  // White
    light: '#E1F5FE',
    dark: '#0077B6',
  },
  // Legacy/old team names
  'Deccan Chargers': {
    primary: '#006EAA',    // Blue
    secondary: '#FFD700',  // Gold
    light: '#E3F2FD',
    dark: '#004C80',
  },
  'Kochi Tuskers Kerala': {
    primary: '#007A33',    // Green
    secondary: '#FFB81C',  // Gold
    light: '#E8F5E9',
    dark: '#005522',
  },
  'Pune Warriors': {
    primary: '#00A859',    // Green
    secondary: '#FFFFFF',  // White
    light: '#E8F5E9',
    dark: '#007A3D',
  },
  'Rising Pune Supergiant': {
    primary: '#004B87',    // Blue
    secondary: '#FFFFFF',  // White
    light: '#E3F2FD',
    dark: '#003065',
  },
  'Gujarat Lions': {
    primary: '#FF6F00',    // Orange
    secondary: '#000000',  // Black
    light: '#FFF3E0',
    dark: '#E65100',
  },
};

// Get team colors with fallback
export function getTeamColors(teamName: string) {
  return TEAM_COLORS[teamName] || {
    primary: '#6366f1',    // Default indigo
    secondary: '#f59e0b',  // Default amber
    light: '#EEF2FF',
    dark: '#4F46E5',
  };
}

// Generate CSS variables for a match
export function generateTeamCSSVars(team1: string, team2: string) {
  const t1 = getTeamColors(team1);
  const t2 = getTeamColors(team2);

  return {
    '--team1-primary': t1.primary,
    '--team1-secondary': t1.secondary,
    '--team1-light': t1.light,
    '--team1-dark': t1.dark,
    '--team2-primary': t2.primary,
    '--team2-secondary': t2.secondary,
    '--team2-light': t2.light,
    '--team2-dark': t2.dark,
  };
}