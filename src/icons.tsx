import type { ReactNode } from 'react'

const svg = (d: ReactNode, size = 24, sw = 2) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw}
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
)
export const Icon = {
  plus: (s = 20) => svg(<path d="M12 5v14M5 12h14" />, s, 2.4),
  minus: (s = 18) => svg(<path d="M5 12h14" />, s, 2.4),
  box: (s = 26) => svg(<><path d="M3 7l9-4 9 4-9 4-9-4z" /><path d="M3 7v10l9 4 9-4V7M12 11v10" /></>, s, 1.8),
  fridge: (s = 26) => svg(<><rect x="5" y="2" width="14" height="20" rx="2.5" /><path d="M5 10h14M8.5 5.5v2M8.5 13v3" /></>, s, 1.8),
  chart: (s = 26) => svg(<path d="M3 20h18M6 16v-5M12 16V5M18 16V9" />, s, 1.8),
  receipt: (s = 20) => svg(<><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9 8h6M9 12h6" /></>, s),
  gear: (s = 22) => svg(<><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></>, s, 1.7),
  left: (s = 18) => svg(<path d="M15 6l-6 6 6 6" />, s, 2.4),
  right: (s = 18) => svg(<path d="M9 6l6 6-6 6" />, s, 2.4),
  shield: (s = 16) => svg(<><path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z" /><path d="M9 12l2 2 4-4" /></>, s, 2.2),
}
