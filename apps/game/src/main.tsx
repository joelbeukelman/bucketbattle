import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { prepareDevice } from './device';
import './styles.css';

// The game reads its saves as it loads, so the iPhone app puts them back first (device.ts).
void prepareDevice().then(async () => {
  const { App } = await import('./App');
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
