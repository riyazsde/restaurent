import React, { useLayoutEffect, useRef } from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import './index.css';
import './i18n/config'; // Initialize i18next
import App from './App';
import { BrowserRouter } from 'react-router-dom';
import reportWebVitals from './reportWebVitals';
import useAuthStore from './store/authStore';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      staleTime: 60 * 1000, // 1 minute default stale time
      retry: 1,
    },
  },
});

const getAccountIdentity = (user, token) => {
  if (!user && !token) return 'anonymous';
  return [
    user?.Restaurant_id || user?.restaurant_id || user?.id || user?.user_id || user?.email || 'unknown',
    token || ''
  ].join(':');
};

function AuthQueryCacheBoundary({ children }) {
  const user = useAuthStore((state) => state.user);
  const token = useAuthStore((state) => state.token);
  const identity = getAccountIdentity(user, token);
  const previousIdentity = useRef(identity);

  useLayoutEffect(() => {
    if (previousIdentity.current !== identity) {
      queryClient.clear();
      previousIdentity.current = identity;
    }
  }, [identity]);

  return children;
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <QueryClientProvider client={queryClient}>
    <AuthQueryCacheBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </AuthQueryCacheBoundary>
  </QueryClientProvider>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
