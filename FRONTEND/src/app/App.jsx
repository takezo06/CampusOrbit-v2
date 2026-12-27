import { Suspense, lazy } from 'react';
import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom';
import LoginPage from '@/account/LoginPage';
import AboutPage from '@/pages/AboutPage';
import DashboardPage from '@/pages/DashboardPage';
import HomePage from '@/pages/HomePage';
import PrivacyPage from '@/pages/PrivacyPage';
import ReportPage from '@/reports/ReportPage';
import VehiclesPage from '@/transit/VehiclesPage';
import Page from '@/ui/Page';
import Layout from './Layout';

// Admin is rarely opened by students, so its code is only downloaded when needed.
const AdminPage = lazy(() => import('@/admin/AdminPage'));

const NotFound = () => (
  <Page title="Page not found" intro="This page doesn't exist. Try the vehicles list instead.">
    <Link className="orbit-btn orbit-btn-primary self-start" to="/vehicles">See vehicles</Link>
  </Page>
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
            <Suspense fallback={<p role="status" className="orbit-container py-12 text-muted">Loading…</p>}>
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
