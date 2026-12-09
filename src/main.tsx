import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { Notifications } from './notifications';
import './styles.css';

createRoot(document.getElementById('root')!).render(<StrictMode><Notifications><App /></Notifications></StrictMode>);
