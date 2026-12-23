import type { ReactNode } from 'react';

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
export const SoundIcon = ({ muted }: { muted: boolean }) => (
  <Icon>
    <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
    {muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M16.5 9a4 4 0 010 6M19 6.5a8 8 0 010 11" />}
  </Icon>
);
export const PauseIcon = () => (
  <Icon>
    <path d="M8 6v12M16 6v12" strokeWidth="4" />
  </Icon>
);
export const BackIcon = () => (
  <Icon>
    <path d="M15 5l-7 7 7 7" strokeWidth="2.6" />
  </Icon>
);
export const FansIcon = () => (
  <Icon>
    <path d="M9 11.5a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4zM2.8 19.5c.3-3.600 2.800-5.600 6.200-5.600s5.900 2 6.200 5.600z" fill="currentColor" />
    <path d="M16 5.400a3 3 0 010 5.900M18 14.300c1.900.7 3 2.400 3.200 5.200" />
  </Icon>
);
export const DiceIcon = () => (
  <Icon>
    <path d="M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1z" />
    <path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" strokeWidth="3" />
  </Icon>
);
