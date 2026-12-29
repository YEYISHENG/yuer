export function Hills() {
  return (
    <svg viewBox="0 0 360 130" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
      <circle cx="295" cy="59" r="29" fill="var(--chip-butter)" />
      <circle cx="295" cy="59" r="22" fill="var(--accent)" opacity=".28" />
      <path d="M0 115Q55 85 131 99T250 87T360 65V130H0Z" fill="var(--chip-sage)" />
      <path d="M0 110Q65 96 149 115T302 97T360 90V130H0Z" fill="var(--chip-sage-ink)" opacity=".23" />
      <path d="M0 122Q77 104 174 123T360 112V130H0Z" fill="var(--chip-sage-ink)" opacity=".36" />
      <g fill="none" stroke="var(--accent-ink)" strokeWidth="1.6" strokeLinecap="round">
        <path d="M232 40q7 -1 11 5q2 -7 10 -9M259 23q5 0 8 4q1 -5 7 -7" />
      </g>
    </svg>
  );
}
