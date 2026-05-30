// src/main.jsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import { ModeProvider } from './mode/ModeContext.jsx';
import { AuthProvider } from './auth/AuthContext.jsx';
import './index.css';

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
