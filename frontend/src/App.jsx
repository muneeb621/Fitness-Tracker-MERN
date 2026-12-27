import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import Workouts from './pages/Workouts';
import Routines from './pages/Routines';
import Nutrition from './pages/Nutrition';
import Progress from './pages/Progress';
import Achievements from './pages/Achievements';
import Reminders from './pages/Reminders';
import Support from './pages/Support';
import Settings from './pages/Settings';
import Community from './pages/Community';
import Profile from './pages/Profile';
import Privacy from './pages/Privacy';
import AppLayout from './layouts/AppLayout';
import ProtectedRoute from './components/ProtectedRoute';
import Reports from './pages/Reports';
import Chat from './pages/Chat';

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const App = () => (
  <>
    <ScrollToTop />
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route
        path="/app"
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Dashboard />} />
        <Route path="workouts" element={<Workouts />} />
        <Route path="routines" element={<Routines />} />
        <Route path="nutrition" element={<Nutrition />} />
        <Route path="progress" element={<Progress />} />
        <Route path="achievements" element={<Achievements />} />
        <Route path="reminders" element={<Reminders />} />
        <Route path="support" element={<Support />} />
        <Route path="community" element={<Community />} />
        <Route path="community/:id" element={<Profile />} />
        <Route path="reports" element={<Reports />} />
        <Route path="chat" element={<Chat />} />
        <Route path="settings" element={<Settings />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </>
);

export default App;
