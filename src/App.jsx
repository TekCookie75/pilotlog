// src/App.jsx — startup gate (Section 21.3)
//
// App starts
//   getStoredMode()
//     ├── null   -> SetupScreen (user picks mode -> selectMode())
//     ├── 'local'-> skip login -> AppShell
//     └── 'sync' -> session check -> valid ? AppShell : LoginScreen
import { useMode } from './mode/ModeContext.jsx';
import { useAuth } from './auth/AuthContext.jsx';
import SetupScreen from './mode/SetupScreen.jsx';
import LoginScreen from './auth/LoginScreen.jsx';
import AppShell    from './components/layout/AppShell.jsx';

export default function App() {
  const { mode, MODES } = useMode();
  const { session }     = useAuth();

  // First run: no mode chosen yet.
  if (mode == null) return <SetupScreen />;

  // Sync mode: require a CouchDB session.
  if (mode === MODES.SYNC && !session) return <LoginScreen />;

  // Local mode OR authenticated sync mode: show the app.
  return <AppShell />;
}
