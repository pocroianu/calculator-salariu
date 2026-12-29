import { StrictMode } from 'preact/compat';
import { render } from 'preact';
import { ThemeProvider } from '@pocroianu/blood-ui/preact';
import '@pocroianu/blood-ui/styles.css';
import { loadThemePreference } from './lib/storage';
import App from './App.tsx';
import './index.css';

render(
  <StrictMode>
    <ThemeProvider storageKey="calculator-salariu-theme" defaultTheme={loadThemePreference()}>
      <App />
    </ThemeProvider>
  </StrictMode>,
  document.getElementById('root')!,
);
