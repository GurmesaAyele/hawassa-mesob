import { lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import Home from './pages/Home';
import Institutions from './pages/Institutions';
import Services from './pages/Services';
import Contact from './pages/Contact';
import ServiceCatalogue from './pages/ServiceCatalogue';
import AboutUs from './pages/AboutUs';
import { NewsPage, VideosPage, AnnouncementsPage, GalleryPage } from './pages/AboutSectionPages';
import WhatsNew from './pages/WhatsNew';
import VIPPaymentCallback from './pages/VIPPaymentCallback';
import VIPPublicDashboard from './pages/VIPPublicDashboard';
import VipPwaApp from './pages/VipPwaApp';

const AdminDashboard = lazy(() => import('./pages/AdminDashboard'));

function RouteLoadingFallback() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#24458F] text-white">
      <div className="flex flex-col items-center gap-3">
        <div className="h-10 w-10 animate-spin rounded-full border-3 border-[#CB9D2A] border-t-transparent" />
        <p className="text-xs font-bold tracking-wider uppercase text-[#E6CA65]">Hawassa MESOB</p>
      </div>
    </div>
  );
}



import './App.css';

function App() {
  return (
    <Router>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<Home />} />
          <Route path="/institutions" element={<Institutions />} />
          <Route path="/services" element={<Services />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/service-catalogue" element={<ServiceCatalogue />} />
          <Route path="/about-us" element={<AboutUs />} />
          <Route path="/news" element={<NewsPage />} />
          <Route path="/videos" element={<VideosPage />} />
          <Route path="/announcements" element={<AnnouncementsPage />} />
          <Route path="/gallery" element={<GalleryPage />} />
          <Route path="/whats-new" element={<WhatsNew />} />
          <Route path="/vip" element={<VipPwaApp />} />
          <Route path="/vip/payment/callback" element={<VIPPaymentCallback />} />
          <Route path="/vip-dashboard" element={<VIPPublicDashboard />} />
          <Route path="/live-queue" element={<VIPPublicDashboard />} />
          <Route path="/admin" element={<AdminDashboard />} />
        </Routes>
      </Suspense>
    </Router>
  );
}

export default App;
