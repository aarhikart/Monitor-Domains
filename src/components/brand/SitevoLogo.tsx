import React from "react";

interface SitevoLogoProps {
  variant?: "full" | "icon" | "splash";
  size?: "sm" | "md" | "lg";
  showTagline?: boolean;
  className?: string;
}

export function SitevoLogo({
  variant = "full",
  size = "md",
  showTagline = false,
  className = "",
}: SitevoLogoProps) {
  const iconDimensions =
    size === "sm" ? 36 : size === "lg" ? 68 : 48;

  const MarkSvg = (
    <svg
      width={iconDimensions}
      height={iconDimensions}
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="shrink-0 drop-shadow-sm"
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="sitevoGrad"
          x1="10"
          y1="8"
          x2="110"
          y2="114"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#8962FF" />
          <stop offset="55%" stopColor="#6332EB" />
          <stop offset="100%" stopColor="#3F199E" />
        </linearGradient>
        <linearGradient
          id="sitevoPetal"
          x1="60"
          y1="24"
          x2="60"
          y2="96"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#E8DEFF" />
        </linearGradient>
      </defs>
      {variant !== "splash" && (
        <rect width="120" height="120" rx="28" fill="url(#sitevoGrad)" />
      )}
      <circle
        cx="60"
        cy="60"
        r="34"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth="3.5"
      />
      <path
        d="M60 25C71.5 36 76 48.5 76 60C76 72.5 68.8 83.5 60 91C51.2 83.5 44 72.5 44 60C44 48.5 48.5 36 60 25Z"
        fill="url(#sitevoPetal)"
      />
      <path
        d="M32 49C41.5 52 48.5 60 50.5 70C52 77 50 84 45.5 89C37 82 31.5 71 31.5 59C31.5 55.4 31.8 52 32 49Z"
        fill="rgba(255,255,255,0.68)"
      />
      <path
        d="M88 49C78.5 52 71.5 60 69.5 70C68 77 70 84 74.5 89C83 82 88.5 71 88.5 59C88.5 55.4 88.2 52 88 49Z"
        fill="rgba(255,255,255,0.68)"
      />
      <circle
        cx="60"
        cy="58"
        r="6.5"
        fill={variant === "splash" ? "#4B22B8" : "#6332EB"}
      />
    </svg>
  );

  if (variant === "icon") {
    return <span className={`inline-flex items-center ${className}`}>{MarkSvg}</span>;
  }

  if (variant === "splash") {
    return (
      <div className={`flex flex-col items-center text-center ${className}`}>
        {MarkSvg}
        <span className="mt-3 text-3xl font-extrabold tracking-tight text-white">
          Sitevo
        </span>
        {showTagline && (
          <p className="mt-1.5 text-sm font-medium text-white/80">
            Monitor Domains. Stay Online.
          </p>
        )}
      </div>
    );
  }

  const textSize =
    size === "sm" ? "text-xl" : size === "lg" ? "text-3xl" : "text-2xl";

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      {MarkSvg}
      <div className="flex flex-col">
        <span
          className={`${textSize} font-extrabold tracking-tight text-[#1B1630] leading-none`}
        >
          Sitevo
        </span>
        {showTagline && (
          <span className="text-xs font-medium text-[#7D7993] mt-1">
            Monitor Domains. Stay Online.
          </span>
        )}
      </div>
    </div>
  );
}
