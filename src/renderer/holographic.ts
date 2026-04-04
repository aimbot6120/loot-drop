/**
 * Holographic Treatment — CARD_VISUAL_SPEC §Holographic
 * Applies rainbow gradient overlay and enhanced glow.
 * No diagonal shimmer band (removed — was too visually distracting).
 */

export function applyHolographicOverlay(svg: string, accentColor: string): string {
  const holographicDefs = `
      <linearGradient id="holo-rainbow" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#ff0000" stop-opacity="0.10"/>
        <stop offset="17%" stop-color="#ff8800" stop-opacity="0.10"/>
        <stop offset="33%" stop-color="#ffff00" stop-opacity="0.10"/>
        <stop offset="50%" stop-color="#00ff00" stop-opacity="0.10"/>
        <stop offset="67%" stop-color="#0088ff" stop-opacity="0.10"/>
        <stop offset="83%" stop-color="#8800ff" stop-opacity="0.10"/>
        <stop offset="100%" stop-color="#ff0088" stop-opacity="0.10"/>
      </linearGradient>
      <filter id="holo-glow">
        <feGaussianBlur in="SourceAlpha" stdDeviation="40" result="bigBlur"/>
        <feFlood flood-color="${accentColor}" flood-opacity="0.6" result="glowColor"/>
        <feComposite in="glowColor" in2="bigBlur" operator="in" result="glow"/>
        <feMerge>
          <feMergeNode in="glow"/>
          <feMergeNode in="SourceGraphic"/>
        </feMerge>
      </filter>
  `;

  const holographicOverlay = `
    <rect x="0" y="0" width="650" height="1050" rx="24"
          fill="url(#holo-rainbow)" style="mix-blend-mode: color;"/>
  `;

  // Inject defs into existing <defs> block
  let result = svg.replace(/<defs>/, `<defs>${holographicDefs}`);

  // Inject overlay before closing </svg>
  result = result.replace('</svg>', `${holographicOverlay}</svg>`);

  // Replace rarity badge text with "Holographic"
  result = result.replace(
    /(<text[^>]*id="rarity-badge"[^>]*>)[^<]*/,
    '$1Holographic',
  );

  return result;
}
