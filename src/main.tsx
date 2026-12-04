import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource/barlow-condensed/600.css';
import '@fontsource/barlow-condensed/700.css';
import '@fontsource/barlow-condensed/800.css';
import './styles/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';

// Focus rings only while someone moves around with the keyboard (Tab, arrows).
// A tap, or a stray key such as a screenshot shortcut, never leaves a ring.
const NAV_KEYS = new Set(['Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);
const root = document.documentElement;
addEventListener('keydown', (e) => NAV_KEYS.has(e.key) && root.classList.add('kbd'), true);
addEventListener('pointerdown', () => root.classList.remove('kbd'), true);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
