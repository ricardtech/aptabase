import React from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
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
        <AppsProvider>
          <ConsoleLayout />
        </AppsProvider>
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
