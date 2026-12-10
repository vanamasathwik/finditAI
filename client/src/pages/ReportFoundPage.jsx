import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Upload, Sparkles, CheckCircle2, ShieldAlert, Lock, Image as ImageIcon, ArrowRight } from 'lucide-react';
import Navbar from '../components/Navbar';
import api, { ITEM_CATEGORIES, CAMPUS_LOCATIONS } from '../lib/api';

export default function ReportFoundPage() {
  const [form, setForm] = useState({
    itemName: '',
    category: 'Electronics',
    description: '',
    colour: '',
    brand: '',
    foundLocation: CAMPUS_LOCATIONS[0],
    foundDate: new Date().toISOString().split('T')[0],
    additionalObservations: '',
    confidentialCharacteristics: '',
  });
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be under 5MB.');
      return;
    }
    setError('');
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (imageFile) fd.append('image', imageFile);

      const { data } = await api.post('/items/found', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to submit found item report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">Module 4 • Found Belonging</span>
          <h1 className="text-2xl font-display font-bold text-navy-900 mt-1">Report a Found Item</h1>
          <p className="text-sm text-slate-500 mt-1">
            Help return misplaced belongings safely. Confidential details are encrypted from public listings and used strictly for AI ownership verification.
          </p>
        </div>

        {/* Privacy Notice */}
        <div className="p-4 rounded-2xl bg-navy-900 text-white flex items-start gap-3">
          <Lock className="w-5 h-5 text-blue-300 shrink-0 mt-0.5" />
          <div className="text-xs leading-relaxed text-slate-200">
            <strong className="text-white">Privacy & Security Shield:</strong> Never write full ID numbers, bank details, or private serial numbers in the public description. Put unique hidden clues inside <em>Confidential Verification Characteristics</em> below so only the true owner can verify them.
          </div>
        </div>

        {result ? (
          <div className="saas-card p-6 sm:p-8 space-y-6 border-emerald-200">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-display font-bold text-lg text-navy-900">Found Item Logged Securely!</h2>
                <p className="text-sm text-slate-600">{result.message}</p>
                <p className="text-xs font-mono text-slate-400 mt-1">
                  Found ID: {result.item?.itemId} • Workflow Run: {result.workflowRunId}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold text-navy-900">
                  Reverse AI Matching identified {result.matchesFound} possible lost report{result.matchesFound === 1 ? '' : 's'}!
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  {result.matchesFound > 0
                    ? 'The potential owner has been notified automatically to begin ownership verification.'
                    : 'Thank you! Our Smart Matching Agent will alert matching owners when reported.'}
                </div>
              </div>
              <Link to="/dashboard" className="btn-primary text-xs">
                Back to Dashboard <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="saas-card p-6 sm:p-8 space-y-6">
            {error && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Item Name *</label>
                <input
                  type="text"
                  required
                  value={form.itemName}
                  onChange={(e) => setForm({ ...form, itemName: e.target.value })}
                  className="input-field"
                  placeholder="e.g. Black Wireless Headphones"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Item Category *</label>
                <select
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  className="input-field"
                >
                  {ITEM_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Primary Colour *</label>
                <input
                  type="text"
                  required
                  value={form.colour}
                  onChange={(e) => setForm({ ...form, colour: e.target.value })}
                  className="input-field"
                  placeholder="e.g. Black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Brand (if visible)</label>
                <input
                  type="text"
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  className="input-field"
                  placeholder="e.g. Sony or Unknown"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Found Location *</label>
                <select
                  value={form.foundLocation}
                  onChange={(e) => setForm({ ...form, foundLocation: e.target.value })}
                  className="input-field"
                >
                  {CAMPUS_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>{loc}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Found Date *</label>
                <input
                  type="date"
                  required
                  value={form.foundDate}
                  onChange={(e) => setForm({ ...form, foundDate: e.target.value })}
                  className="input-field"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Public Description (Keep sensitive ID/wallet contents out!) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="input-field"
                  placeholder="General outward appearance and where on campus it was discovered..."
                />
              </div>

              <div className="sm:col-span-2 p-4 rounded-2xl bg-purple-50/70 border border-purple-200 space-y-2">
                <label className="flex items-center gap-1.5 text-xs font-bold text-purple-900">
                  <ShieldAlert className="w-4 h-4 text-accent-600" />
                  Confidential Verification Characteristics (Hidden from Public View) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={form.confidentialCharacteristics}
                  onChange={(e) => setForm({ ...form, confidentialCharacteristics: e.target.value })}
                  className="input-field bg-white"
                  placeholder="e.g. Small NASA sticker inside left earcup, Fossil embossed inside, metro card, or last 4 ID digits"
                />
                <p className="text-[11px] text-purple-700">
                  Our Ownership Verification Agent uses this secret note to quiz claimants without revealing it.
                </p>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Additional Observations</label>
                <input
                  type="text"
                  value={form.additionalObservations}
                  onChange={(e) => setForm({ ...form, additionalObservations: e.target.value })}
                  className="input-field"
                  placeholder="e.g. Turned in at Library Desk, inside protective case"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Upload Photograph (Max 5MB)</label>
                <label className="flex flex-col sm:flex-row items-center gap-4 p-4 border-2 border-dashed border-slate-200 hover:border-emerald-500 rounded-2xl cursor-pointer bg-slate-50/70 transition-colors">
                  {previewUrl ? (
                    <img src={previewUrl} alt="Preview" className="w-24 h-24 rounded-xl object-cover border border-slate-200" />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                      <ImageIcon className="w-7 h-7" />
                    </div>
                  )}
                  <div className="flex-1 text-center sm:text-left">
                    <div className="text-sm font-semibold text-navy-900 flex items-center justify-center sm:justify-start gap-1.5">
                      <Upload className="w-4 h-4 text-emerald-600" />
                      {imageFile ? imageFile.name : 'Upload clear photo of found item'}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      AI Vision extracts visual attributes & embeddings for smart matching.
                    </p>
                  </div>
                  <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                </label>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <Link to="/dashboard" className="btn-secondary">Cancel</Link>
              <button type="submit" disabled={submitting} className="btn-primary px-6">
                {submitting ? 'Analyzing & Matching...' : 'Submit Found Report'}
                <Sparkles className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

