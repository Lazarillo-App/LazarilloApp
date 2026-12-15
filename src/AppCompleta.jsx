// src/AppCompleta.jsx
// La app completa (todas las pantallas, ~4,5 MB). main.jsx la carga salvo en la página pública
// sin sesión, que va con LandingSola.jsx (Diego 14/12/2026, que la home cargue rápido para Google).
import { bootApplySavedPalette } from './tema/paletteBoot';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from './lib/reactQueryClient';
import { SearchProvider } from './servicios/searchContext.jsx';
import { APP_BASENAME } from './servicios/apiBase';
import App from './App.jsx';

// Contextos
import { AuthProvider }         from './context/AuthContext.jsx';
import { BusinessProvider }     from './context/BusinessContext.jsx';
import { BranchProvider }       from './context/BranchContext.jsx';
import { OrganizationProvider } from './context/OrganizationContext.jsx';
import { AccessProvider }       from './context/AccessContext.jsx';
import { ConfigProvider }       from './context/ConfigContext.jsx';

export function montar(root) {
  bootApplySavedPalette();
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BusinessProvider>
            <BranchProvider>
              <OrganizationProvider>
                <AccessProvider>
                  <ConfigProvider>
                    <BrowserRouter basename={APP_BASENAME}>
                      <SearchProvider>
                        <App />
                      </SearchProvider>
                    </BrowserRouter>
                  </ConfigProvider>
                </AccessProvider>
              </OrganizationProvider>
            </BranchProvider>
          </BusinessProvider>
        </AuthProvider>
      </QueryClientProvider>
    </React.StrictMode>
  );
}
