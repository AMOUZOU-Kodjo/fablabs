import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { RequireAuth } from '../app/RequireAuth.jsx';
import { RequirePermission } from '../app/RequirePermission.jsx';
import { Skeleton } from '../components/common/Skeleton.jsx';
import { ROUTES } from '../constants/routes.js';
import { PublicLayout } from '../layouts/PublicLayout.jsx';
import { AppLayout } from '../layouts/AppLayout.jsx';
import { ForbiddenPage } from '../pages/errors/ForbiddenPage.jsx';
import { NotFoundPage } from '../pages/errors/NotFoundPage.jsx';
import { ServerErrorPage } from '../pages/errors/ServerErrorPage.jsx';

const HomePage = lazy(() =>
  import('../pages/HomePage.jsx').then((module) => ({ default: module.HomePage })),
);
const ArchivesPage = lazy(() =>
  import('../pages/archives/ArchivesPage.jsx').then((module) => ({ default: module.ArchivesPage })),
);
const ArchiveDetailPage = lazy(() =>
  import('../pages/archives/ArchiveDetailPage.jsx').then((module) => ({
    default: module.ArchiveDetailPage,
  })),
);
const OrganizationsPage = lazy(() =>
  import('../pages/organizations/OrganizationsPage.jsx').then((module) => ({
    default: module.OrganizationsPage,
  })),
);
const OrganizationDetailPage = lazy(() =>
  import('../pages/organizations/OrganizationDetailPage.jsx').then((module) => ({
    default: module.OrganizationDetailPage,
  })),
);
const SearchPage = lazy(() =>
  import('../pages/search/SearchPage.jsx').then((module) => ({ default: module.SearchPage })),
);
const MapPage = lazy(() =>
  import('../pages/map/MapPage.jsx').then((module) => ({ default: module.MapPage })),
);
const EquipmentPage = lazy(() =>
  import('../pages/equipment/EquipmentPage.jsx').then((module) => ({
    default: module.EquipmentPage,
  })),
);
const EventsPage = lazy(() =>
  import('../pages/events/EventsPage.jsx').then((module) => ({ default: module.EventsPage })),
);
const LoginPage = lazy(() =>
  import('../pages/auth/LoginPage.jsx').then((module) => ({ default: module.LoginPage })),
);
const RegisterPage = lazy(() =>
  import('../pages/auth/RegisterPage.jsx').then((module) => ({ default: module.RegisterPage })),
);
const VerifyEmailPage = lazy(() =>
  import('../pages/auth/VerifyEmailPage.jsx').then((module) => ({
    default: module.VerifyEmailPage,
  })),
);
const ForgotPasswordPage = lazy(() =>
  import('../pages/auth/ForgotPasswordPage.jsx').then((module) => ({
    default: module.ForgotPasswordPage,
  })),
);
const ResetPasswordPage = lazy(() =>
  import('../pages/auth/ResetPasswordPage.jsx').then((module) => ({
    default: module.ResetPasswordPage,
  })),
);
const SessionExpiredPage = lazy(() =>
  import('../pages/auth/SessionExpiredPage.jsx').then((module) => ({
    default: module.SessionExpiredPage,
  })),
);
const DashboardPage = lazy(() =>
  import('../pages/member/DashboardPage.jsx').then((module) => ({
    default: module.DashboardPage,
  })),
);
const ProfilePage = lazy(() =>
  import('../pages/member/ProfilePage.jsx').then((module) => ({
    default: module.ProfilePage,
  })),
);
const ContributionsPage = lazy(() =>
  import('../pages/contributions/ContributionsPage.jsx').then((module) => ({
    default: module.ContributionsPage,
  })),
);
const SubmissionDetailPage = lazy(() =>
  import('../pages/contributions/SubmissionDetailPage.jsx').then((module) => ({
    default: module.SubmissionDetailPage,
  })),
);
const CorrectionPage = lazy(() =>
  import('../pages/contributions/CorrectionPage.jsx').then((module) => ({
    default: module.CorrectionPage,
  })),
);
const NotificationsPage = lazy(() =>
  import('../pages/member/NotificationsPage.jsx').then((module) => ({
    default: module.NotificationsPage,
  })),
);
const MyOrganizationsPage = lazy(() =>
  import('../pages/member/MyOrganizationsPage.jsx').then((module) => ({
    default: module.MyOrganizationsPage,
  })),
);
const OrganizationFormPage = lazy(() =>
  import('../pages/organizations/OrganizationFormPage.jsx').then((module) => ({
    default: module.OrganizationFormPage,
  })),
);
const SubmitPage = lazy(() =>
  import('../pages/submit/SubmitPage.jsx').then((module) => ({ default: module.SubmitPage })),
);
const ModerationPage = lazy(() =>
  import('../pages/moderation/ModerationPage.jsx').then((module) => ({ default: module.ModerationPage })),
);
const AdminPage = lazy(() =>
  import('../pages/admin/AdminPage.jsx').then((module) => ({ default: module.AdminPage })),
);

function RouteFallback() {
  const { t } = useTranslation();
  return (
    <div className="space-y-4" role="status" aria-live="polite" aria-busy="true">
      <span className="sr-only">{t('common.loading')}</span>
      <Skeleton className="h-10 w-1/3" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

function publicPage(element) {
  return <Suspense fallback={<RouteFallback />}>{element}</Suspense>;
}

export function AppRouter() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={publicPage(<HomePage />)} />
        <Route path={ROUTES.archives} element={publicPage(<ArchivesPage />)} />
        <Route path={ROUTES.archiveDetail} element={publicPage(<ArchiveDetailPage />)} />
        <Route path={ROUTES.organizations} element={publicPage(<OrganizationsPage />)} />
        <Route path={ROUTES.organizationDetail} element={publicPage(<OrganizationDetailPage />)} />
        <Route path={ROUTES.search} element={publicPage(<SearchPage />)} />
        <Route path={ROUTES.map} element={publicPage(<MapPage />)} />
        <Route path={ROUTES.equipment} element={publicPage(<EquipmentPage />)} />
        <Route path={ROUTES.events} element={publicPage(<EventsPage />)} />
        <Route path={ROUTES.login} element={publicPage(<LoginPage />)} />
        <Route path={ROUTES.register} element={publicPage(<RegisterPage />)} />
        <Route path={ROUTES.verifyEmail} element={publicPage(<VerifyEmailPage />)} />
        <Route path={ROUTES.forgotPassword} element={publicPage(<ForgotPasswordPage />)} />
        <Route path={ROUTES.resetPassword} element={publicPage(<ResetPasswordPage />)} />
        <Route path={ROUTES.forbidden} element={<ForbiddenPage />} />
        <Route path={ROUTES.notFound} element={<NotFoundPage />} />
        <Route path={ROUTES.serverError} element={<ServerErrorPage />} />
        <Route path={ROUTES.sessionExpired} element={publicPage(<SessionExpiredPage />)} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route path={ROUTES.dashboard} element={publicPage(<DashboardPage />)} />
        <Route path={ROUTES.profile} element={publicPage(<ProfilePage />)} />
        <Route path={ROUTES.contributions} element={publicPage(<ContributionsPage />)} />
        <Route path={ROUTES.submissionDetail} element={publicPage(<SubmissionDetailPage />)} />
        <Route path={ROUTES.submissionCorrections} element={publicPage(<CorrectionPage />)} />
        <Route path={ROUTES.notifications} element={publicPage(<NotificationsPage />)} />
        <Route path={ROUTES.myOrganizations} element={publicPage(<MyOrganizationsPage />)} />
        <Route path={ROUTES.organizationNew} element={publicPage(<OrganizationFormPage />)} />
        <Route path={ROUTES.organizationEdit} element={publicPage(<OrganizationFormPage />)} />
        <Route path={ROUTES.submit} element={publicPage(<SubmitPage />)} />
        <Route
          path={ROUTES.moderation}
          element={
            <RequirePermission code="submission.decide">
              {publicPage(<ModerationPage />)}
            </RequirePermission>
          }
        />
        <Route
          path={ROUTES.admin}
          element={
            <RequirePermission code="user.read:any_private">
              {publicPage(<AdminPage />)}
            </RequirePermission>
          }
        />
      </Route>
    </Routes>
  );
}
