import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import LoginPage from './pages/LoginPage';
import HomePage from './pages/HomePage';
import MemoryJournal from './pages/MemoryJournal';
import MemoryDetail from './pages/MemoryDetail';
import RestaurantJournal from './pages/RestaurantJournal';

function ProtectedApp() {
  const { user } = useAuth();
  if (!user) return <LoginPage />;
  return (
    <div className="app-shell">
      <div className="page-content">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/memories" element={<MemoryJournal />} />
          <Route path="/memories/:id" element={<MemoryDetail />} />
          <Route path="/restaurants" element={<RestaurantJournal />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      <Navbar />
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <ProtectedApp />
    </HashRouter>
  );
}
