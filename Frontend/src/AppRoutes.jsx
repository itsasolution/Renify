import { Navigate, Route, Routes } from "react-router-dom";
import { LoginPage } from "./components/Pages/LoginPage";
import { SignINPage } from "./components/Pages/SignINPage";
import { HomePage } from "./components/Pages/Homepage/HomePage";
import { ProviderRegister } from "./components/Provider/PoviderRegister";
import AddVehicle from "./components/Provider/AddVehicle";
import { MyVehicles } from "./components/Provider/MyVehicles";
import { Contact } from "./components/Pages/Contact";
import VehiclesPage from "./components/Pages/VehiclePages/VehiclesPage";
import { VehicleDetails } from "./components/Pages/VehiclePages/VehicleDetails";
import ProfilePage from "./components/Pages/ProfilePage/ProfilePage";
import Examples from "./components/HelperModal/Examples";
import { VehicleEdit } from "./components/Provider/VehicleEdit";
import BookedVehiclePage from "./components/Pages/BookingPages/BookedVehiclePage";
import MyRides from "./components/Pages/MyRides";
import RecentBookingDetails from "./components/Pages/BookingPages/RecentBookingDetails";
import ProviderBookingsPage from "./components/Pages/BookingPages/ProviderBookingsPage";
import AdminLogin from "./components/AdminComponents/AdminLogin";
import AdminDashboard from "./components/AdminComponents/AdminDashboard";
import PageNotFound from "./PageNotFound";

const ProtectedRoute = ({ user, allowedRoles, redirectTo = "/user-login", children }) => {
  if (!user) {
    return <Navigate to={redirectTo} replace />;
  }
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/" replace />;
  }
  return children;
};

const AppRoutes = ({ user }) => {
  return (
    <>
      {/* effects */}
      <div className="hidden z-0 pointer-events-none dark:block relative h-full w-full bg-slate-950">
        <div className=" hidden md:block fixed left-[-25%] opacity-85 top-[0%] h-[500px] w-[500px] rounded-full bg-[radial-gradient(circle_farthest-side,rgba(255,0,182,.15),rgba(255,255,255,0))]"></div>
        <div className=" hidden md:block fixed right-[-20%] top-[20%] h-[500px] w-[500px] rounded-full bg-[radial-gradient(circle_farthest-side,rgba(255,0,182,.15),rgba(255,255,255,0))]"></div>
      </div>
      <div className="z-20">
        <Routes>
          <Route path="/" exact element={<HomePage />} />
          <Route path="examples" element={<Examples />} />
          <Route path="/user-login" element={<LoginPage who={"user"} />} />
          <Route path="/sign-in" element={<SignINPage />} />
          <Route
            path="/provider-login"
            element={<LoginPage who={"provider"} />}
          />
          <Route path="/provider-sign-in" element={<ProviderRegister />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/vehicles/:vtype" element={<VehiclesPage />} />
          <Route path="/vehicledetails/:id" element={<VehicleDetails />} />

          {/* Admin routes */}
          <Route path="/admin" element={<AdminLogin />} />
          <Route
            path="/admin/dashboard"
            element={
              <ProtectedRoute
                user={user}
                allowedRoles={["admin"]}
                redirectTo="/admin"
              >
                <AdminDashboard />
              </ProtectedRoute>
            }
          />

          {/* Authenticated user & provider routes */}
          <Route
            path="/profile"
            element={
              <ProtectedRoute user={user}>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/recentBookingsDetails/:bookingId"
            element={
              <ProtectedRoute user={user}>
                <RecentBookingDetails />
              </ProtectedRoute>
            }
          />

          {/* Customer-only routes */}
          <Route
            path="/myrides"
            element={
              <ProtectedRoute user={user} allowedRoles={["user"]}>
                <MyRides />
              </ProtectedRoute>
            }
          />

          {/* Provider-only routes */}
          <Route
            path="/ProviderBookingsPage"
            element={
              <ProtectedRoute
                user={user}
                allowedRoles={["provider"]}
                redirectTo="/provider-login"
              >
                <ProviderBookingsPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/BookedVehiclePage/:bookingId"
            element={
              <ProtectedRoute
                user={user}
                allowedRoles={["provider"]}
                redirectTo="/provider-login"
              >
                <BookedVehiclePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/vehicleEdit/:id"
            element={
              <ProtectedRoute
                user={user}
                allowedRoles={["provider"]}
                redirectTo="/provider-login"
              >
                <VehicleEdit />
              </ProtectedRoute>
            }
          />
          <Route
            path="/addvehicle"
            element={
              <ProtectedRoute
                user={user}
                allowedRoles={["provider"]}
                redirectTo="/provider-login"
              >
                <AddVehicle />
              </ProtectedRoute>
            }
          />
          <Route
            path="/myvehicles"
            element={
              <ProtectedRoute
                user={user}
                allowedRoles={["provider"]}
                redirectTo="/provider-login"
              >
                <MyVehicles />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<PageNotFound />} />
        </Routes>
      </div>
    </>
  );
};

export default AppRoutes;
