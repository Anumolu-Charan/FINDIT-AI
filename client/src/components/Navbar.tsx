import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Logo } from './Logo';

export function Navbar() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#050816]/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
        <Logo />

        <nav className="hidden items-center gap-7 text-sm font-medium text-slate-300 md:flex">
          <a href="#how-it-works" className="transition hover:text-white">
            How It Works
          </a>
          <a href="#ai-workflow" className="transition hover:text-white">
            AI Agents
          </a>
          <a href="#recent-items" className="transition hover:text-white">
            Recent Reports
          </a>
          <Link to="/browse" className="transition hover:text-white">
            Browse Items
          </Link>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <Link
              to="/dashboard"
              className="rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-glow transition hover:opacity-95"
            >
              Open Dashboard
            </Link>
          ) : (
            <>
              <Link
                to="/auth"
                className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 transition hover:bg-white/5 hover:text-white"
              >
                Sign In
              </Link>
              <Link
                to="/auth?mode=signup"
                className="rounded-xl bg-gradient-to-r from-violet-600 via-blue-600 to-cyan-500 px-4 py-2 text-sm font-semibold text-white shadow-glow transition hover:opacity-95"
              >
                Get Started
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg p-2 text-slate-300 hover:bg-white/5 md:hidden"
          aria-label="Toggle menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-white/10 bg-[#0B1023] px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm text-slate-300">
            <a href="#how-it-works" onClick={() => setOpen(false)} className="py-1.5 hover:text-white">
              How It Works
            </a>
            <a href="#ai-workflow" onClick={() => setOpen(false)} className="py-1.5 hover:text-white">
              AI Agents
            </a>
            <a href="#recent-items" onClick={() => setOpen(false)} className="py-1.5 hover:text-white">
              Recent Reports
            </a>
            <Link to="/browse" onClick={() => setOpen(false)} className="py-1.5 hover:text-white">
              Browse Items
            </Link>
            <div className="pt-2 border-t border-white/10 flex gap-2">
              {user ? (
                <Link
                  to="/dashboard"
                  onClick={() => setOpen(false)}
                  className="w-full rounded-xl bg-gradient-to-r from-violet-600 to-blue-600 px-4 py-2.5 text-center font-semibold text-white"
                >
                  Open Dashboard
                </Link>
              ) : (
                <>
                  <Link
                    to="/auth"
                    onClick={() => setOpen(false)}
                    className="flex-1 rounded-xl border border-white/10 px-4 py-2.5 text-center font-medium text-white"
                  >
                    Sign In
                  </Link>
                  <Link
                    to="/auth?mode=signup"
                    onClick={() => setOpen(false)}
                    className="flex-1 rounded-xl bg-gradient-to-r from-violet-600 to-cyan-500 px-4 py-2.5 text-center font-semibold text-white"
                  >
                    Sign Up
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
