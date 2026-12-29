import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '@pocroianu/ui';
import '@pocroianu/ui/styles.css';
import { loadThemePreference } from './lib/storage';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider storageKey="calculator-salariu-theme" defaultTheme={loadThemePreference()}>
      <App />
    </ThemeProvider>
  </StrictMode>,
);
