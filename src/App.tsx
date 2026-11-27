import { useState } from 'react';
import { DashboardShell } from './components/DashboardShell';
import { Navbar } from './components/Navbar';
import { AuthProvider, getDashboardRouteForRole, useAuth } from './context/AuthContext';
import { AboutPage } from './pages/AboutPage';
import { AddDonationPage } from './pages/AddDonationPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { AvailableFoodPage } from './pages/AvailableFoodPage';
import { ContactPage } from './pages/ContactPage';
import { DonorDashboard } from './pages/DonorDashboard';
import { HomePage } from './pages/HomePage';
import { HowItWorksPage } from './pages/HowItWorksPage';
import { NgoDashboard } from './pages/NgoDashboard';
import { ReportsPage } from './pages/ReportsPage';
import { TrackingPage } from './pages/TrackingPage';
import { VolunteerDashboard } from './pages/VolunteerDashboard';
import { PageRoute } from './types';

function Footer({ onNavigate }: { onNavigate: (page: PageRoute) => void }) {
  return (
    <footer className="bg-white border-t border-slate-200 py-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6 text-xs text-slate-600">
        <div>
          <p className="text-sm font-bold text-[#111C16]">
            Food<span className="text-emerald-700">Bridge</span>
          </p>
          <p className="mt-1">
            Smart Food Collection and Donation Management System · &copy; 2026
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-5">
          <button
            type="button"
            onClick={() => onNavigate('available-food')}
            className="hover:text-[#111C16] cursor-pointer"
          >
            Available Food
          </button>
          <button
            type="button"
            onClick={() => onNavigate('tracking')}
            className="hover:text-[#111C16] cursor-pointer"
          >
            Live Tracking
          </button>
          <button
            type="button"
            onClick={() => onNavigate('reports')}
            className="hover:text-[#111C16] cursor-pointer"
          >
            Analytics
          </button>
          <button
            type="button"
            onClick={() => onNavigate('about')}
            className="hover:text-[#111C16] cursor-pointer"
          >
            System Blueprint
          </button>
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="hover:text-[#111C16] cursor-pointer"
          >
            Contact
          </button>
        </div>
      </div>
    </footer>
  );
}

function FoodBridgeRouter() {
  const { user } = useAuth();
  const [page, setPage] = useState<PageRoute>('home');

  const navigate = (next: PageRoute) => {
    setPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Dashboard / Operational views wrapped in DashboardShell when authenticated
  const isDashboardPage =
    page === 'admin-dashboard' ||
    page === 'donor-dashboard' ||
    page === 'volunteer-dashboard' ||
    page === 'ngo-dashboard' ||
    page === 'add-donation';

  const isMixedOperationalPage =
    user !== null &&
    (page === 'available-food' || page === 'tracking' || page === 'reports');

  if (isDashboardPage && !user) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar currentPage="login" onNavigate={navigate} />
        <main className="flex-1">
          <LoginPage onNavigate={navigate} />
        </main>
        <Footer onNavigate={navigate} />
      </div>
    );
  }

  if (user && (isDashboardPage || isMixedOperationalPage)) {
    let title = 'Dashboard';
    let content = <DonorDashboard onNavigate={navigate} />;

    if (page === 'admin-dashboard') {
      if (user.role !== 'admin') {
        title = 'Dashboard';
        content =
          user.role === 'donor' ? (
            <DonorDashboard onNavigate={navigate} />
          ) : user.role === 'volunteer' ? (
            <VolunteerDashboard />
          ) : (
            <NgoDashboard onNavigate={navigate} />
          );
      } else {
        title = 'Admin Dashboard';
        content = <AdminDashboard onNavigate={navigate} />;
      }
    } else if (page === 'donor-dashboard') {
      title = 'Donor Dashboard';
      content =
        user.role === 'donor' || user.role === 'admin' ? (
          <DonorDashboard onNavigate={navigate} />
        ) : (
          <AvailableFoodPage onNavigate={navigate} />
        );
    } else if (page === 'volunteer-dashboard') {
      title = 'Volunteer Dashboard';
      content = <VolunteerDashboard />;
    } else if (page === 'ngo-dashboard') {
      title = 'NGO / Receiver Dashboard';
      content = <NgoDashboard onNavigate={navigate} />;
    } else if (page === 'add-donation') {
      title = 'Add Food Donation';
      content =
        user.role === 'donor' || user.role === 'admin' ? (
          <AddDonationPage onNavigate={navigate} />
        ) : (
          <AvailableFoodPage onNavigate={navigate} />
        );
    } else if (page === 'available-food') {
      title = 'Available Surplus Food';
      content = <AvailableFoodPage onNavigate={navigate} />;
    } else if (page === 'tracking') {
      title = 'Food Collection Tracking';
      content = <TrackingPage />;
    } else if (page === 'reports') {
      title = 'Reports & Analytics';
      content = <ReportsPage />;
    }

    return (
      <DashboardShell currentPage={page} title={title} onNavigate={navigate}>
        {content}
      </DashboardShell>
    );
  }

  // Redirect already authenticated users visiting login/register
  const effectivePage: PageRoute =
    user && (page === 'login' || page === 'register')
      ? getDashboardRouteForRole(user.role)
      : page;

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Navbar currentPage={effectivePage} onNavigate={navigate} />
      <main className="flex-1">
        {effectivePage === 'home' && <HomePage onNavigate={navigate} />}
        {effectivePage === 'about' && <AboutPage onNavigate={navigate} />}
        {effectivePage === 'how-it-works' && <HowItWorksPage onNavigate={navigate} />}
        {effectivePage === 'login' && <LoginPage onNavigate={navigate} />}
        {effectivePage === 'register' && <RegisterPage onNavigate={navigate} />}
        {effectivePage === 'available-food' && <AvailableFoodPage onNavigate={navigate} />}
        {effectivePage === 'tracking' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
            <TrackingPage />
          </div>
        )}
        {effectivePage === 'reports' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
            <ReportsPage />
          </div>
        )}
        {effectivePage === 'contact' && <ContactPage />}
      </main>
      <Footer onNavigate={navigate} />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <FoodBridgeRouter />
    </AuthProvider>
  );
}
