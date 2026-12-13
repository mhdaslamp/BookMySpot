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
    <header className="sticky top-0 z-20 border-b border-slate-800 bg-slate-950/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link to="/events" className="text-xl font-bold tracking-tight text-white">
          Book<span className="text-emerald-400">MySpot</span>
        </Link>

        <nav className="flex flex-wrap items-center gap-4 text-sm font-medium text-slate-300">
          {user ? (
            <>
              <Link to="/events" className="hover:text-white">
                Events
              </Link>
              <Link to="/bookings" className="hover:text-white">
                My Bookings
              </Link>
              {user.role === 'ADMIN' && (
                <Link to="/admin/events" className="text-emerald-400 hover:text-emerald-300">
                  Admin
                </Link>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="hover:text-white">
                Log In
              </Link>
              <Link
                to="/register"
                className="rounded-lg bg-emerald-500 px-3 py-1.5 text-slate-950 font-semibold hover:bg-emerald-400"
              >
                Register
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
