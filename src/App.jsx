import { Route, Routes } from "react-router-dom";

import PublicLayout from "./components/PublicLayout";
import DashboardLayout from "./components/DashboardLayout";
import ProtectedRoute from "./components/ProtectedRoute";

import HomePage from "./pages/public/HomePage";
import ExposPage from "./pages/public/ExposPage";
import ExpoDetailPage from "./pages/public/ExpoDetailPage";
import ExhibitorsPage from "./pages/public/ExhibitorsPage";
import ExhibitorDetailPage from "./pages/public/ExhibitorDetailPage";
import AboutPage from "./pages/public/AboutPage";
import ContactPage from "./pages/public/ContactPage";
import NotFoundPage from "./pages/public/NotFoundPage";

import LoginPage from "./pages/auth/LoginPage";
import RegisterPage from "./pages/auth/RegisterPage";
import ForgotPasswordPage from "./pages/auth/ForgotPasswordPage";
import ResetPasswordPage from "./pages/auth/ResetPasswordPage";
import VerifyEmailPage from "./pages/auth/VerifyEmailPage";
import ProfilePage from "./pages/auth/ProfilePage";

import DashboardPage from "./pages/dashboards/DashboardPage";
import NotificationsPage from "./pages/dashboards/NotificationsPage";
import MessagesPage from "./pages/dashboards/MessagesPage";
import SupportPage from "./pages/dashboards/SupportPage";

const App = () => (
    <Routes>
        <Route element={<PublicLayout />}>
            <Route index element={<HomePage />} />
            <Route path="expos" element={<ExposPage />} />
            <Route path="expos/:id" element={<ExpoDetailPage />} />
            <Route path="exhibitors" element={<ExhibitorsPage />} />
            <Route path="exhibitors/:id" element={<ExhibitorDetailPage />} />
            <Route path="about" element={<AboutPage />} />
            <Route path="contact" element={<ContactPage />} />
            <Route path="*" element={<NotFoundPage />} />
        </Route>

        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
        <Route path="/verify-email/:token" element={<VerifyEmailPage />} />

        <Route element={<ProtectedRoute />}>
            <Route path="/profile" element={<ProfilePage />} />
            <Route element={<DashboardLayout />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/dashboard/notifications" element={<NotificationsPage />} />
                <Route path="/dashboard/messages" element={<MessagesPage />} />
                <Route path="/dashboard/support" element={<SupportPage />} />
            </Route>
        </Route>
    </Routes>
);

export default App;
