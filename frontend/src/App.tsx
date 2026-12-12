import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { refreshAccessToken } from '@/api/client';
import { useAuthStore } from '@/store/authStore';
import { ToastContainer } from '@/components/ui/ToastContainer';
import { AppRouter } from '@/routes/AppRouter';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 15_000,
      refetchOnWindowFocus: false,
    },
  },
});

export function App() {
  const setInitialized = useAuthStore((s) => s.setInitialized);

  useEffect(() => {
    refreshAccessToken().finally(() => {
      setInitialized(true);
    });
  }, [setInitialized]);

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRouter />
        <ToastContainer />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

export default App;
