import type { StampPalette } from './stories';

function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function buildIllustration(palette: StampPalette): string {
  switch (palette) {
    case 'alpine':
      return `
        <rect x="14" y="14" width="92" height="106" fill="#C7D7DF"/>
        <circle cx="82" cy="38" r="14" fill="#D95D39"/>
        <path d="M14 92 L38 56 L58 80 L76 48 L106 86 L106 120 L14 120 Z" fill="#46697F"/>
        <path d="M14 92 L38 56 L46 66 L36 74 L28 94 Z" fill="#EEF2F3" opacity="0.85"/>
        <path d="M62 72 L76 48 L88 64 L78 72 L72 68 Z" fill="#EEF2F3" opacity="0.85"/>
        <path d="M14 102 C36 86, 62 94, 106 88 L106 120 L14 120 Z" fill="#5D734C"/>
        <path d="M40 120 C52 104, 68 96, 86 90" stroke="#D9C5A0" stroke-width="3" fill="none" stroke-linecap="round"/>
      `;
    case 'terracotta':
      return `
        <rect x="14" y="14" width="92" height="106" fill="#2E74A6"/>
        <path d="M14 68 C42 48, 72 44, 106 50 L106 120 L14 120 Z" fill="#DF9C4A"/>
        <path d="M52 46 L106 50 L106 120 L52 120 Z" fill="#C57D2D"/>
        <circle cx="78" cy="78" r="15" fill="#2E74A6"/>
        <circle cx="76" cy="76" r="13" fill="none" stroke="#8C531D" stroke-width="3" opacity="0.45"/>
        <path d="M14 92 C32 84, 48 88, 60 120 L14 120 Z" fill="#A96025" opacity="0.35"/>
      `;
    case 'coastal':
      return `
        <rect x="14" y="14" width="92" height="106" fill="#8AB8CE"/>
        <rect x="14" y="66" width="92" height="54" fill="#1E6B8A"/>
        <path d="M14 78 Q38 72 62 78 T106 76" stroke="#C8E6F0" stroke-width="2" fill="none" opacity="0.65"/>
        <path d="M14 48 C34 40, 56 44, 68 74 L68 120 L14 120 Z" fill="#6F7A63"/>
        <rect x="26" y="42" width="18" height="22" fill="#D98B6A"/>
        <rect x="44" y="48" width="14" height="18" fill="#E6C28F"/>
        <path d="M24 42 L35 34 L46 42 Z" fill="#9E4A36"/>
        <circle cx="88" cy="34" r="10" fill="#F2D7A1"/>
      `;
    case 'ceramic':
      return `
        <rect x="14" y="14" width="92" height="106" fill="#E6DDD0"/>
        <rect x="14" y="88" width="92" height="32" fill="#7D5E45"/>
        <path d="M40 36 L80 36 L76 48 C88 60, 88 84, 72 94 L48 94 C32 84, 32 60, 44 48 Z" fill="#B86B43"/>
        <path d="M44 48 C60 54, 70 50, 76 48" stroke="#6E3A20" stroke-width="2" fill="none" opacity="0.45"/>
        <path d="M40 62 C56 68, 72 66, 82 62" stroke="#E0A57F" stroke-width="2" fill="none" opacity="0.6"/>
        <path d="M42 76 C56 80, 70 78, 78 75" stroke="#6E3A20" stroke-width="1.8" fill="none" opacity="0.38"/>
        <ellipse cx="60" cy="36" rx="20" ry="4" fill="#6E3A20"/>
      `;
    case 'gallery':
      return `
        <rect x="14" y="14" width="92" height="106" fill="#EDEAE3"/>
        <rect x="24" y="24" width="72" height="68" fill="#C94E2D"/>
        <rect x="28" y="30" width="64" height="28" fill="#E09438"/>
        <rect x="28" y="62" width="64" height="24" fill="#8C2A1E"/>
        <rect x="14" y="96" width="92" height="24" fill="#CFCAC0"/>
        <circle cx="80" cy="76" r="5" fill="#18181B"/>
        <path d="M74 82 L86 82 L88 106 L72 106 Z" fill="#18181B"/>
      `;
    case 'camera':
      return `
        <rect x="14" y="14" width="92" height="106" fill="#D5CEC2"/>
        <rect x="14" y="84" width="92" height="36" fill="#5B4433"/>
        <rect x="24" y="48" width="72" height="44" rx="5" fill="#232326"/>
        <rect x="24" y="42" width="72" height="14" rx="3" fill="#BFC2C7"/>
        <path d="M48 42 L53 33 L67 33 L72 42 Z" fill="#BFC2C7"/>
        <circle cx="60" cy="70" r="17" fill="#D4D6DA"/>
        <circle cx="60" cy="70" r="12" fill="#18181B"/>
        <circle cx="60" cy="70" r="6" fill="#45647B"/>
        <circle cx="57" cy="67" r="2.2" fill="#FFFFFF" opacity="0.75"/>
      `;
    case 'morning':
      return `
        <rect x="14" y="14" width="92" height="106" fill="#EFE7DA"/>
        <path d="M14 14 L52 14 L14 68 Z" fill="#D5C6B0" opacity="0.65"/>
        <circle cx="60" cy="56" r="22" fill="#FDFDFC" stroke="#C9BFA8" stroke-width="2"/>
        <circle cx="60" cy="56" r="14" fill="#4B3626"/>
        <path d="M76 52 C84 52, 84 62, 76 62" stroke="#FDFDFC" stroke-width="3.5" fill="none"/>
        <path d="M28 96 C38 78, 76 78, 90 96 C78 106, 40 106, 28 96 Z" fill="#C98A42"/>
        <path d="M46 84 L50 102 M68 84 L66 102" stroke="#9B6328" stroke-width="2" opacity="0.65"/>
      `;
    case 'listening':
      return `
        <rect x="14" y="14" width="92" height="106" fill="#E9E4D8"/>
        <rect x="14" y="88" width="92" height="32" fill="#9E7952"/>
        <circle cx="60" cy="58" r="28" fill="#18181B"/>
        <circle cx="60" cy="58" r="21" fill="none" stroke="#3F3F46" stroke-width="1"/>
        <circle cx="60" cy="58" r="15" fill="none" stroke="#3F3F46" stroke-width="1"/>
        <circle cx="60" cy="58" r="9.5" fill="#C5543E"/>
        <circle cx="60" cy="58" r="2.2" fill="#FCF8F0"/>
        <path d="M88 28 L94 34 L72 62" stroke="#C9A25B" stroke-width="2.5" stroke-linecap="round" fill="none"/>
      `;
    case 'botanical':
    default:
      return `
        <rect x="14" y="14" width="92" height="106" fill="#E5E8E0"/>
        <circle cx="62" cy="44" r="18" fill="#D47451" opacity="0.88"/>
        <path d="M60 118 L60 40" stroke="#3C5740" stroke-width="3" stroke-linecap="round"/>
        <path d="M60 94 C40 90, 30 78, 34 66 C48 68, 58 80, 60 94 Z" fill="#516E52"/>
        <path d="M60 80 C80 76, 90 64, 86 52 C72 54, 62 66, 60 80 Z" fill="#3F5C42"/>
        <path d="M60 66 C42 60, 36 48, 42 38 C54 42, 60 52, 60 66 Z" fill="#688463"/>
      `;
  }
}

export function buildStampSvg(label: string, palette: StampPalette): string {
  const safeLabel = escapeXml(label.toUpperCase().slice(0, 14));
  const art = buildIllustration(palette);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 150" width="120" height="150">
  <defs>
    <mask id="perf-${palette}">
      <rect x="0" y="0" width="120" height="150" fill="white"/>
      <circle cx="0" cy="0" r="4" fill="black"/>
      <circle cx="15" cy="0" r="4" fill="black"/>
      <circle cx="30" cy="0" r="4" fill="black"/>
      <circle cx="45" cy="0" r="4" fill="black"/>
      <circle cx="60" cy="0" r="4" fill="black"/>
      <circle cx="75" cy="0" r="4" fill="black"/>
      <circle cx="90" cy="0" r="4" fill="black"/>
      <circle cx="105" cy="0" r="4" fill="black"/>
      <circle cx="120" cy="0" r="4" fill="black"/>
      <circle cx="0" cy="150" r="4" fill="black"/>
      <circle cx="15" cy="150" r="4" fill="black"/>
      <circle cx="30" cy="150" r="4" fill="black"/>
      <circle cx="45" cy="150" r="4" fill="black"/>
      <circle cx="60" cy="150" r="4" fill="black"/>
      <circle cx="75" cy="150" r="4" fill="black"/>
      <circle cx="90" cy="150" r="4" fill="black"/>
      <circle cx="105" cy="150" r="4" fill="black"/>
      <circle cx="120" cy="150" r="4" fill="black"/>
      <circle cx="0" cy="15" r="4" fill="black"/>
      <circle cx="0" cy="30" r="4" fill="black"/>
      <circle cx="0" cy="45" r="4" fill="black"/>
      <circle cx="0" cy="60" r="4" fill="black"/>
      <circle cx="0" cy="75" r="4" fill="black"/>
      <circle cx="0" cy="90" r="4" fill="black"/>
      <circle cx="0" cy="105" r="4" fill="black"/>
      <circle cx="0" cy="120" r="4" fill="black"/>
      <circle cx="0" cy="135" r="4" fill="black"/>
      <circle cx="120" cy="15" r="4" fill="black"/>
      <circle cx="120" cy="30" r="4" fill="black"/>
      <circle cx="120" cy="45" r="4" fill="black"/>
      <circle cx="120" cy="60" r="4" fill="black"/>
      <circle cx="120" cy="75" r="4" fill="black"/>
      <circle cx="120" cy="90" r="4" fill="black"/>
      <circle cx="120" cy="105" r="4" fill="black"/>
      <circle cx="120" cy="120" r="4" fill="black"/>
      <circle cx="120" cy="135" r="4" fill="black"/>
    </mask>
    <clipPath id="art-${palette}">
      <rect x="14" y="14" width="92" height="106" rx="1"/>
    </clipPath>
  </defs>
  <rect x="0" y="0" width="120" height="150" fill="#FCF9F2" mask="url(#perf-${palette})"/>
  <g clip-path="url(#art-${palette})">
    ${art}
  </g>
  <rect x="14" y="14" width="92" height="106" fill="none" stroke="#18181B" stroke-width="0.6" opacity="0.18"/>
  <text x="60" y="136" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="8.5" font-weight="600" letter-spacing="1.4" fill="#1E2E42">${safeLabel}</text>
</svg>`;
}

export function buildPostmarkSvg(location = 'SARNE POST'): string {
  const safeCity = escapeXml(location.split(',')[0].trim().toUpperCase().slice(0, 12));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 180 86" width="180" height="86" fill="none">
  <g stroke="#27272A" stroke-opacity="0.72" stroke-linecap="round">
    <path d="M4 22 C18 14, 30 30, 44 22 C58 14, 70 30, 84 22" stroke-width="1.3"/>
    <path d="M4 34 C18 26, 30 42, 44 34 C58 26, 70 42, 84 34" stroke-width="1.3"/>
    <path d="M4 46 C18 38, 30 54, 44 46 C58 38, 70 54, 84 46" stroke-width="1.3"/>
    <path d="M4 58 C18 50, 30 66, 44 58 C58 50, 70 66, 84 58" stroke-width="1.3"/>
    <circle cx="122" cy="43" r="34" stroke-width="1.4"/>
    <circle cx="122" cy="43" r="24" stroke-width="1"/>
  </g>
  <text x="122" y="21" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="6.8" font-weight="600" letter-spacing="1.3" fill="#27272A" fill-opacity="0.8">SARNE</text>
  <text x="122" y="45" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="6.5" font-weight="600" letter-spacing="0.8" fill="#27272A" fill-opacity="0.8">${safeCity}</text>
  <text x="122" y="70" text-anchor="middle" font-family="Inter, system-ui, sans-serif" font-size="6.6" font-weight="600" letter-spacing="1.3" fill="#27272A" fill-opacity="0.8">POST</text>
</svg>`;
}

export function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
