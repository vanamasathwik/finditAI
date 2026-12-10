import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  SearchX,
  PackageCheck,
  GitCompare,
  CheckCircle2,
  Sparkles,
  Search,
  MapPin,
  Calendar,
  ArrowUpRight,
  Clock,
  Plus,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import api from '../lib/api';

export default function DashboardPage() {
  const { user } = useAuth();
  const { t } = useLang();
  const [stats, setStats] = useState({
    myLostCount: 0,
    myFoundCount: 0,
    potentialMatchesCount: 0,
    recoveredCount: 0,
  });
  const [matches, setMatches] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [aiMode, setAiMode] = useState('demo-fallback');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [reportsRes, matchesRes, healthRes, notifRes] = await Promise.all([
          api.get('/items/my-reports'),
          api.get('/matches'),
          api.get('/health'),
          api.get('/notifications'),
        ]);
        setStats(reportsRes.data.stats);
        setMatches(matchesRes.data.matches || []);
        setAiMode(healthRes.data.aiMode || 'demo-fallback');

        const acts = [];
        for (const l of (reportsRes.data.lostItems || []).slice(0, 3)) {
          acts.push({
            id: l.itemId,
            title: `Reported lost: ${l.itemName}`,
            sub: `${l.lastSeenLocation} • ${l.status}`,
            time: l.createdAt,
            type: 'lost',
          });
        }
        for (const f of (reportsRes.data.foundItems || []).slice(0, 3)) {
          acts.push({
            id: f.itemId,
            title: `Reported found: ${f.itemName}`,
            sub: `${f.foundLocation} • ${f.status}`,
            time: f.createdAt,
            type: 'found',
          });
        }
        for (const n of (notifRes.data.notifications || []).slice(0, 3)) {
          acts.push({
            id: n.notificationId,
            title: n.title,
            sub: n.message,
            time: n.createdAt,
            type: 'notif',
          });
        }
        acts.sort((a, b) => new Date(b.time) - new Date(a.time));
        setRecentActivity(acts.slice(0, 6));
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleSmartSearch = async (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    try {
      const { data } = await api.post('/items/smart-search', { query: searchQuery });
      setSearchResults(data);
    } catch {
      // ignore
    } finally {
      setSearching(false);
    }
  };

  const cards = [
    { label: t('myLostReports'), value: stats.myLostCount, icon: SearchX, color: 'text-rose-600 bg-rose-50' },
    { label: t('myFoundReports'), value: stats.myFoundCount, icon: PackageCheck, color: 'text-sky-600 bg-sky-50' },
    { label: t('potentialMatches'), value: stats.potentialMatchesCount, icon: GitCompare, color: 'text-electric-600 bg-blue-50' },
    { label: t('recoveredItems'), value: stats.recoveredCount, icon: CheckCircle2, color: 'text-emerald-600 bg-emerald-50' },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Header & Quick Actions */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-display font-bold text-navy-900">
                Welcome back, {user?.fullName?.split(' ')[0]}
              </h1>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${
                  aiMode === 'gemini-vision'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-purple-50 text-accent-600 border-purple-200'
                }`}
              >
                {aiMode === 'gemini-vision' ? 'Gemini Vision Active' : 'Demo AI Mode (Local Multi-Agent)'}
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-1">
              {user?.department} • ID: {user?.studentId}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link to="/report-lost" className="btn-electric">
              <Plus className="w-4 h-4" />
              {t('reportLost')}
            </Link>
            <Link to="/report-found" className="btn-secondary">
              <Plus className="w-4 h-4" />
              {t('reportFound')}
            </Link>
          </div>
        </div>

        {/* Smart Natural Language Search */}
        <div className="saas-card p-5 bg-gradient-to-r from-navy-900 via-navy-800 to-slate-900 text-white border-navy-800">
          <div className="flex items-center gap-2 text-xs font-semibold text-blue-300 mb-2.5">
            <Sparkles className="w-3.5 h-3.5" />
            AI Smart Natural-Language Search
          </div>
          <form onSubmit={handleSmartSearch} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('smartSearchPlaceholder')}
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white/10 border border-white/15 text-sm text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-400/40"
              />
            </div>
            <button type="submit" disabled={searching} className="btn-electric px-5">
              {searching ? 'Searching...' : 'Smart Search'}
            </button>
          </form>

          {searchResults && (
            <div className="mt-4 pt-4 border-t border-white/10 space-y-3">
              <div className="flex items-center justify-between text-xs text-slate-300">
                <span>
                  Found <strong>{searchResults.results.length}</strong> semantic results
                  {searchResults.parsedIntent?.detectedCategory && ` • Category: ${searchResults.parsedIntent.detectedCategory}`}
                  {searchResults.parsedIntent?.detectedColour && ` • Colour: ${searchResults.parsedIntent.detectedColour}`}
                </span>
                <button onClick={() => setSearchResults(null)} className="text-blue-300 hover:underline">
                  Clear
                </button>
              </div>
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {searchResults.results.slice(0, 6).map((r) => (
                  <div key={`${r.type}-${r.item.itemId}`} className="bg-white/10 rounded-xl p-3 flex items-center gap-3">
                    {r.item.imageUrl && (
                      <img src={r.item.imageUrl} alt={r.item.itemName} className="w-12 h-12 rounded-lg object-cover bg-white" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-white truncate">{r.item.itemName}</div>
                      <div className="text-[11px] text-slate-300 truncate">
                        {r.type.toUpperCase()} • {r.item.foundLocation || r.item.lastSeenLocation}
                      </div>
                      <div className="text-[10px] font-semibold text-emerald-300 mt-0.5">{r.relevance}% Relevance</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 4 Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {cards.map((card, i) => {
            const Icon = card.icon;
            return (
              <motion.div
                key={card.label}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                className="saas-card p-5 flex items-start justify-between"
              >
                <div>
                  <div className="text-xs font-medium text-slate-500">{card.label}</div>
                  <div className="text-3xl font-display font-bold text-navy-900 mt-1.5">
                    {loading ? '—' : card.value}
                  </div>
                </div>
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${card.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </motion.div>
            );
          })}
        </div>

        <div className="grid lg:grid-cols-12 gap-8">
          {/* AI-Powered Potential Matches */}
          <div className="lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-display font-bold text-navy-900 flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-electric-600" />
                {t('aiPotentialMatches')}
              </h2>
              <Link to="/matches" className="text-xs font-semibold text-electric-600 hover:underline flex items-center gap-1">
                View all matches <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {matches.length === 0 ? (
              <div className="saas-card p-8 text-center space-y-2">
                <p className="text-sm font-semibold text-slate-700">No potential matches yet</p>
                <p className="text-xs text-slate-500">
                  Report a lost or found item and our Smart Matching Agent will automatically scan for matches.
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 gap-4">
                {matches.slice(0, 4).map((m) => (
                  <div key={m.matchId} className="saas-card-hover overflow-hidden flex flex-col">
                    <div className="h-40 bg-slate-100 relative overflow-hidden">
                      {m.foundItem?.imageUrl ? (
                        <img
                          src={m.foundItem.imageUrl}
                          alt={m.foundItem.itemName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-slate-400 text-xs">
                          No Image
                        </div>
                      )}
                      <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full bg-navy-900/90 text-white text-xs font-bold shadow">
                        {m.finalMatchScore}% Match
                      </div>
                      <div className="absolute bottom-3 left-3">
                        <StatusBadge status={m.matchStatus} />
                      </div>
                    </div>

                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        <h3 className="font-display font-bold text-sm text-navy-900 line-clamp-1">
                          {m.foundItem?.itemName || m.lostItem?.itemName}
                        </h3>
                        <div className="mt-2 space-y-1 text-xs text-slate-500">
                          <div className="flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-slate-400" />
                            Found at: {m.foundItem?.foundLocation || 'Campus'}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            {m.foundItem?.foundDate
                              ? new Date(m.foundItem.foundDate).toLocaleDateString()
                              : 'Recent'}
                          </div>
                        </div>
                      </div>

                      <Link to={`/matches/${m.matchId}`} className="btn-primary w-full py-2 text-xs">
                        {t('viewMatch')}
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Recent Activity */}
          <div className="lg:col-span-4 space-y-4">
            <h2 className="text-lg font-display font-bold text-navy-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-slate-500" />
              Recent Activity
            </h2>
            <div className="saas-card p-5 divide-y divide-slate-100">
              {recentActivity.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">No recent activity recorded yet.</p>
              ) : (
                recentActivity.map((act) => (
                  <div key={act.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                    <div className="text-xs font-semibold text-navy-900 line-clamp-1">{act.title}</div>
                    <div className="text-[11px] text-slate-500 line-clamp-2">{act.sub}</div>
                    <div className="text-[10px] text-slate-400">
                      {new Date(act.time).toLocaleString()}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

