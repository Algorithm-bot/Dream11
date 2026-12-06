interface GridQuestionLogoProps {
  size?: number;
  className?: string;
}

export function GridQuestionLogo({ size = 64, className = '' }: GridQuestionLogoProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label="What-If Machine logo"
      className={className}
      style={{
        border: '2.5px solid #1F1E1C',
        borderRadius: '4px',
        backgroundColor: 'var(--color-primary, #DF633A)',
        boxShadow: '4px 4px 0px #1F1E1C',
      }}
    >
      {/* Subtle 4x4 grid lines inside the orange container */}
      <g stroke="#B54925" strokeWidth="1" opacity="0.45">
        <line x1="16" y1="0" x2="16" y2="64" />
        <line x1="32" y1="0" x2="32" y2="64" />
        <line x1="48" y1="0" x2="48" y2="64" />
        <line x1="0" y1="16" x2="64" y2="16" />
        <line x1="0" y1="32" x2="64" y2="32" />
        <line x1="0" y1="48" x2="64" y2="48" />
      </g>

      {/* Bulky black question mark */}
      <path
        d="M27.2 40.5V37.2C27.2 33.8 28.4 31.3 31.6 29.1C34.2 27.3 35.4 25.9 35.4 23.8C35.4 21.5 33.8 20.1 31.3 20.1C28.7 20.1 27.1 21.6 26.8 24.4H18.5C18.9 17.2 24.1 13 31.7 13C39.6 13 44.5 17.1 44.5 23.3C44.5 27.7 42.3 30.6 38.4 33.1C36.1 34.6 35.3 35.8 35.3 38.1V40.5H27.2ZM26.7 44.2H35.8V52.5H26.7V44.2Z"
        fill="#1F1E1C"
      />
    </svg>
  );
}