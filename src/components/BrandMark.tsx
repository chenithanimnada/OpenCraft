type BrandMarkProps = { className?: string };

/**
 * OpenCraft's original circular mark: a solid ring split by two narrow cuts.
 * The cut colour follows the surrounding paper/surface through --mark-cut.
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
      <path
        d="M24 3.5a20.5 20.5 0 1 0 0 41a20.5 20.5 0 1 0 0-41 M24 15.5a8.5 8.5 0 1 1 0 17a8.5 8.5 0 1 1 0-17"
        fill="currentColor"
        fillRule="evenodd"
      />
      <path
        d="M31 4.4L26.9 16.1M37.1 39.7L29.5 30.5"
        fill="none"
        stroke="var(--mark-cut, #fcf9f7)"
        strokeWidth="2.55"
        strokeLinecap="round"
      />
    </svg>
  );
}
