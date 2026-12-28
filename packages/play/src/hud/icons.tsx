import type { ReactNode } from 'react';
import type { View } from '../scene/views';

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
/** What you are looking through: over the roofs, over a shoulder, or an eye. */
export const ViewIcon = ({ view }: { view: View }) => (
  <Icon>
    {view === 'city' && <path d="M12 3.500l8 4.500v8l-8 4.500-8-4.500v-8zM4 8l8 4.500L20 8M12 12.500v8" />}
    {view === 'bird' && (
      <>
        <path d="M12 11.500a3.200 3.200 0 100-6.400 3.200 3.200 0 000 6.400z" fill="currentColor" />
        <path d="M5.500 20c.3-3.600 2.900-5.600 6.500-5.600s6.200 2 6.500 5.600" />
      </>
    )}
    {view === 'eyes' && (
      <>
        <path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" />
        <circle cx="12" cy="12" r="2.800" fill="currentColor" />
      </>
    )}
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
export const StarIcon = () => (
  <Icon>
    <path d="M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 16.6l-5.3 2.9 1.1-5.9-4.4-4.1 6-.8z" fill="var(--bb-accent)" stroke="var(--bb-accent)" strokeWidth="1.2" />
  </Icon>
);
export const HeadphonesIcon = () => (
  <Icon>
    <path d="M4 15v-3a8 8 0 0116 0v3" />
    <path d="M4 14.5h3v6H5.5A1.5 1.5 0 014 19zM20 14.5h-3v6h1.5a1.5 1.5 0 001.5-1.5z" fill="currentColor" />
  </Icon>
);
export const TipsIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="8.5" fill="var(--bb-accent)" />
    <path d="M12 8v8" stroke="var(--bb-ink)" strokeWidth="2.6" />
  </Icon>
);
export const DiceIcon = () => (
  <Icon>
    <path d="M5 4h14a1 1 0 011 1v14a1 1 0 01-1 1H5a1 1 0 01-1-1V5a1 1 0 011-1z" />
    <path d="M8.5 8.5h.01M15.5 8.5h.01M12 12h.01M8.5 15.5h.01M15.5 15.5h.01" strokeWidth="3" />
  </Icon>
);
