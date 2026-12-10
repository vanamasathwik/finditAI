import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Sparkles,
  LayoutDashboard,
  SearchX,
  PackageCheck,
  GitCompare,
  FileText,
  Bell,
  User,
  ShieldCheck,
  Crown,
  LogOut,
  Menu,
  X,
  Globe,
  PlusCircle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';

export default function Navbar() {
  const { user, unreadCount, logout } = useAuth();
  const { lang, changeLanguage, t } = useLang();
  const location = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (path) => location.pathname === path || location.pathname.startsWith(path + '/');

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const navLinks = user
    ? [
        { to: '/dashboard', label: t('dashboard'), icon: LayoutDashboard },
        { to: '/lost-items', label: t('lostItems'), icon: SearchX },
        { to: '/found-items', label: t('foundItems'), icon: PackageCheck },
        { to: '/matches', label: t('smartMatches'), icon: GitCompare },
        { to: '/my-reports', label: t('myReports'), icon: FileText },
      ]
    : [];

  return (
    <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Link to={user ? '/dashboard' : '/'} className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-navy-900 via-electric-600 to-accent-600 flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition-transform">
              <Sparkles className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="font-display font-bold text-base tracking-tight text-navy-900 leading-none">
                FindIt <span className="text-electric-600">AI</span>
              </span>
              <span className="text-[10px] font-medium text-slate-400 tracking-wider uppercase mt-0.5">
                Campus Smart Recovery
              </span>
            </div>
          </Link>

          {user && (
            <nav className="hidden lg:flex items-center gap-1">
              {navLinks.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                      active
                        ? 'bg-navy-900 text-white'
                        : 'text-slate-600 hover:text-navy-900 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </Link>
                );
              })}

              {(user.role === 'campus_admin' || user.role === 'super_admin') && (
                <Link
                  to="/admin"
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive('/admin')
                      ? 'bg-accent-600 text-white'
                      : 'text-accent-600 hover:bg-purple-50'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  {t('adminPanel')}
                </Link>
              )}

              {user.role === 'super_admin' && (
                <Link
                  to="/super-admin"
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive('/super-admin')
                      ? 'bg-navy-900 text-amber-300'
                      : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Crown className="w-4 h-4 text-amber-500" />
                  {t('superAdmin')}
                </Link>
              )}
            </nav>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          {/* Language Switcher */}
          <div className="hidden sm:flex items-center gap-1 bg-slate-100 rounded-lg p-1 text-xs font-semibold">
            <Globe className="w-3.5 h-3.5 text-slate-500 ml-1" />
            {['en', 'hi', 'te'].map((code) => (
              <button
                key={code}
                onClick={() => changeLanguage(code)}
                className={`px-2 py-0.5 rounded-md uppercase transition-colors ${
                  lang === code ? 'bg-white text-navy-900 shadow-sm' : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          {user ? (
            <>
              <Link
                to="/report-lost"
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-electric-600 text-white hover:bg-electric-700 transition-colors"
              >
                <PlusCircle className="w-3.5 h-3.5" />
                Report
              </Link>

              <Link
                to="/notifications"
                className={`relative p-2 rounded-xl border transition-colors ${
                  isActive('/notifications')
                    ? 'bg-blue-50 border-blue-200 text-electric-600'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </Link>

              <Link
                to="/profile"
                className="hidden sm:flex items-center gap-2 pl-2 pr-3 py-1 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors"
              >
                <div className="w-7 h-7 rounded-lg bg-navy-900 text-white text-xs font-bold flex items-center justify-center">
                  {user.fullName?.[0]?.toUpperCase() || 'U'}
                </div>
                <div className="text-left leading-tight">
                  <div className="text-xs font-semibold text-slate-900 max-w-[100px] truncate">{user.fullName}</div>
                  <div className="text-[10px] text-slate-500 capitalize">{user.role.replace('_', ' ')}</div>
                </div>
              </Link>

              <button
                onClick={handleLogout}
                className="hidden sm:inline-flex p-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login" className="btn-secondary py-2 px-3.5 text-xs">
                Log in
              </Link>
              <Link to="/signup" className="btn-primary py-2 px-3.5 text-xs">
                Get Started
              </Link>
            </div>
          )}

          {user && (
            <button
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Drawer */}
      {user && mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {navLinks.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium ${
                  isActive(item.to) ? 'bg-navy-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </Link>
            );
          })}
          <Link
            to="/report-lost"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-electric-600 hover:bg-blue-50"
          >
            <PlusCircle className="w-4 h-4" />
            {t('reportLost')}
          </Link>
          <Link
            to="/report-found"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-emerald-700 hover:bg-emerald-50"
          >
            <PackageCheck className="w-4 h-4" />
            {t('reportFound')}
          </Link>
          {(user.role === 'campus_admin' || user.role === 'super_admin') && (
            <Link
              to="/admin"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-accent-600 hover:bg-purple-50"
            >
              <ShieldCheck className="w-4 h-4" />
              {t('adminPanel')}
            </Link>
          )}
          {user.role === 'super_admin' && (
            <Link
              to="/super-admin"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-sm font-medium text-amber-700 hover:bg-amber-50"
            >
              <Crown className="w-4 h-4" />
              {t('superAdmin')}
            </Link>
          )}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            <Link
              to="/profile"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 text-sm font-medium text-slate-700"
            >
              <User className="w-4 h-4" />
              {t('profile')}
            </Link>
            <button onClick={handleLogout} className="text-sm font-semibold text-rose-600 flex items-center gap-1">
              <LogOut className="w-4 h-4" /> Sign Out
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

