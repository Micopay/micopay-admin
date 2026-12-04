import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ActivityPage } from './pages/Activity';
import { AgentsPage } from './pages/Agents';
import { OperationPage, OperationsPage } from './pages/Operations';
import { PeoplePage, SearchPage } from './pages/People';
import { PersonPage } from './pages/Person';
import { QueuePage } from './pages/Queue';
import './styles.css';

const router = createBrowserRouter([
  {
    element: <Layout />,
    children: [
      { index: true, element: <Navigate to="/personas" replace /> },
      { path: 'personas', element: <PeoplePage /> },
      { path: 'personas/:id', element: <PersonPage /> },
      { path: 'buscar', element: <SearchPage /> },
      { path: 'operaciones', element: <OperationsPage /> },
      { path: 'operaciones/:id', element: <OperationPage /> },
      { path: 'por-atender', element: <QueuePage /> },
      { path: 'agentes', element: <AgentsPage /> },
      { path: 'actividad', element: <ActivityPage /> },
      { path: '*', element: <p className="pad">Esta página no existe.</p> },
    ],
  },
]);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
