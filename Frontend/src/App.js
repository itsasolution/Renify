import { useContext } from "react";
import { Toaster } from "react-hot-toast";
import Footer from "./components/Footer";
import AppRoutes from "./AppRoutes";
import ScrollToTop from "./components/ScrollToTop";
import { Navbar } from "./components/NavbarComponents/Navbar";
import MobileNavMenu from "./components/NavbarComponents/MobileNavMenu";
import ErrorBoundary from "./components/ErrorBoundary";
import { UserContext } from "./context/context";

function App() {
  const { user } = useContext(UserContext);

  return (
    <div className="duration-300 bg-[#f9f9f9] text-blue-950 dark:bg-slate-950 dark:text-white">
      <Navbar />
      <MobileNavMenu />
      <ScrollToTop />
      <ErrorBoundary>
        <AppRoutes user={user} />
      </ErrorBoundary>
      <Footer />
      <Toaster />
    </div>
  );
}

export default App;
