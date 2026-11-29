export default function Brand() {
  return (
    <span className="nx-brand">
      <svg
        viewBox="0 0 32 32"
        width="30"
        height="30"
        fill="none"
        aria-hidden="true"
      >
        <path d="M5 26V6h6l10 14V6h6v20h-6L11 12v14H5Z" fill="url(#n)" />
        <defs>
          <linearGradient id="n" x1="5" y1="6" x2="28" y2="26">
            <stop stopColor="#a78bfa" />
            <stop offset=".6" stopColor="#8b5cf6" />
            <stop offset="1" stopColor="#22d3ee" />
          </linearGradient>
        </defs>
      </svg>
      NEXORA
      <span className="nx-brand-dot" />
    </span>
  );
}
