import type { SVGProps } from "react";

interface QuickContactCtaIconProps extends SVGProps<SVGSVGElement> {
  size?: number;
}

/**
 * Original vector icon depicting direct phone call + two-way quick tap interaction
 * (phone handset, bidirectional arrows, and tapping hand with concentric tap rings).
 */
export default function QuickContactCtaIcon({
  size = 28,
  className = "",
  ...props
}: QuickContactCtaIconProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 52"
      width={size}
      height={size}
      fill="none"
      aria-hidden="true"
      className={className}
      {...props}
    >
      {/* Left: Phone handset receiver */}
      <path
        d="M9.6 8.4c1.7-1.4 4.2-1.1 5.4.7l2.9 4.3c1.1 1.6.7 3.8-.9 5l-1.9 1.4c-.7.5-.9 1.4-.5 2.2 1.7 3.4 4.4 6.1 7.8 7.8.8.4 1.7.2 2.2-.5l1.4-1.9c1.2-1.6 3.4-2 5-.9l4.3 2.9c1.8 1.2 2.1 3.7.7 5.4l-1.9 2.2c-1.8 2.1-4.6 3-7.3 2.3-9.2-2.4-16.8-10-19.2-19.2-.7-2.7.2-5.5 2.3-7.3l2.2-1.9Z"
        fill="currentColor"
      />

      {/* Middle: Bidirectional arrows */}
      {/* Top arrow pointing right */}
      <path
        d="M22 11.5h7.8V8.8c0-.8.9-1.2 1.5-.7l4.9 4.1c.5.4.5 1.1 0 1.5l-4.9 4.1c-.6.5-1.5.1-1.5-.7v-2.7H22a1.4 1.4 0 0 1 0-2.9Z"
        fill="currentColor"
      />
      {/* Bottom arrow pointing left */}
      <path
        d="M36 22.5h-7.8v-2.7c0-.8-.9-1.2-1.5-.7l-4.9 4.1c-.5.4-.5 1.1 0 1.5l4.9 4.1c.6.5 1.5.1 1.5-.7v-2.7H36a1.4 1.4 0 0 0 0-2.9Z"
        fill="currentColor"
      />

      {/* Right: Concentric tap rings */}
      <path
        d="M42.8 24.4a8.2 8.2 0 1 1 10.4 0"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />
      <path
        d="M45.3 21.7a4.6 4.6 0 1 1 5.4 0"
        stroke="currentColor"
        strokeWidth="2.3"
        strokeLinecap="round"
      />

      {/* Right: Tapping hand */}
      <path
        d="M46.2 18.2a2 2 0 0 1 4 0v9.1l1.2-.5a2 2 0 0 1 2.7 1.8v1.1l.9-.3a1.9 1.9 0 0 1 2.5 1.8v1.2l.6-.2a1.8 1.8 0 0 1 2.4 1.7v5.4c0 2.5-.9 4.9-2.4 6.8l-.6.7H44.6l-3.7-7.1a2.2 2.2 0 0 1 3.7-2.3l1.6 2V18.2Z"
        fill="currentColor"
      />
      {/* Wrist cuff */}
      <rect x="44.2" y="47.2" width="13.4" height="3.6" rx="1.2" fill="currentColor" />
    </svg>
  );
}
