import { ThemeProvider } from "@features/theme";
import { AuthProvider } from "./features/auth";
import "@fontsource/inter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "cal-sans";
import { Provider } from "jotai";
import React from "react";
import ReactDOM from "react-dom/client";
import { initAnalytics } from "./analytics";
import { Router } from "./router";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
    },
  },
});

initAnalytics();

const root = document.getElementById("root") as HTMLElement;
ReactDOM.createRoot(root).render(
  <React.StrictMode>
    <ThemeProvider>
      <Provider>
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <Router />
          </AuthProvider>
        </QueryClientProvider>
      </Provider>
    </ThemeProvider>
  </React.StrictMode>
);
