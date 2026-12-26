export function BrandLogo({ variant = 'sidebar' }: { variant?: 'login' | 'sidebar' }) {
  return (
    <span className={`rdh-logo rdh-logo--${variant}`} aria-label="Raja's Dosa House">
      <svg viewBox="0 0 430 108" fill="none" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">
        <text
          x="10"
          y="34"
          fill="#FDF8EE"
          fontFamily="'Dancing Script', Georgia, serif"
          fontWeight="700"
          fontStyle="italic"
          fontSize="38"
          letterSpacing="0.5"
          transform="rotate(-6 10 34)"
        >
          Raja’s
        </text>
        <text
          x="78"
          y="88"
          fill="#FDF8EE"
          fontFamily="'Plus Jakarta Sans', sans-serif"
          fontWeight="800"
          fontSize="52"
          letterSpacing="-1"
        >
          D
        </text>
        <g transform="translate(142 69)">
          <circle r="21" fill="#FDF8EE" />
          <circle r="14.5" fill="#E85D2A" />
          <circle cx="-4.8" cy="-2.2" r="2.1" fill="#FDF8EE" />
          <circle cx="4.8" cy="-2.2" r="2.1" fill="#FDF8EE" />
          <path d="M -6.2 4.2 Q 0 10.6 6.2 4.2" fill="none" stroke="#FDF8EE" strokeWidth="2.4" strokeLinecap="round" />
        </g>
        <text
          x="167"
          y="88"
          fill="#FDF8EE"
          fontFamily="'Plus Jakarta Sans', sans-serif"
          fontWeight="800"
          fontSize="52"
          letterSpacing="-1"
        >
          SA
        </text>
        <text
          x="249"
          y="88"
          fill="#F9C91C"
          fontFamily="'Plus Jakarta Sans', sans-serif"
          fontWeight="800"
          fontSize="50"
          letterSpacing="-1"
        >
          H
        </text>
        <g transform="translate(310 69)">
          <path d="M -20 -11 L 0 -30 L 20 -11" fill="none" stroke="#F9C91C" strokeWidth="6.5" strokeLinejoin="round" strokeLinecap="round" />
          <circle r="18.5" fill="#F9C91C" />
          <circle r="9" fill="#2A0D0D" />
          <path d="M -6 17 L -6 4 L 6 4 L 6 17" fill="none" stroke="#2A0D0D" strokeWidth="2.4" strokeLinejoin="round" />
          <rect x="-3.2" y="9" width="6.4" height="9.5" fill="#2A0D0D" rx="0.8" />
        </g>
        <text
          x="331"
          y="88"
          fill="#F9C91C"
          fontFamily="'Plus Jakarta Sans', sans-serif"
          fontWeight="800"
          fontSize="50"
          letterSpacing="-1"
        >
          USE
        </text>
      </svg>
    </span>
  );
}
