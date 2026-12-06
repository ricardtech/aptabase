import React from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { ConsoleLayout } from './layout/ConsoleLayout';
import { AnalyticsPage } from './features/appwrite/AnalyticsPage';
import { ActivityPage } from './features/appwrite/ActivityPage';
import { UsagePage } from './features/appwrite/UsagePage';
import { MonitorsPage } from './features/appwrite/MonitorsPage';
import { AuthPage } from './features/auth/AuthPage';

const router = createBrowserRouter([
  {
    path: '/',
    element: <ConsoleLayout />,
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
]);

export function Router() {
  return <RouterProvider router={router} future={{ v7_startTransition: true }} />;
}
export default router;
