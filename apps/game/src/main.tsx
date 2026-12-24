import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { App } from './App';
import './styles.css';

// In the iOS app, play sound even with the ring switch on silent (WebKit keeps its own audio session, next to AppDelegate's).
const { audioSession } = navigator as { audioSession?: { type: string } };
if (Capacitor.isNativePlatform() && audioSession) audioSession.type = 'playback';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
