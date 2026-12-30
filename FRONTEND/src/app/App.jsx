import { Suspense, lazy } from 'react';
import { BrowserRouter, Link, Navigate, Route } from 'react-router-dom';
import LoginPage from '@/account/LoginPage';
import SignupPage from '@/account/SignupPage';
import AboutPage from '@/pages/AboutPage';
import CookiesPage from '@/legal/CookiesPage';
import PrivacyPage from '@/legal/PrivacyPage';
import TermsPage from '@/legal/TermsPage';
import DriverPage from '@/drivers/DriverPage';
import DashboardPage from '@/pages/DashboardPage';
import HomePage from '@/pages/HomePage';
import ReportPage from '@/reports/ReportPage';
import StopsPage from '@/transit/StopsPage';
import Page from '@/ui/Page';
import { SkeletonRows } from '@/ui/Skeleton';
import Layout from './Layout';
import PageRoutes from './PageRoutes';

// Admin is rarely opened by students, so its code is only downloaded when needed.
const AdminPage = lazy(() => import('@/admin/AdminPage'));

const NotFound = () => (
  <Page title="Page not found" intro="This page doesn't exist.">
    <Link className="orbit-btn orbit-btn-primary self-start" to="/">See the latest sightings</Link>
  </Page>
);

const App = () => (
  <BrowserRouter>
    <PageRoutes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="stops" element={<StopsPage />} />
        <Route path="drivers/:id" element={<DriverPage />} />
        <Route path="report" element={<ReportPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route path="cookies" element={<CookiesPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route path="signup" element={<SignupPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="dashboard" element={<DashboardPage />} />
        <Route
          path="admin/*"
          element={
            <Page title="Admin">
              <Suspense fallback={<SkeletonRows label="Loading…" />}><AdminPage /></Suspense>
            </Page>
          }
        />

        {/* Old links from earlier versions of the app */}
        <Route path="vehicles" element={<Navigate to="/" replace />} />
        <Route path="units" element={<Navigate to="/" replace />} />
        <Route path="times" element={<Navigate to="/stops" replace />} />
        <Route path="ping" element={<Navigate to="/report" replace />} />

        <Route path="*" element={<NotFound />} />
      </Route>
    </PageRoutes>
  </BrowserRouter>
);

export default App;
