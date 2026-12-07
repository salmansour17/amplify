import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider } from './auth/AuthProvider.tsx';
import { createDemoAuthApi, demoSignInEnabled } from './auth/demo.ts';
import { createAuthApi } from './auth/supabase.ts';
import './i18n.ts';
import './index.css';
import { createAppRouter } from './router.tsx';

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

const router = createAppRouter();
const authApi = demoSignInEnabled() ? createDemoAuthApi() : createAuthApi();

createRoot(root).render(
  <StrictMode>
    <AuthProvider api={authApi}>
      <RouterProvider router={router} />
    </AuthProvider>
  </StrictMode>,
);
