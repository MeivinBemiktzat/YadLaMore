import type { ToolId } from '@/lib/types';

/** Small drawings of what each tool actually produces. */
export function ToolArt({ tool }: { tool: ToolId }) {
  const ink = '#1c2a4a';
  const soft = '#9fb0cc';
  const common = { viewBox: '0 0 240 130', className: 'block h-auto w-full', 'aria-hidden': true } as const;
  const paper = <rect x="62" y="16" width="116" height="130" fill="#fff" stroke={ink} strokeWidth="2.5" />;
  switch (tool) {
    case 'worksheet':
      return (
        <svg {...common}>
          <rect width="240" height="130" fill="#ffdc4a" />
          <g transform="rotate(-4 120 80)">
            {paper}
            <path d="M94 32h52" stroke={ink} strokeWidth="6" strokeLinecap="round" />
            {[54, 78, 102].map((y, i) => (
              <g key={y}>
                <text x="164" y={y + 5} fontSize="15" fontWeight="700" fill={ink} textAnchor="middle">{i + 1}</text>
                <path d={`M76 ${y}h74M96 ${y + 11}h54`} stroke={soft} strokeWidth="3" strokeLinecap="round" />
              </g>
            ))}
          </g>
        </svg>
      );
    case 'test':
      return (
        <svg {...common}>
          <rect width="240" height="130" fill="#f6c9cc" />
          <g transform="rotate(3 120 80)">
            {paper}
            {[62, 82, 102].map((y) => (
              <g key={y}>
                <path d={`M78 ${y}h66`} stroke={soft} strokeWidth="3" strokeLinecap="round" />
                <path d={`M154 ${y - 2}l5 5 9-12`} fill="none" stroke="#d6323f" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
              </g>
            ))}
            <text x="96" y="46" fontSize="26" fontFamily="Suez One" fill="#d6323f" textAnchor="middle">100</text>
            <path d="M72 52c14 5 34 4 48-1" fill="none" stroke="#d6323f" strokeWidth="3" strokeLinecap="round" />
          </g>
        </svg>
      );
    case 'cards':
      return (
        <svg {...common}>
          <rect width="240" height="130" fill="#bfe0d2" />
          {[
            [52, 30, -8, '3×4'],
            [128, 34, 6, '12'],
          ].map(([x, y, r, t]) => (
            <g key={t} transform={`translate(${x} ${y}) rotate(${r} 32 40)`}>
              <rect width="64" height="80" rx="6" fill="#fff" stroke={ink} strokeWidth="2.5" />
              <text x="32" y="49" fontSize="25" fontFamily="Suez One" fill={ink} textAnchor="middle" direction="ltr">{t}</text>
            </g>
          ))}
        </svg>
      );
    case 'story':
      return (
        <svg {...common}>
          <rect width="240" height="130" fill="#c5d5f0" />
          <path d="M120 44c-20-15-48-16-74-9v72c26-7 54-6 74 9 20-15 48-16 74-9V35c-26-7-54-6-74 9z" fill="#fff" stroke={ink} strokeWidth="2.5" strokeLinejoin="round" />
          <path d="M120 44v72" stroke={ink} strokeWidth="2.5" />
          <path d="M136 56c14-6 28-7 44-5M136 72c14-6 28-7 44-5M136 88c14-6 22-7 30-6" fill="none" stroke={soft} strokeWidth="3" strokeLinecap="round" />
          <circle cx="82" cy="66" r="11" fill="#ffdc4a" stroke={ink} strokeWidth="2" />
          <path d="M56 98l16-15 12 10 10-8 14 14" fill="none" stroke="#1d5c4b" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'image':
      return (
        <svg {...common}>
          <rect width="240" height="130" fill="#f5d3b3" />
          <rect x="54" y="20" width="132" height="94" fill="#dcebfa" stroke={ink} strokeWidth="2.5" />
          <circle cx="90" cy="46" r="12" fill="#ffdc4a" />
          <path d="M55 113l42-44 28 28 20-18 40 34z" fill="#1d5c4b" />
          <path d="M196 22l-34 52-7 14 13-9 36-51z" fill="#d6323f" stroke={ink} strokeWidth="2.5" strokeLinejoin="round" />
        </svg>
      );
  }
}
