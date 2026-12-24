import { QueryClient, QueryClientProvider, QueryCache, MutationCache } from '@tanstack/react-query';
import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { Toast } from './components/common/Toast';
import { MainLayout } from './layouts/MainLayout';
import { useToastStore } from './store/useToastStore';

// Lazy-loaded pages
const Simulator = lazy(() =>
  import('./pages/Simulator/index').then((m) => ({ default: m.Simulator }))
);
const Dashboard = lazy(() =>
  import('./pages/Dashboard/index').then((m) => ({ default: m.Dashboard }))
);
const ConfigAI = lazy(() =>
  import('./pages/ConfigAI/index').then((m) => ({ default: m.ConfigAI }))
);
const Endpoints = lazy(() =>
  import('./pages/Endpoints/index').then((m) => ({ default: m.Endpoints }))
);
const FlowsList = lazy(() =>
  import('./pages/Flows/index').then((m) => ({ default: m.FlowsList }))
);
const FlowWizard = lazy(() =>
  import('./pages/Flows/FlowWizard').then((m) => ({ default: m.FlowWizard }))
);
const Greeting = lazy(() =>
  import('./pages/Greeting/index').then((m) => ({ default: m.Greeting }))
);
const Logs = lazy(() =>
  import('./pages/Logs/index').then((m) => ({ default: m.Logs }))
);
const ConversationDetail = lazy(() =>
  import('./pages/Logs/ConversationDetail').then((m) => ({ default: m.ConversationDetail }))
);

// QueryClient with global error toasts
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 1, staleTime: 30_000 } },
  queryCache: new QueryCache({
    onError: (err) => {
      useToastStore.getState().add((err as Error).message, 'error');
    },
  }),
  mutationCache: new MutationCache({
    onError: (err) => {
      // Surface mutation failures globally — useApiSend mutations don't wire their
      // own onError, so without this deletes/saves/etc. fail silently.
      useToastStore.getState().add((err as Error).message, 'error');
    },
  }),
});

// Loading fallback
const PageLoader = () => <div className="h-screen bg-slate-900" role="status" aria-live="polite" />;

// Layout wrapper for main pages
function WithLayout({ children }: { children: React.ReactNode }) {
  return (
    <MainLayout>
      <Suspense fallback={<PageLoader />}>{children}</Suspense>
    </MainLayout>
  );
}

const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/dashboard" replace /> },

  // Full-screen (no sidebar)
  {
    path: '/simulator',
    element: (
      <Suspense fallback={<PageLoader />}>
        <Simulator />
      </Suspense>
    ),
  },

  // Main layout pages
  {
    path: '/dashboard',
    element: <WithLayout><Dashboard /></WithLayout>,
  },
  {
    path: '/config',
    element: <WithLayout><ConfigAI /></WithLayout>,
  },
  {
    path: '/endpoints',
    element: <WithLayout><Endpoints /></WithLayout>,
  },
  {
    path: '/flows',
    element: <WithLayout><FlowsList /></WithLayout>,
  },
  {
    path: '/flows/new',
    element: <WithLayout><FlowWizard /></WithLayout>,
  },
  {
    path: '/flows/:id',
    element: <WithLayout><FlowWizard /></WithLayout>,
  },
  {
    path: '/greeting',
    element: <WithLayout><Greeting /></WithLayout>,
  },
  {
    path: '/logs',
    element: <WithLayout><Logs /></WithLayout>,
  },
  {
    path: '/logs/:sessionId',
    element: <WithLayout><ConversationDetail /></WithLayout>,
  },
]);

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
        <Toast />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
