import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import ChatBot from './components/ChatBot.jsx';

import Home from './pages/Home.jsx';
import Destinations from './pages/Destinations.jsx';
import DestinationDetail from './pages/DestinationDetail.jsx';
import Places from './pages/Places.jsx';
import PlaceDetail from './pages/PlaceDetail.jsx';
import Tours from './pages/Tours.jsx';
import TourDetail from './pages/TourDetail.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import ForgotPassword from './pages/ForgotPassword.jsx';
import ResetPassword from './pages/ResetPassword.jsx';
import VerifyEmail from './pages/VerifyEmail.jsx';
import Profile from './pages/Profile.jsx';
import MyBookings from './pages/MyBookings.jsx';
import BookingDetail from './pages/BookingDetail.jsx';
import SavedItems from './pages/SavedItems.jsx';
import NotFound from './pages/NotFound.jsx';

import AdminLayout from './pages/admin/AdminLayout.jsx';
import AdminOverview from './pages/admin/AdminOverview.jsx';
import AdminDestinations from './pages/admin/AdminDestinations.jsx';
import AdminTours from './pages/admin/AdminTours.jsx';
import AdminTourDepartures from './pages/admin/AdminTourDepartures.jsx';
import AdminBookings from './pages/admin/AdminBookings.jsx';
import AdminUsers from './pages/admin/AdminUsers.jsx';
import AdminPayments from './pages/admin/AdminPayments.jsx';
import AdminPromos from './pages/admin/AdminPromos.jsx';
import {
  AdminPlaces,
  AdminHotels,
  AdminRestaurants,
  AdminHospitals,
  AdminTransport,
  AdminFlights,
} from './pages/admin/AdminDirectories.jsx';

// New public pages for AI, safety, offline and language features.
import SafetyHub from './pages/SafetyHub.jsx';
import PlannerPage from './pages/PlannerPage.jsx';
import OfflineMode from './pages/OfflineMode.jsx';
import LanguageSwitcher from './pages/LanguageSwitcher.jsx';
import Translations from './pages/Translations.jsx';

// Travel-directory pages: flights, stays, dining, health, transport and money.
import Flights from './pages/Flights.jsx';
import Hotels from './pages/Hotels.jsx';
import HotelDetail from './pages/HotelDetail.jsx';
import Restaurants from './pages/Restaurants.jsx';
import Hospitals from './pages/Hospitals.jsx';
import Transport from './pages/Transport.jsx';
import Currency from './pages/Currency.jsx';
import AttractionsMap from './pages/AttractionsMap.jsx';

export default function App() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="w-full flex-1 pt-[72px] mx-auto max-w-page px-5 md:px-8">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/destinations" element={<Destinations />} />
          <Route path="/destinations/:slug" element={<DestinationDetail />} />
          <Route path="/places" element={<Places />} />
          <Route path="/places/:slug" element={<PlaceDetail />} />
          <Route path="/tours" element={<Tours />} />
          <Route path="/tours/:slug" element={<TourDetail />} />
          <Route path="/flights" element={<Flights />} />
          <Route path="/stays" element={<Hotels />} />
          <Route path="/stays/:slug" element={<HotelDetail />} />
          <Route path="/restaurants" element={<Restaurants />} />
          <Route path="/hospitals" element={<Hospitals />} />
          <Route path="/transport" element={<Transport />} />
          <Route path="/currency" element={<Currency />} />
          <Route path="/map" element={<AttractionsMap />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify-email" element={<VerifyEmail />} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/saved" element={<ProtectedRoute><SavedItems /></ProtectedRoute>} />
          <Route path="/bookings" element={<ProtectedRoute><MyBookings /></ProtectedRoute>} />
          <Route path="/bookings/:id" element={<ProtectedRoute><BookingDetail /></ProtectedRoute>} />

          <Route path="/admin" element={<ProtectedRoute roles={['admin', 'operator']}><AdminLayout /></ProtectedRoute>}>
            <Route index element={<AdminOverview />} />
            <Route path="destinations" element={<AdminDestinations />} />
            <Route path="tours" element={<AdminTours />} />
            <Route path="tours/:id/departures" element={<AdminTourDepartures />} />
            <Route path="bookings" element={<AdminBookings />} />
            <Route path="places" element={<AdminPlaces />} />
            <Route path="stays" element={<AdminHotels />} />
            <Route path="restaurants" element={<AdminRestaurants />} />
            <Route path="hospitals" element={<AdminHospitals />} />
            <Route path="transport" element={<AdminTransport />} />
            <Route path="flights" element={<AdminFlights />} />
            <Route path="promos" element={<AdminPromos />} />
            <Route path="users" element={<AdminUsers />} />
            <Route path="payments" element={<AdminPayments />} />
          </Route>

          {/* Public addition: AI assistant + safety-first content. */}
          <Route path="/safety" element={<SafetyHub />} />
          <Route path="/plan" element={<ProtectedRoute><PlannerPage /></ProtectedRoute>} />
          <Route path="/offline" element={<OfflineMode />} />
          <Route path="/language" element={<LanguageSwitcher />} />
          <Route path="/translations" element={<Translations />} />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <Footer />
      <ChatBot />
    </div>
  );
}
