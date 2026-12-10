import React, { useEffect, useState } from 'react';
import { Crown, Building2, Sliders, Users, Plus, CheckCircle2 } from 'lucide-react';
import Navbar from '../components/Navbar';
import api from '../lib/api';

export default function SuperAdminPage() {
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [newInst, setNewInst] = useState({ institutionId: '', name: '', domain: '' });
  const [msg, setMsg] = useState('');

  const loadData = async () => {
    try {
      const [ovRes, usrRes] = await Promise.all([
        api.get('/super-admin/overview'),
        api.get('/admin/users'),
      ]);
      setOverview(ovRes.data);
      setUsers(usrRes.data.users || []);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateInst = async (e) => {
    e.preventDefault();
    setMsg('');
    try {
      await api.post('/super-admin/institutions', newInst);
      setNewInst({ institutionId: '', name: '', domain: '' });
      setMsg('Institution provisioned successfully.');
      loadData();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Could not create institution.');
    }
  };

  const handleThresholdUpdate = async (inst) => {
    const next = inst.minMatchThreshold === 50 ? 60 : 50;
    await api.put(`/super-admin/institutions/${inst.institutionId}`, { minMatchThreshold: next });
    setMsg(`Updated ${inst.name} AI match threshold to ${next}%.`);
    loadData();
  };

  const handleRoleChange = async (userId, role) => {
    await api.patch(`/super-admin/users/${userId}/role`, { role });
    setMsg(`Updated user ${userId} role to ${role}.`);
    loadData();
  };

  const metrics = overview?.systemMetrics;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5" /> System-Level Control
            </span>
            <h1 className="text-2xl font-display font-bold text-navy-900 mt-1">Super Admin Console</h1>
          </div>
          {metrics && (
            <span className="px-3 py-1.5 rounded-xl bg-navy-900 text-blue-300 text-xs font-semibold">
              {metrics.aiEngineStatus}
            </span>
          )}
        </div>

        {msg && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" /> {msg}
          </div>
        )}

        {metrics && (
          <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
            {[
              { label: 'Institutions', val: metrics.institutionsCount },
              { label: 'Total Users', val: metrics.totalUsers },
              { label: 'Campus Admins', val: metrics.totalAdmins },
              { label: 'Total Reports', val: metrics.totalReports },
              { label: 'Total Matches', val: metrics.totalMatches },
              { label: 'Total Recovered', val: metrics.totalRecovered },
            ].map((m) => (
              <div key={m.label} className="saas-card p-4">
                <div className="text-[11px] text-slate-500">{m.label}</div>
                <div className="text-2xl font-display font-extrabold text-navy-900 mt-1">{m.val}</div>
              </div>
            ))}
          </div>
        )}

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Provision Institution */}
          <div className="lg:col-span-5 saas-card p-6 space-y-4">
            <h2 className="font-display font-bold text-base text-navy-900 flex items-center gap-2">
              <Building2 className="w-4 h-4 text-electric-600" />
              Add Campus Institution
            </h2>
            <form onSubmit={handleCreateInst} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Institution ID (e.g. INST-IIT-02)"
                value={newInst.institutionId}
                onChange={(e) => setNewInst({ ...newInst, institutionId: e.target.value })}
                className="input-field"
              />
              <input
                type="text"
                required
                placeholder="University / College Name"
                value={newInst.name}
                onChange={(e) => setNewInst({ ...newInst, name: e.target.value })}
                className="input-field"
              />
              <input
                type="text"
                required
                placeholder="Email Domain (e.g. iit.edu)"
                value={newInst.domain}
                onChange={(e) => setNewInst({ ...newInst, domain: e.target.value })}
                className="input-field"
              />
              <button type="submit" className="btn-electric w-full text-xs">
                <Plus className="w-4 h-4" /> Provision Institution
              </button>
            </form>
          </div>

          {/* Institutions List & Platform Settings */}
          <div className="lg:col-span-7 saas-card p-6 space-y-4">
            <h2 className="font-display font-bold text-base text-navy-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-accent-600" />
              Managed Institutions &amp; AI Settings
            </h2>
            <div className="space-y-3">
              {(overview?.institutions || []).map((inst) => (
                <div key={inst.institutionId} className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="font-bold text-sm text-navy-900">{inst.name}</div>
                    <div className="text-xs text-slate-500">
                      ID: {inst.institutionId} • Domain: {inst.domain} • Match Threshold: {inst.minMatchThreshold}%
                    </div>
                  </div>
                  <button onClick={() => handleThresholdUpdate(inst)} className="btn-secondary text-xs">
                    Toggle Threshold ({inst.minMatchThreshold}%)
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Role Management */}
        <div className="saas-card p-6 space-y-4">
          <h2 className="font-display font-bold text-base text-navy-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-electric-600" />
            Administrator &amp; Role Governance
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase">
                <tr>
                  <th className="p-3">User</th>
                  <th className="p-3">Email</th>
                  <th className="p-3">Institution</th>
                  <th className="p-3">Role Assignment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.userId}>
                    <td className="p-3 font-semibold text-navy-900">{u.fullName}</td>
                    <td className="p-3 text-slate-600">{u.email}</td>
                    <td className="p-3 font-mono text-slate-500">{u.institutionId}</td>
                    <td className="p-3">
                      <select
                        value={u.role}
                        onChange={(e) => handleRoleChange(u.userId, e.target.value)}
                        className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold"
                      >
                        <option value="student_faculty">Student / Faculty</option>
                        <option value="campus_admin">Campus Admin</option>
                        <option value="super_admin">Super Admin</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </div>
  );
}

