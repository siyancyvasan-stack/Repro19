import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Navigate, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';

const LoginPage = lazy(() => import('./pages/LoginPage').then((module) => ({ default: module.LoginPage })));
const FactoryDashboardPage = lazy(() => import('./pages/FactoryDashboardPage').then((module) => ({ default: module.FactoryDashboardPage })));
const FactoryPortalPage = lazy(() => import('./pages/FactoryPortalPage').then((module) => ({ default: module.FactoryPortalPage })));
const MobileSessionPage = lazy(() => import('./pages/MobileSessionPage').then((module) => ({ default: module.MobileSessionPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((module) => ({ default: module.ProfilePage })));
const SalesPersonsPage = lazy(() => import('./pages/SalesPersonsPage').then((module) => ({ default: module.SalesPersonsPage })));
const OrdersPage = lazy(() => import('./pages/OrdersPage').then((module) => ({ default: module.OrdersPage })));
const ProductionPage = lazy(() => import('./pages/ProductionPage').then((module) => ({ default: module.ProductionPage })));
const ProductsPage = lazy(() => import('./pages/ProductsPage').then((module) => ({ default: module.ProductsPage })));
const InventoryPage = lazy(() => import('./pages/InventoryPage').then((module) => ({ default: module.InventoryPage })));
const MembersPage = lazy(() => import('./pages/MembersPage').then((module) => ({ default: module.MembersPage })));
const DispatchPage = lazy(() => import('./pages/DispatchPage').then((module) => ({ default: module.DispatchPage })));
const SalesTrackingPage = lazy(() => import('./pages/SalesTrackingPage').then((module) => ({ default: module.SalesTrackingPage })));
const RetailersPage = lazy(() => import('./pages/RetailersPage').then((module) => ({ default: module.RetailersPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((module) => ({ default: module.ReportsPage })));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage').then((module) => ({ default: module.NotificationsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((module) => ({ default: module.SettingsPage })));
const InvoiceManagementPage = lazy(() => import('./pages/InvoiceManagementPage').then((module) => ({ default: module.InvoiceManagementPage })));
const InvoiceViewPage = lazy(() => import('./pages/InvoiceViewPage').then((module) => ({ default: module.InvoiceViewPage })));

const LoadingPortal = () => (
  <div className="min-h-[100dvh] grid place-items-center bg-slate-950 text-sm font-semibold text-cyan-300">
    Loading Reproutes Factory…
  </div>
);

const factoryRoute = (section: string) => (
  <ProtectedRoute allowedRole="factory_manager" loginPath="/login">
    <FactoryPortalPage section={section} />
  </ProtectedRoute>
);

export default function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <Router>
          <ErrorBoundary portalName="Factory">
            <Suspense fallback={<LoadingPortal />}>
              <Routes>
                <Route path="/" element={<Navigate to="/login" replace />} />
                <Route path="/login" element={<LoginPage portal="factory" />} />
                <Route path="/mobile/session" element={<MobileSessionPage />} />
                <Route path="/profile" element={<ProtectedRoute allowedRole="factory_manager" loginPath="/login"><ProfilePage /></ProtectedRoute>} />
                <Route path="/sales-persons" element={<ProtectedRoute allowedRole="factory_manager" loginPath="/login"><SalesPersonsPage /></ProtectedRoute>} />
                <Route path="/orders" element={<ProtectedRoute allowedRole="factory_manager" loginPath="/login"><OrdersPage /></ProtectedRoute>} />
                <Route path="/production" element={<ProtectedRoute allowedRole="factory_manager" loginPath="/login"><ProductionPage /></ProtectedRoute>} />
                <Route path="/products" element={<ProtectedRoute allowedRole="factory_manager" loginPath="/login"><ProductsPage /></ProtectedRoute>} />
                <Route path="/inventory" element={<ProtectedRoute allowedRole="factory_manager" loginPath="/login"><InventoryPage /></ProtectedRoute>} />
                <Route path="/members" element={<ProtectedRoute allowedRole="factory_manager" loginPath="/login"><MembersPage /></ProtectedRoute>} />
                <Route path="/dispatch" element={<ProtectedRoute allowedRole="factory_manager" loginPath="/login"><DispatchPage /></ProtectedRoute>} />
                <Route path="/sales-tracking" element={<ProtectedRoute allowedRole="factory_manager" loginPath="/login"><SalesTrackingPage /></ProtectedRoute>} />
                <Route path="/retailers" element={<ProtectedRoute allowedRole="factory_manager" loginPath="/login"><RetailersPage /></ProtectedRoute>} />
                <Route path="/reports" element={<ProtectedRoute allowedRole="factory_manager" loginPath="/login"><ReportsPage /></ProtectedRoute>} />
                <Route path="/notifications" element={<ProtectedRoute allowedRole="factory_manager" loginPath="/login"><NotificationsPage /></ProtectedRoute>} />
                <Route path="/settings" element={<ProtectedRoute allowedRole="factory_manager" loginPath="/login"><SettingsPage /></ProtectedRoute>} />
                <Route path="/invoices" element={<ProtectedRoute allowedRole="factory_manager" loginPath="/login"><InvoiceManagementPage /></ProtectedRoute>} />
                <Route path="/domain/invoice/:id" element={<InvoiceViewPage />} />
                <Route path="/invoice/:id" element={<InvoiceViewPage />} />

                <Route path="/dashboard" element={<ProtectedRoute allowedRole="factory_manager" loginPath="/login"><FactoryDashboardPage /></ProtectedRoute>} />
                <Route path="/contacts" element={factoryRoute('contacts')} />

                <Route path="*" element={<Navigate to="/dashboard" replace />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </Router>
      </ToastProvider>
    </AuthProvider>
  );
}
