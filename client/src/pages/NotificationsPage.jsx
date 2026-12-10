import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Sparkles, ShieldCheck, QrCode, PackageCheck } from 'lucide-react';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';

const TYPE_META = {
  potential_match: { label: 'Potential Match', icon: Sparkles, color: 'text-electric-600 bg-blue-50' },
  verification_request: { label: 'Verification Request', icon: ShieldCheck, color: 'text-accent-600 bg-purple-50' },
  verification_completed: { label: 'Verification Result', icon: ShieldCheck, color: 'text-emerald-600 bg-emerald-50' },
  collection_request: { label: 'Collection Ready', icon: QrCode, color: 'text-indigo-600 bg-indigo-50' },
  recovery_confirmation: { label: 'Recovered', icon: PackageCheck, color: 'text-emerald-700 bg-emerald-100' },
  system: { label: 'System', icon: Bell, color: 'text-slate-600 bg-slate-100' },
};

export default function NotificationsPage() {
  const { setUnreadCount } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [filterType, setFilterType] = useState('all');
  const [loading, setLoading] = useState(true);

  const loadNotifications = async (type = filterType) => {
    setLoading(true);
    try {
      const { data } = await api.get('/notifications', { params: { type } });
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifications(filterType);
  }, [filterType]);

  const markRead = async (id) => {
    await api.patch(`/notifications/${id}/read`);
    loadNotifications(filterType);
  };

  const markAllRead = async () => {
    await api.patch('/notifications/read-all');
    loadNotifications(filterType);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-electric-600">
              Module 8 • Notification Agent
            </span>
            <h1 className="text-2xl font-display font-bold text-navy-900 mt-1">Notification Center</h1>
          </div>
          <button onClick={markAllRead} className="btn-secondary text-xs">
            <CheckCheck className="w-4 h-4 text-emerald-600" />
            Mark all as read
          </button>
        </div>

        {/* Category Filters */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'all', label: 'All' },
            { id: 'potential_match', label: 'Potential Matches' },
            { id: 'verification_request', label: 'Verification Requests' },
            { id: 'verification_completed', label: 'Verification Results' },
            { id: 'collection_request', label: 'Collection' },
            { id: 'recovery_confirmation', label: 'Recovery Confirmed' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFilterType(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                filterType === tab.id
                  ? 'bg-navy-900 text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="saas-card divide-y divide-slate-100">
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading notifications...</div>
          ) : notifications.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">No notifications in this category.</div>
          ) : (
            notifications.map((n) => {
              const meta = TYPE_META[n.type] || TYPE_META.system;
              const Icon = meta.icon;
              return (
                <div
                  key={n.notificationId}
                  className={`p-5 flex items-start gap-4 transition-colors ${
                    n.isRead ? 'bg-white' : 'bg-blue-50/40'
                  }`}
                >
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${meta.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      {!n.isRead && <span className="w-2 h-2 rounded-full bg-electric-600 shrink-0" />}
                      <span className="text-sm font-bold text-navy-900">{n.title}</span>
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{n.message}</p>
                    <div className="flex items-center gap-4 pt-1 text-[11px] text-slate-400">
                      <span>{new Date(n.createdAt).toLocaleString()}</span>
                      {n.relatedMatchId && (
                        <Link to={`/matches/${n.relatedMatchId}`} className="text-electric-600 font-semibold hover:underline">
                          Open Match →
                        </Link>
                      )}
                      {!n.isRead && (
                        <button onClick={() => markRead(n.notificationId)} className="text-slate-500 hover:text-navy-900 font-medium">
                          Mark as read
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </main>
    </div>
  );
}

