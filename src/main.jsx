// src/main.jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { ModeProvider } from './mode/ModeContext.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';
import { initDatabase } from './db/queries.js';
import './index.css';

function render() {
  // Provider order matters: AuthProvider reads the current mode via useMode(),
  // so it must be nested inside ModeProvider.
  ReactDOM.createRoot(document.getElementById('root')).render(
    <React.StrictMode>
      <ModeProvider>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ModeProvider>
    </React.StrictMode>,
  );
}

// Create indexes, run migrations, and seed licenses once before first render
// (Section 15). Offline-first: a failure here must not block the UI — IndexedDB
// is always available locally, so render regardless.
initDatabase()
  .catch(err => console.error('initDatabase failed:', err))
  .finally(render);
