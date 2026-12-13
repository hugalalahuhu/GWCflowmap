import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource-variable/bricolage-grotesque';
import './index.css';
import App from './App';
import SetupScreen from './components/SetupScreen';
import { configProblems } from './lib/config';

const problems = configProblems();
createRoot(document.getElementById('root')).render(
  <StrictMode>{problems.length ? <SetupScreen problems={problems} /> : <App />}</StrictMode>,
);
