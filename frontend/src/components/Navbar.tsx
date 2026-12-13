import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-[#f8f8f6]/90 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5">
        <Link to="/" className="text-xl font-extrabold tracking-tight text-slate-900">
          Book<span className="text-[#00c853]">MySpot</span>
        </Link>

        <nav className="flex flex-wrap items-center gap-5 text-sm font-medium text-slate-700">
          {user && (
            <>
              <Link to="/events" className="hover:text-slate-950">
                Discover Events
              </Link>
              <Link to="/bookings" className="hover:text-slate-950">
                My Bookings
              </Link>
              {user.role === 'ADMIN' && (
                <Link to="/admin/events" className="font-semibold text-[#00a844] hover:text-[#008f39]">
                  Admin
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-full border border-slate-300 bg-white px-4 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
              >
                Sign Out
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
