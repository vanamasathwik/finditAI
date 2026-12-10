import React, { useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
} from 'recharts';
import {
  ShieldCheck,
  Activity,
  Users,
  FileSpreadsheet,
  GitCompare,
  BarChart3,
  CheckCircle,
  XCircle,
  RefreshCw,
  Flame,
  Lightbulb,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import StatusBadge from '../components/StatusBadge';
import api from '../lib/api';

export default function AdminDashboardPage() {
  const [tab, setTab] = useState('analytics');
  const [analytics, setAnalytics] = useState(null);
  const [reports, setReports] = useState({ lostItems: [], foundItems: [] });
  const [verifications, setVerifications] = useState([]);
  const [matches, setMatches] = useState([]);
  const [users, setUsers] = useState([]);
  const [agentLogs, setAgentLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState('');

  const loadAll = async () => {
    try {
      const [anaRes, repRes, verRes, mthRes, usrRes, logRes] = await Promise.all([
        api.get('/admin/analytics'),
        api.get('/admin/reports'),
        api.get('/admin/verifications'),
        api.get('/matches'),
        api.get('/admin/users'),
        api.get('/admin/agent-logs'),
      ]);
      setAnalytics(anaRes.data);
      setReports(repRes.data);
      setVerifications(verRes.data.verifications || []);
      setMatches(mthRes.data.matches || []);
      setUsers(usrRes.data.users || []);
      setAgentLogs(logRes.data.logs || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleReview = async (verificationId, decision) => {
    setActionMsg('');
    try {
      await api.post(`/admin/verifications/${verificationId}/review`, {
        decision,
        reviewNotes:
          decision === 'Approved'
            ? 'Verified by Campus Administrator against confidential finder evidence.'
            : 'Claim rejected due to mismatch with confidential item records.',
      });
      setActionMsg(`Verification ${verificationId} ${decision.toLowerCase()}.`);
      loadAll();
    } catch (err) {
      setActionMsg(err.response?.data?.error || 'Review action failed.');
    }
  };

  const handleToggleUser = async (userId, isActive) => {
    await api.patch(`/admin/users/${userId}/status`, { isActive: !isActive });
    loadAll();
  };

  const handleItemStatus = async (type, itemId, status) => {
    await api.patch(`/admin/items/${type}/${itemId}/status`, { status });
    loadAll();
  };

  const kpis = analytics?.kpis || {
    totalLost: 0,
    totalFound: 0,
    activeMatches: 0,
    pendingVerifications: 0,
    recoveredItems: 0,
    recoverySuccessRate: 0,
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-accent-600">
              Module 9 • Campus Administrator Console
            </span>
            <h1 className="text-2xl font-display font-bold text-navy-900 mt-1">
              Operations, Analytics &amp; Multi-Agent Monitor
            </h1>
          </div>
          <button onClick={loadAll} className="btn-secondary text-xs">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh Live Data
          </button>
        </div>

        {actionMsg && (
          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-xs font-semibold text-navy-900">
            {actionMsg}
          </div>
        )}

        {/* 6 KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          {[
            { label: 'Total Lost Items', val: kpis.totalLost, cls: 'text-rose-600' },
            { label: 'Total Found Items', val: kpis.totalFound, cls: 'text-sky-600' },
            { label: 'Active Matches', val: kpis.activeMatches, cls: 'text-electric-600' },
            { label: 'Pending Verifications', val: kpis.pendingVerifications, cls: 'text-accent-600' },
            { label: 'Recovered Items', val: kpis.recoveredItems, cls: 'text-emerald-600' },
            { label: 'Recovery Rate', val: `${kpis.recoverySuccessRate}%`, cls: 'text-navy-900' },
          ].map((k) => (
            <div key={k.label} className="saas-card p-4">
              <div className="text-[11px] font-medium text-slate-500">{k.label}</div>
              <div className={`text-2xl font-display font-extrabold mt-1 ${k.cls}`}>
                {loading ? '—' : k.val}
              </div>
            </div>
          ))}
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          {[
            { id: 'analytics', label: 'Analytics & Insights', icon: BarChart3 },
            { id: 'agents', label: `Live AI Agent Monitor (${agentLogs.length})`, icon: Activity },
            { id: 'verifications', label: `Verifications (${verifications.length})`, icon: ShieldCheck },
            { id: 'reports', label: 'Reports Management', icon: FileSpreadsheet },
            { id: 'matches', label: `AI Matches (${matches.length})`, icon: GitCompare },
            { id: 'users', label: `Users (${users.length})`, icon: Users },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  tab === item.id
                    ? 'bg-navy-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Tab 1: Analytics & Insights */}
        {tab === 'analytics' && analytics && (
          <div className="space-y-6">
            <div className="grid lg:grid-cols-2 gap-6">
              <div className="saas-card p-5 space-y-4">
                <h3 className="font-display font-bold text-sm text-navy-900">Lost Items by Category</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.charts.lostByCategory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#2563EB" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="saas-card p-5 space-y-4">
                <h3 className="font-display font-bold text-sm text-navy-900">Found Items by Category</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.charts.foundByCategory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#7C3AED" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="saas-card p-5 space-y-4">
                <h3 className="font-display font-bold text-sm text-navy-900">Monthly Reports &amp; Recovery Trends</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={analytics.charts.monthlyTrends}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Area type="monotone" dataKey="lost" stroke="#2563EB" fill="#DBEAFE" name="Lost" />
                      <Area type="monotone" dataKey="found" stroke="#7C3AED" fill="#EDE9FE" name="Found" />
                      <Area type="monotone" dataKey="recovered" stroke="#10B981" fill="#D1FAE5" name="Recovered" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="saas-card p-5 space-y-4">
                <h3 className="font-display font-bold text-sm text-navy-900">AI Matching Performance Distribution</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={analytics.charts.aiPerformance}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="band" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#0B1437" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* AI Insights & Campus Heatmap */}
            <div className="grid md:grid-cols-2 gap-6">
              <div className="saas-card p-6 space-y-4">
                <div className="flex items-center gap-2 font-display font-bold text-sm text-navy-900">
                  <Lightbulb className="w-4 h-4 text-amber-500" />
                  AI Platform Insights
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-slate-500">Most Commonly Lost</div>
                    <div className="font-bold text-navy-900 mt-1">{analytics.insights.topLostCategory}</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <div className="text-slate-500">Avg. Recovery Time</div>
                    <div className="font-bold text-navy-900 mt-1">{analytics.insights.avgRecoveryHours || 1} hrs</div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 col-span-2">
                    <div className="text-slate-500">Average AI Match Score</div>
                    <div className="font-bold text-electric-600 mt-1">{analytics.insights.avgMatchScore}% confidence</div>
                  </div>
                </div>
              </div>

              <div className="saas-card p-6 space-y-4">
                <div className="flex items-center gap-2 font-display font-bold text-sm text-navy-900">
                  <Flame className="w-4 h-4 text-orange-500" />
                  Frequently Reported Campus Locations
                </div>
                <div className="space-y-2.5">
                  {(analytics.insights.topHotspots || []).map((loc) => (
                    <div key={loc.location} className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50">
                      <span className="font-semibold text-navy-900">{loc.location}</span>
                      <span className="font-mono font-bold text-electric-600">{loc.count} reports</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Live AI Agent Activity Monitor */}
        {tab === 'agents' && (
          <div className="saas-card overflow-hidden">
            <div className="px-6 py-4 bg-navy-900 text-white flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                Live AI Agent Workflow Activity Monitor
              </div>
              <span className="text-xs text-slate-300">Real MongoDB workflow events</span>
            </div>
            <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
              {agentLogs.map((log) => (
                <div key={log.logId} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-navy-900">{log.agentName}:</span>
                      <span className="text-slate-700 font-medium">{log.action}</span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[10px] text-slate-500">
                        {log.mode}
                      </span>
                    </div>
                    {log.details && <div className="text-slate-500">{log.details}</div>}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 shrink-0">
                    {log.durationMs ? `${log.durationMs}ms • ` : ''}
                    {new Date(log.createdAt).toLocaleTimeString()}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Tab 3: Verification Review Queue */}
        {tab === 'verifications' && (
          <div className="space-y-4">
            {verifications.length === 0 ? (
              <div className="saas-card p-8 text-center text-sm text-slate-500">No verification records yet.</div>
            ) : (
              verifications.map((v) => (
                <div key={v.verificationId} className="saas-card p-5 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-xs font-mono text-slate-400">{v.verificationId} • Match {v.matchId}</span>
                      <h3 className="font-display font-bold text-base text-navy-900">
                        Claimant: {v.claimant?.fullName || v.claimantId} ({v.claimant?.email})
                      </h3>
                      <div className="text-xs text-slate-500">
                        Item: {v.foundItem?.itemName} • AI Verification Confidence: <strong>{v.aiConfidence}%</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={v.verificationResult} />
                      <StatusBadge status={v.adminReviewStatus} />
                    </div>
                  </div>

                  {/* Confidential Finder Truth vs Claimant Answers (Admin Only!) */}
                  <div className="grid md:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                    <div className="space-y-1">
                      <div className="font-bold text-purple-800 uppercase tracking-wider text-[10px]">
                        Finder Confidential Ground Truth (Admin Only)
                      </div>
                      <p className="text-slate-800 font-medium">
                        {v.foundItem?.confidentialCharacteristics || 'None provided'}
                      </p>
                      <p className="text-slate-500">Brand: {v.foundItem?.brand} | Notes: {v.foundItem?.additionalObservations}</p>
                    </div>
                    <div className="space-y-1.5">
                      <div className="font-bold text-navy-900 uppercase tracking-wider text-[10px]">
                        Claimant Submitted Answers
                      </div>
                      {(v.submittedAnswers || []).map((ans) => (
                        <div key={ans.questionId} className="text-slate-700">
                          <strong>{ans.questionId}:</strong> {ans.answerText}{' '}
                          <span className="text-[10px] font-mono text-slate-400">({ans.score}%)</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {v.adminReviewStatus === 'Pending Review' && (
                    <div className="flex justify-end gap-2.5">
                      <button
                        onClick={() => handleReview(v.verificationId, 'Rejected')}
                        className="btn-secondary text-xs text-rose-600 border-rose-200 hover:bg-rose-50"
                      >
                        <XCircle className="w-4 h-4" /> Reject Claim
                      </button>
                      <button
                        onClick={() => handleReview(v.verificationId, 'Approved')}
                        className="btn-electric text-xs"
                      >
                        <CheckCircle className="w-4 h-4" /> Approve &amp; Issue QR Pass
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 4: Reports Management */}
        {tab === 'reports' && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="saas-card p-5 space-y-3">
              <h3 className="font-display font-bold text-sm text-navy-900">Lost Item Reports ({reports.lostItems.length})</h3>
              <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                {reports.lostItems.map((item) => (
                  <div key={item.itemId} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-navy-900 truncate">{item.itemName}</div>
                      <div className="text-slate-500">{item.lastSeenLocation} • {item.category}</div>
                    </div>
                    <select
                      value={item.status}
                      onChange={(e) => handleItemStatus('lost', item.itemId, e.target.value)}
                      className="px-2 py-1 rounded-lg border border-slate-200 text-xs bg-white"
                    >
                      {['Lost', 'Potential Match', 'Verification Pending', 'Awaiting Collection', 'Recovered', 'Rejected'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="saas-card p-5 space-y-3">
              <h3 className="font-display font-bold text-sm text-navy-900">Found Item Reports ({reports.foundItems.length})</h3>
              <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
                {reports.foundItems.map((item) => (
                  <div key={item.itemId} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-bold text-navy-900 truncate">{item.itemName}</div>
                      <div className="text-slate-500">{item.foundLocation} • {item.category}</div>
                    </div>
                    <select
                      value={item.status}
                      onChange={(e) => handleItemStatus('found', item.itemId, e.target.value)}
                      className="px-2 py-1 rounded-lg border border-slate-200 text-xs bg-white"
                    >
                      {['Found', 'Potential Match', 'Awaiting Collection', 'Recovered', 'Rejected'].map((s) => (
                        <option key={s} value={s}>{s}</option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab 5: Matches Monitor */}
        {tab === 'matches' && (
          <div className="saas-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="p-3.5">Match ID</th>
                  <th className="p-3.5">Lost Item</th>
                  <th className="p-3.5">Found Item</th>
                  <th className="p-3.5">Score</th>
                  <th className="p-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {matches.map((m) => (
                  <tr key={m.matchId}>
                    <td className="p-3.5 font-mono">{m.matchId}</td>
                    <td className="p-3.5 font-semibold text-navy-900">{m.lostItem?.itemName}</td>
                    <td className="p-3.5 text-slate-700">{m.foundItem?.itemName}</td>
                    <td className="p-3.5 font-bold text-electric-600">{m.finalMatchScore}%</td>
                    <td className="p-3.5"><StatusBadge status={m.matchStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Tab 6: User Management */}
        {tab === 'users' && (
          <div className="saas-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="p-3.5">Name</th>
                  <th className="p-3.5">Email</th>
                  <th className="p-3.5">ID / Dept</th>
                  <th className="p-3.5">Role</th>
                  <th className="p-3.5">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.userId}>
                    <td className="p-3.5 font-semibold text-navy-900">{u.fullName}</td>
                    <td className="p-3.5 text-slate-600">{u.email}</td>
                    <td className="p-3.5 text-slate-500">{u.studentId} • {u.department}</td>
                    <td className="p-3.5 uppercase font-semibold text-electric-600">{u.role}</td>
                    <td className="p-3.5">
                      <button
                        onClick={() => handleToggleUser(u.userId, u.isActive)}
                        className={`px-2.5 py-1 rounded-lg font-semibold ${
                          u.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                        }`}
                      >
                        {u.isActive ? 'Active (Click to Suspend)' : 'Suspended (Activate)'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}

