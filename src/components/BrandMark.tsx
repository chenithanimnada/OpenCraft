type BrandMarkProps = { className?: string };

/**
 * OpenCraft circular mark.
 * A geometrically even ring with two clean, equal-width radial breaks.
 */
export function BrandMark({ className }: BrandMarkProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 48 48"
      role="img"
      aria-label="OpenCraft"
      xmlns="http://www.w3.org/2000/svg"
    >
      <circle
        cx="24"
        cy="24"
        r="15.25"
        fill="none"
        stroke="currentColor"
        strokeWidth="10.5"
      />
      <path
        d="M31.01 4.75L27.42 14.6M36.34 40.36L30.02 31.99"
        fill="none"
        stroke="var(--mark-cut, #f6f6f5)"
        strokeWidth="2.7"
        strokeLinecap="butt"
      />
    </svg>
  );
}
