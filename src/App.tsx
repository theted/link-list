import { Outlet } from "react-router";
import { useAuth } from "./AuthProvider";
import { Splash } from "./components/Splash/Splash";
import { useVisitCounter } from "./hooks/useVisitCounter";

// Signed out, every route shows the splash; signing in lands on the same URL
const App = () => {
  const { signedIn } = useAuth();
  useVisitCounter();
  return signedIn ? <Outlet /> : <Splash />;
};

export default App;
