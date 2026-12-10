import React, { useState } from 'react';
import { User, CheckCircle2 } from 'lucide-react';
import Navbar from '../components/Navbar';
import { useAuth } from '../context/AuthContext';
import { useLang } from '../context/LanguageContext';
import api from '../lib/api';

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const { lang, changeLanguage } = useLang();
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    department: user?.department || '',
    phone: user?.phone || '',
    language: user?.language || lang || 'en',
  });
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setSaved(false);
    try {
      const { data } = await api.put('/auth/profile', form);
      updateUser(data.user);
      changeLanguage(form.language);
      setSaved(true);
    } catch {
      // ignore
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <h1 className="text-2xl font-display font-bold text-navy-900">Profile &amp; Preferences</h1>
          <p className="text-sm text-slate-500 mt-1">Manage your campus identity and language settings.</p>
        </div>

        <div className="saas-card p-6 sm:p-8 space-y-6">
          <div className="flex items-center gap-4 pb-5 border-b border-slate-100">
            <div className="w-14 h-14 rounded-2xl bg-navy-900 text-white text-xl font-bold flex items-center justify-center">
              <User className="w-7 h-7" />
            </div>
            <div>
              <div className="font-display font-bold text-lg text-navy-900">{user?.fullName}</div>
              <div className="text-xs text-slate-500">
                {user?.email} • ID: {user?.studentId} • Role:{' '}
                <span className="font-semibold uppercase text-electric-600">{user?.role?.replace('_', ' ')}</span>
              </div>
            </div>
          </div>

          {saved && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-700 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> Profile updated successfully.
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Full Name</label>
              <input
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Department</label>
              <input
                type="text"
                required
                value={form.department}
                onChange={(e) => setForm({ ...form, department: e.target.value })}
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Phone Number</label>
              <input
                type="text"
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="input-field"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Preferred Language</label>
              <select
                value={form.language}
                onChange={(e) => setForm({ ...form, language: e.target.value })}
                className="input-field"
              >
                <option value="en">English</option>
                <option value="hi">हिन्दी (Hindi)</option>
                <option value="te">తెలుగు (Telugu)</option>
              </select>
            </div>

            <div className="pt-2">
              <button type="submit" disabled={busy} className="btn-primary px-6">
                {busy ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}

