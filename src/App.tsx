import { useAuth } from "./AuthProvider";
import { AppShell } from "./components/AppShell";
import { Splash } from "./components/Splash/Splash";
import { useVisitCounter } from "./hooks/useVisitCounter";

// Signed out, every route shows the splash; signing in lands on the same URL
const App = () => {
  const { signedIn } = useAuth();
  useVisitCounter();
  return signedIn ? <AppShell /> : <Splash />;
};

export default App;
