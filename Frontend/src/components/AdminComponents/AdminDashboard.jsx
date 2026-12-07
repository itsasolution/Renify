import React, { useCallback, useContext, useEffect, useMemo, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { UserContext } from "../../context/context";
import Loader2 from "../loader/Loader2";

const TABS = [
  { key: "users", label: "Users" },
  { key: "providers", label: "Providers" },
  { key: "vehicles", label: "Vehicles" },
  { key: "bookings", label: "Bookings" },
];

const formatDate = (value) => {
  if (!value) return "-";
  return new Date(value).toLocaleDateString();
};

const AdminDashboard = () => {
  const { url } = useContext(UserContext);
  const [activeTab, setActiveTab] = useState("users");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  const [stats, setStats] = useState({
    totalUsers: 0,
    totalProviders: 0,
    totalVehicles: 0,
    availableVehicles: 0,
    totalBookings: 0,
    activeBookings: 0,
    completedBookings: 0,
    totalRevenue: 0,
  });

  const [users, setUsers] = useState([]);
  const [providers, setProviders] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [bookings, setBookings] = useState([]);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [statsRes, usersRes, providersRes, vehiclesRes, bookingsRes] =
        await Promise.all([
          axios.get(`${url}/admin/stats`),
          axios.get(`${url}/admin/users`),
          axios.get(`${url}/admin/providers`),
          axios.get(`${url}/admin/vehicles`),
          axios.get(`${url}/admin/bookings`),
        ]);

      setStats(statsRes.data);
      setUsers(usersRes.data);
      setProviders(providersRes.data);
      setVehicles(vehiclesRes.data);
      setBookings(bookingsRes.data);
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to load admin data");
    } finally {
      setLoading(false);
    }
  }, [url]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleDeleteUser = async (id) => {
    if (!window.confirm("Delete this user account?")) return;
    try {
      await axios.delete(`${url}/admin/users/${id}`);
      setUsers((prev) => prev.filter((u) => u._id !== id));
      setStats((s) => ({ ...s, totalUsers: Math.max(0, s.totalUsers - 1) }));
      toast.success("User deleted");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete user");
    }
  };

  const handleDeleteProvider = async (id) => {
    if (!window.confirm("Delete this provider and their vehicles?")) return;
    try {
      await axios.delete(`${url}/admin/providers/${id}`);
      setProviders((prev) => prev.filter((p) => p._id !== id));
      setVehicles((prev) => prev.filter((v) => v.providerId?._id !== id));
      toast.success("Provider deleted");
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete provider");
    }
  };

  const handleToggleVehicle = async (vehicle) => {
    try {
      const res = await axios.patch(
        `${url}/admin/vehicles/${vehicle._id}/availability`,
        { availability: !vehicle.availability }
      );
      setVehicles((prev) =>
        prev.map((v) =>
          v._id === vehicle._id ? { ...v, availability: res.data.availability } : v
        )
      );
      toast.success("Vehicle availability updated");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update vehicle");
    }
  };

  const handleDeleteVehicle = async (id) => {
    if (!window.confirm("Delete this vehicle?")) return;
    try {
      await axios.delete(`${url}/admin/vehicles/${id}`);
      setVehicles((prev) => prev.filter((v) => v._id !== id));
      toast.success("Vehicle deleted");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete vehicle");
    }
  };

  const handleBookingStatus = async (bookingId, status) => {
    try {
      const res = await axios.patch(`${url}/admin/bookings/${bookingId}/status`, {
        status,
      });
      setBookings((prev) =>
        prev.map((b) => (b._id === bookingId ? res.data : b))
      );
      toast.success(`Booking marked ${status}`);
      fetchAll();
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to update booking");
    }
  };

  const q = search.trim().toLowerCase();

  const filteredUsers = useMemo(
    () =>
      users.filter(
        (u) =>
          !q ||
          u.name?.toLowerCase().includes(q) ||
          u.username?.toLowerCase().includes(q) ||
          u.email?.toLowerCase().includes(q)
      ),
    [users, q]
  );

  const filteredProviders = useMemo(
    () =>
      providers.filter(
        (p) =>
          !q ||
          p.name?.toLowerCase().includes(q) ||
          p.username?.toLowerCase().includes(q) ||
          p.email?.toLowerCase().includes(q)
      ),
    [providers, q]
  );

  const filteredVehicles = useMemo(
    () =>
      vehicles.filter(
        (v) =>
          !q ||
          v.brand?.toLowerCase().includes(q) ||
          v.model?.toLowerCase().includes(q) ||
          v.registrationNumber?.toLowerCase().includes(q) ||
          v.providerId?.name?.toLowerCase().includes(q)
      ),
    [vehicles, q]
  );

  const filteredBookings = useMemo(
    () =>
      bookings.filter(
        (b) =>
          !q ||
          b.user?.name?.toLowerCase().includes(q) ||
          b.vehicle?.model?.toLowerCase().includes(q) ||
          b.vehicle?.registrationNumber?.toLowerCase().includes(q) ||
          b.status?.toLowerCase().includes(q)
      ),
    [bookings, q]
  );

  if (loading) {
    return <Loader2 />;
  }

  return (
    <div className="min-h-screen max-w-7xl mx-auto px-4 py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold">Admin Dashboard</h1>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Manage users, providers, vehicles, and bookings
          </p>
        </div>
        <button
          onClick={fetchAll}
          className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium shadow"
        >
          Refresh Data
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 shadow border border-gray-100 dark:border-slate-800">
          <p className="text-xs uppercase text-gray-500 dark:text-gray-400">Users</p>
          <p className="text-2xl font-bold mt-1">{stats.totalUsers}</p>
          <p className="text-xs text-gray-500 mt-1">
            Providers: {stats.totalProviders}
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 shadow border border-gray-100 dark:border-slate-800">
          <p className="text-xs uppercase text-gray-500 dark:text-gray-400">Vehicles</p>
          <p className="text-2xl font-bold mt-1">{stats.totalVehicles}</p>
          <p className="text-xs text-emerald-500 mt-1">
            {stats.availableVehicles} available
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 shadow border border-gray-100 dark:border-slate-800">
          <p className="text-xs uppercase text-gray-500 dark:text-gray-400">Bookings</p>
          <p className="text-2xl font-bold mt-1">{stats.totalBookings}</p>
          <p className="text-xs text-sky-500 mt-1">
            {stats.activeBookings} active · {stats.completedBookings} completed
          </p>
        </div>
        <div className="p-4 rounded-xl bg-white dark:bg-slate-900 shadow border border-gray-100 dark:border-slate-800">
          <p className="text-xs uppercase text-gray-500 dark:text-gray-400">
            Completed Revenue
          </p>
          <p className="text-2xl font-bold mt-1">₹ {stats.totalRevenue}</p>
          <p className="text-xs text-gray-500 mt-1">From completed rides</p>
        </div>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4">
        <div className="flex flex-wrap gap-2">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => {
                setActiveTab(tab.key);
                setSearch("");
              }}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
                activeTab === tab.key
                  ? "bg-blue-600 text-white shadow"
                  : "bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-700 hover:bg-gray-100 dark:hover:bg-slate-800"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={`Search ${activeTab}...`}
          className="px-3 py-2 rounded-lg border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm w-full md:w-72"
        />
      </div>

      {/* Data Table */}
      <div className="overflow-x-auto bg-white dark:bg-slate-900 rounded-xl shadow border border-gray-100 dark:border-slate-800">
        {activeTab === "users" && (
          <table className="min-w-full text-sm text-left">
            <thead className="bg-gray-50 dark:bg-slate-800 text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Username</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-slate-800">
              {filteredUsers.map((u) => (
                <tr key={u._id}>
                  <td className="px-4 py-3 font-medium">{u.name}</td>
                  <td className="px-4 py-3">{u.username}</td>
                  <td className="px-4 py-3">{u.email}</td>
                  <td className="px-4 py-3">{u.mobileNumber || "-"}</td>
                  <td className="px-4 py-3">{formatDate(u.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDeleteUser(u._id)}
                      className="px-3 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-xs"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {filteredUsers.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-gray-500">
                    No users found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {activeTab === "providers" && (
          <table className="min-w-full text-sm text-left">
            <thead className="bg-gray-50 dark:bg-slate-800 text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Name</th>
                <th className="px-4 py-3">Username</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Mobile</th>
                <th className="px-4 py-3">Vehicles</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-slate-800">
              {filteredProviders.map((p) => (
                <tr key={p._id}>
                  <td className="px-4 py-3 font-medium">{p.name}</td>
                  <td className="px-4 py-3">{p.username}</td>
                  <td className="px-4 py-3">{p.email}</td>
                  <td className="px-4 py-3">{p.mobileNumber || "-"}</td>
                  <td className="px-4 py-3">{p.vehicles?.length || 0}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => handleDeleteProvider(p._id)}
                      className="px-3 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-xs"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {filteredProviders.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-gray-500">
                    No providers found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {activeTab === "vehicles" && (
          <table className="min-w-full text-sm text-left">
            <thead className="bg-gray-50 dark:bg-slate-800 text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Vehicle</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Reg No.</th>
                <th className="px-4 py-3">Provider</th>
                <th className="px-4 py-3">Rent (Hr / Day)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-slate-800">
              {filteredVehicles.map((v) => (
                <tr key={v._id}>
                  <td className="px-4 py-3 font-medium">
                    {v.brand} {v.model}
                  </td>
                  <td className="px-4 py-3 capitalize">{v.type}</td>
                  <td className="px-4 py-3">{v.registrationNumber}</td>
                  <td className="px-4 py-3">{v.providerId?.name || "-"}</td>
                  <td className="px-4 py-3">
                    ₹{v.rentPerHour} / ₹{v.rentPerDay}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                        v.availability
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300"
                          : "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                      }`}
                    >
                      {v.availability ? "Available" : "Unavailable"}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    <button
                      onClick={() => handleToggleVehicle(v)}
                      className="px-3 py-1 rounded bg-sky-600 hover:bg-sky-700 text-white text-xs"
                    >
                      Toggle
                    </button>
                    <button
                      onClick={() => handleDeleteVehicle(v._id)}
                      className="px-3 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-xs"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
              {filteredVehicles.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-6 text-center text-gray-500">
                    No vehicles found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}

        {activeTab === "bookings" && (
          <table className="min-w-full text-sm text-left">
            <thead className="bg-gray-50 dark:bg-slate-800 text-xs uppercase">
              <tr>
                <th className="px-4 py-3">Vehicle</th>
                <th className="px-4 py-3">Renter</th>
                <th className="px-4 py-3">Provider</th>
                <th className="px-4 py-3">Dates</th>
                <th className="px-4 py-3">Cost</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-slate-800">
              {filteredBookings.map((b) => (
                <tr key={b._id}>
                  <td className="px-4 py-3 font-medium">
                    {b.vehicle ? `${b.vehicle.brand} ${b.vehicle.model}` : "-"}
                  </td>
                  <td className="px-4 py-3">{b.user?.name || "-"}</td>
                  <td className="px-4 py-3">{b.provider?.name || "-"}</td>
                  <td className="px-4 py-3">
                    {formatDate(b.startDate)} → {formatDate(b.endDate)}
                  </td>
                  <td className="px-4 py-3 font-semibold">₹{b.cost}</td>
                  <td className="px-4 py-3">
                    <select
                      value={b.status}
                      onChange={(e) => handleBookingStatus(b._id, e.target.value)}
                      className="px-2 py-1 rounded border border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                    >
                      <option value="Booked">Booked</option>
                      <option value="Ongoing">Ongoing</option>
                      <option value="Completed">Completed</option>
                    </select>
                  </td>
                </tr>
              ))}
              {filteredBookings.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-gray-500">
                    No bookings found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default AdminDashboard;
