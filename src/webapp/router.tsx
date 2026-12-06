import React from 'react';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ConsoleLayout } from './layout/ConsoleLayout';
import { AppsProvider } from './features/apps';
import { AnalyticsPage } from './features/appwrite/AnalyticsPage';
import { ActivityPage } from './features/appwrite/ActivityPage';
import { UsagePage } from './features/appwrite/UsagePage';
import { MonitorsPage } from './features/appwrite/MonitorsPage';
import { AuthPage } from './features/auth/AuthPage';
import { Component as RegisterPage } from './features/auth/RegisterPage';

const router = createBrowserRouter(
  [
    {
      path: '/',
      element: (
        <>
          <AppsProvider>
            <ConsoleLayout />
          </AppsProvider>
          <Toaster className="hidden lg:block" position="top-right" />
          <Toaster className="block lg:hidden" position="bottom-center" />
        </>
      ),
      children: [
        {
          index: true,
          element: <AnalyticsPage />,
        },
        {
          path: 'analytics',
          element: <AnalyticsPage />,
        },
        {
          path: 'activity',
          element: <ActivityPage />,
        },
        {
          path: 'usage',
          element: <UsagePage />,
        },
        {
          path: 'monitors',
          element: <MonitorsPage />,
        },
        {
          path: 'billing',
          lazy: () => import('./features/billing/BillingPage'),
        },
        {
          path: ':id',
          lazy: () => import('./features/analytics/DashboardPage'),
        },
        {
          path: ':id/analytics',
          element: <AnalyticsPage />,
        },
        {
          path: ':id/activity',
          element: <ActivityPage />,
        },
        {
          path: ':id/usage',
          element: <UsagePage />,
        },
        {
          path: ':id/monitors',
          element: <MonitorsPage />,
        },
        {
          path: ':id/live',
          lazy: () => import('./features/analytics/LiveViewPage'),
        },
        {
          path: ':id/live/:sessionId',
          lazy: () => import('./features/analytics/LiveSessionDetailsPage'),
        },
        {
          path: ':id/sessions',
          lazy: () => import('./features/analytics/UserSessionsPage'),
        },
        {
          path: ':id/funnels',
          lazy: () => import('./features/analytics/FunnelsPage'),
        },
        {
          path: ':id/errors',
          lazy: () => import('./features/analytics/ErrorsPage'),
        },
        {
          path: ':id/instructions',
          lazy: () => import('./features/apps/InstructionsPage'),
        },
        {
          path: ':id/export',
          lazy: () => import('./features/export/ExportPage'),
        },
        {
          path: ':id/settings',
          lazy: () => import('./features/apps/SettingsPage'),
        },
        {
          path: '*',
          element: <Navigate to="/" replace />,
        },
      ],
    },
    {
      path: '/auth',
      element: <AuthPage />,
    },
    {
      path: '/auth/register',
      element: <RegisterPage />,
    },
  ],
  {
    future: {
      v7_fetcherPersist: true,
      v7_normalizeFormMethod: true,
      v7_partialHydration: true,
      v7_relativeSplatPath: true,
      v7_skipActionErrorRevalidation: true,
    },
  },
);

export function Router() {
  return <RouterProvider router={router} future={{ v7_startTransition: true }} />;
}
export default router;
