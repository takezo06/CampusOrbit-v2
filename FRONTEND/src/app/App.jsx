import { Suspense, lazy } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import LoginPage from '@/account/LoginPage';
import AboutPage from '@/pages/AboutPage';
import DashboardPage from '@/pages/DashboardPage';
import HomePage from '@/pages/HomePage';
import PrivacyPage from '@/pages/PrivacyPage';
import ReportPage from '@/reports/ReportPage';
import VehiclesPage from '@/transit/VehiclesPage';
import Layout from './Layout';

// Admin is rarely opened by students, so its code is only downloaded when needed.
const AdminPage = lazy(() => import('@/admin/AdminPage'));

const NotFound = () => (
  <div className="orbit-container flex flex-col items-center gap-4 py-20 text-center">
    <h1 className="orbit-h1">Page not found</h1>
    <p className="text-muted">This page doesn't exist. Try the vehicles list instead.</p>
    <Link className="orbit-btn-maroon" to="/vehicles">See vehicles</Link>
  </div>
);

const App = () => (
  <BrowserRouter>
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="vehicles" element={<VehiclesPage />} />
        <Route path="report" element={<ReportPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route
          path="admin/*"
          element={
            <Suspense fallback={<p className="orbit-container py-12">Loading...</p>}>
              <AdminPage />
            </Suspense>
          }
        />

        {/* Old links from the first version of the app */}
        <Route path="units" element={<Navigate to="/vehicles" replace />} />
        <Route path="ping" element={<Navigate to="/report" replace />} />
        <Route path="signup" element={<Navigate to="/login" replace />} />

        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  </BrowserRouter>
);

export default App;
