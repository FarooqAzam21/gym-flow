interface GymFlowLogoProps {
  className?: string;
}

export function GymFlowLogo({ className = '' }: GymFlowLogoProps) {
  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 ${className}`}>
      <svg
        width="26"
        height="26"
        viewBox="0 0 28 28"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="26"
          height="26"
          rx="7"
          fill="#14161B"
          stroke="rgba(163, 230, 53, 0.35)"
          strokeWidth="1.25"
        />
        <path
          d="M7.5 14H10.5M17.5 14H20.5"
          stroke="#A3E635"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <rect x="9.5" y="9" width="2.5" height="10" rx="1" fill="#FAFAFA" />
        <rect x="16" y="9" width="2.5" height="10" rx="1" fill="#FAFAFA" />
        <path
          d="M12 14H16"
          stroke="#A3E635"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      <span className="font-display text-lg font-bold tracking-tight text-white">
        Gym<span className="text-[#A3E635]">Flow</span>
      </span>
    </span>
  );
}
