import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Upload, Sparkles, CheckCircle2, AlertTriangle, ArrowRight, Image as ImageIcon } from 'lucide-react';
import Navbar from '../components/Navbar';
import api, { ITEM_CATEGORIES, CAMPUS_LOCATIONS } from '../lib/api';

export default function ReportLostPage() {
  const [form, setForm] = useState({
    itemName: '',
    category: 'Electronics',
    description: '',
    colour: '',
    brand: '',
    lastSeenLocation: CAMPUS_LOCATIONS[0],
    lastSeenDate: new Date().toISOString().split('T')[0],
    approximateTime: '',
    identifyingCharacteristics: '',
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

      const { data } = await api.post('/items/lost', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to submit lost item report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-rose-600">Module 3 • Lost Belonging</span>
          <h1 className="text-2xl font-display font-bold text-navy-900 mt-1">Report a Lost Item</h1>
          <p className="text-sm text-slate-500 mt-1">
            Submitting triggers our 6-Agent AI pipeline: Image Intelligence → Description NLP → Smart Matching → Instant Alert.
          </p>
        </div>

        {result ? (
          <div className="saas-card p-6 sm:p-8 space-y-6 border-emerald-200">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-display font-bold text-lg text-navy-900">Lost Item Report Submitted!</h2>
                <p className="text-sm text-slate-600">{result.message}</p>
                <p className="text-xs font-mono text-slate-400 mt-1">
                  Report ID: {result.item?.itemId} • Workflow Run: {result.workflowRunId}
                </p>
              </div>
            </div>

            {result.duplicateFlag?.isPotentialDuplicate && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-900">
                  <strong>Duplicate Detection Alert:</strong> A very similar lost report ({result.duplicateFlag.similarItemId}) already exists ({result.duplicateFlag.similarityScore}% text similarity).
                </div>
              </div>
            )}

            {/* AI Image Intelligence Output */}
            {result.item?.imageMetadata && (
              <div className="p-5 rounded-2xl bg-slate-900 text-white space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-blue-300 flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" /> Image Intelligence Agent Output
                  </span>
                  <span className="text-[11px] px-2 py-0.5 rounded bg-white/10">
                    {result.item.imageMetadata.mode === 'gemini-vision' ? 'Gemini Vision' : 'Demo AI Mode'}
                  </span>
                </div>
                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  <div><span className="text-slate-400">Object:</span> <strong>{result.item.imageMetadata.object}</strong></div>
                  <div><span className="text-slate-400">Primary Colour:</span> <strong>{result.item.imageMetadata.primaryColour}</strong></div>
                  <div><span className="text-slate-400">Category:</span> <strong>{result.item.imageMetadata.category}</strong></div>
                </div>
                <p className="text-xs text-slate-300">{result.item.imageMetadata.description}</p>
              </div>
            )}

            {/* Discovered Matches */}
            <div className="p-4 rounded-xl bg-blue-50 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-bold text-navy-900">
                  Smart Matching Agent found {result.matchesFound} potential match{result.matchesFound === 1 ? '' : 'es'}!
                </div>
                <div className="text-xs text-slate-600 mt-0.5">
                  {result.matchesFound > 0
                    ? `Top similarity score: ${result.matches[0]?.finalMatchScore}% (${result.matches[0]?.classification})`
                    : 'You will be notified automatically as soon as a matching found item is reported.'}
                </div>
              </div>
              <div className="flex gap-2">
                {result.matchesFound > 0 ? (
                  <Link to={`/matches/${result.matches[0].matchId}`} className="btn-electric text-xs">
                    Inspect Top Match <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                ) : (
                  <Link to="/dashboard" className="btn-primary text-xs">
                    Return to Dashboard
                  </Link>
                )}
              </div>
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
                  placeholder="e.g. Sony WH-1000XM5 Wireless Headphones"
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
                  placeholder="e.g. Matte Black"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Brand</label>
                <input
                  type="text"
                  value={form.brand}
                  onChange={(e) => setForm({ ...form, brand: e.target.value })}
                  className="input-field"
                  placeholder="e.g. Sony, Apple, Fossil"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Last Seen Location *</label>
                <select
                  value={form.lastSeenLocation}
                  onChange={(e) => setForm({ ...form, lastSeenLocation: e.target.value })}
                  className="input-field"
                >
                  {CAMPUS_LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>{loc}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Last Seen Date *</label>
                  <input
                    type="date"
                    required
                    value={form.lastSeenDate}
                    onChange={(e) => setForm({ ...form, lastSeenDate: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Approximate Time</label>
                  <input
                    type="text"
                    value={form.approximateTime}
                    onChange={(e) => setForm({ ...form, approximateTime: e.target.value })}
                    className="input-field"
                    placeholder="e.g. 2:30 PM"
                  />
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">Detailed Description *</label>
                <textarea
                  rows={3}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="input-field"
                  placeholder="Describe size, condition, case, accessories, or where you were sitting..."
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Additional Identifying Characteristics (Private — helps verification)
                </label>
                <input
                  type="text"
                  value={form.identifyingCharacteristics}
                  onChange={(e) => setForm({ ...form, identifyingCharacteristics: e.target.value })}
                  className="input-field"
                  placeholder="e.g. NASA sticker inside left earcup, small scratch on hinge"
                />
              </div>

              {/* Image Upload */}
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Upload Item Photograph (Max 5MB • Analyzed by Image Intelligence Agent)
                </label>
                <label className="flex flex-col sm:flex-row items-center gap-4 p-4 border-2 border-dashed border-slate-200 hover:border-electric-500 rounded-2xl cursor-pointer bg-slate-50/70 transition-colors">
                  {previewUrl ? (
                    <img src={previewUrl} alt="Preview" className="w-24 h-24 rounded-xl object-cover border border-slate-200" />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-blue-50 text-electric-600 flex items-center justify-center">
                      <ImageIcon className="w-7 h-7" />
                    </div>
                  )}
                  <div className="flex-1 text-center sm:text-left">
                    <div className="text-sm font-semibold text-navy-900 flex items-center justify-center sm:justify-start gap-1.5">
                      <Upload className="w-4 h-4 text-electric-600" />
                      {imageFile ? imageFile.name : 'Click to upload reference photograph (JPG, PNG, WEBP)'}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Optional if you don’t have a photo; AI will still analyze your description.
                    </p>
                  </div>
                  <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                </label>
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <Link to="/dashboard" className="btn-secondary">Cancel</Link>
              <button type="submit" disabled={submitting} className="btn-electric px-6">
                {submitting ? 'Running AI Pipeline...' : 'Submit Lost Item Report'}
                <Sparkles className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

