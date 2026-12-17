import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { PageSkeleton, RequireUser } from './components/RequireUser';
import { CommunityPage } from './pages/CommunityPage';
import { CommunityPostPage } from './pages/CommunityPostPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { ProductPage } from './pages/ProductPage';
import { ProductsPage } from './pages/ProductsPage';
import { ProfilePage } from './pages/ProfilePage';
import { RegisterPage } from './pages/RegisterPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { TipPage } from './pages/TipPage';
import { TipsPage } from './pages/TipsPage';
import { TryOnHistoryPage } from './pages/TryOnHistoryPage';
import { TryOnPage } from './pages/TryOnPage';

// Khách không phải tải mã của khu vực quản trị
const AdminArea = lazy(() => import('./pages/admin/AdminArea'));

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="products" element={<ProductsPage />} />
        <Route path="products/:slug" element={<ProductPage />} />
        <Route path="try-on" element={<TryOnPage />} />
        <Route path="tips" element={<TipsPage />} />
        <Route path="tips/:slug" element={<TipPage />} />
        <Route path="community" element={<CommunityPage />} />
        <Route path="community/:id" element={<CommunityPostPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="forgot-password" element={<ForgotPasswordPage />} />
        <Route path="reset-password" element={<ResetPasswordPage />} />
        <Route element={<RequireUser />}>
          <Route path="profile" element={<ProfilePage />} />
          <Route path="profile/try-on" element={<TryOnHistoryPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
        </Route>
        <Route element={<RequireUser role="ADMIN" />}>
          <Route path="admin/*" element={<Suspense fallback={<PageSkeleton />}><AdminArea /></Suspense>} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
