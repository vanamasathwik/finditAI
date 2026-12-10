import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ShieldCheck,
  Lock,
  MapPin,
  Calendar,
  Sparkles,
  CheckCircle2,
  QrCode,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import StatusBadge from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';

export default function MatchDetailPage() {
  const { matchId } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [match, setMatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [scheduling, setScheduling] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/matches/${matchId}`)
      .then((res) => setMatch(res.data.match))
      .catch((err) => setError(err.response?.data?.error || 'Could not load match.'))
      .finally(() => setLoading(false));
  }, [matchId]);

  const handleScheduleCollection = async () => {
    setScheduling(true);
    try {
      await api.post('/recovery/request', { matchId });
      navigate('/my-reports');
    } catch (err) {
      setError(err.response?.data?.error || 'Could not schedule collection.');
    } finally {
      setScheduling(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="max-w-5xl mx-auto p-8 text-center text-sm text-slate-500">Loading match comparison...</div>
      </div>
    );
  }

  if (!match) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="max-w-5xl mx-auto p-8 text-center text-sm text-rose-600">{error || 'Match not found.'}</div>
      </div>
    );
  }

  const isLostOwner = user?.userId === match.lostOwnerId || ['campus_admin', 'super_admin'].includes(user?.role);
  const canVerify =
    isLostOwner && ['Potential Match', 'Verification Pending'].includes(match.matchStatus);
  const isVerifiedReady =
    isLostOwner && match.matchStatus === 'Verification Successful' && !match.recovery;

  const breakdown = [
    { label: 'Image Similarity (35%)', value: match.imageSimilarity },
    { label: 'Description NLP (25%)', value: match.textSimilarity },
    { label: 'Item Attributes (20%)', value: match.attributeSimilarity },
    { label: 'Location Proximity (10%)', value: match.locationScore },
    { label: 'Time Proximity (10%)', value: match.timeScore },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Link to="/matches" className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600 hover:bg-slate-50">
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-display font-bold text-navy-900">Match Comparison • {match.matchId}</h1>
                <StatusBadge status={match.matchStatus} />
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Similarity scores represent candidate likelihood, not proof of ownership.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {canVerify && (
              <Link to={`/verify/${match.matchId}`} className="btn-electric">
                <ShieldCheck className="w-4 h-4" />
                Verify Ownership
              </Link>
            )}
            {isVerifiedReady && (
              <button onClick={handleScheduleCollection} disabled={scheduling} className="btn-primary">
                <QrCode className="w-4 h-4" />
                {scheduling ? 'Generating QR Pass...' : 'Schedule Collection & QR Pass'}
              </button>
            )}
            {match.recovery && (
              <Link to="/my-reports" className="btn-electric">
                <QrCode className="w-4 h-4" />
                View Recovery QR Pass
              </Link>
            )}
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>
        )}

        {/* Side-by-side Image & Details Comparison */}
        <div className="grid md:grid-cols-2 gap-6">
          {/* Lost Item */}
          <div className="saas-card overflow-hidden">
            <div className="px-5 py-3 bg-rose-50 border-b border-rose-100 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-rose-700">Lost Item Report</span>
              <span className="text-xs font-mono text-rose-600">{match.lostItem?.itemId}</span>
            </div>
            <div className="h-64 bg-slate-100">
              {match.lostItem?.imageUrl ? (
                <img src={match.lostItem.imageUrl} alt={match.lostItem.itemName} className="w-full h-full object-contain p-2" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">No Image Uploaded</div>
              )}
            </div>
            <div className="p-5 space-y-3">
              <h2 className="font-display font-bold text-lg text-navy-900">{match.lostItem?.itemName}</h2>
              <p className="text-sm text-slate-600">{match.lostItem?.description}</p>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                <div><strong>Category:</strong> {match.lostItem?.category}</div>
                <div><strong>Colour:</strong> {match.lostItem?.colour}</div>
                <div><strong>Brand:</strong> {match.lostItem?.brand}</div>
                <div className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {match.lostItem?.lastSeenLocation}</div>
                <div className="col-span-2 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Last seen: {new Date(match.lostItem?.lastSeenDate).toLocaleDateString()}
                </div>
              </div>
            </div>
          </div>

          {/* Found Item */}
          <div className="saas-card overflow-hidden">
            <div className="px-5 py-3 bg-emerald-50 border-b border-emerald-100 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">Found Item Submission</span>
              <span className="text-xs font-mono text-emerald-600">{match.foundItem?.itemId}</span>
            </div>
            <div className="h-64 bg-slate-100">
              {match.foundItem?.imageUrl ? (
                <img src={match.foundItem.imageUrl} alt={match.foundItem.itemName} className="w-full h-full object-contain p-2" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">No Image Uploaded</div>
              )}
            </div>
            <div className="p-5 space-y-3">
              <h2 className="font-display font-bold text-lg text-navy-900">{match.foundItem?.itemName}</h2>
              <p className="text-sm text-slate-600">{match.foundItem?.description}</p>
              <div className="grid grid-cols-2 gap-2 text-xs text-slate-600 pt-2 border-t border-slate-100">
                <div><strong>Category:</strong> {match.foundItem?.category}</div>
                <div><strong>Colour:</strong> {match.foundItem?.colour}</div>
                <div><strong>Brand:</strong> {match.foundItem?.brand}</div>
                <div className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> {match.foundItem?.foundLocation}</div>
                <div className="col-span-2 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Found: {new Date(match.foundItem?.foundDate).toLocaleDateString()}
                </div>
              </div>
              <div className="p-3 rounded-xl bg-purple-50 border border-purple-100 flex items-center gap-2 text-xs text-purple-800">
                <Lock className="w-4 h-4 shrink-0 text-accent-600" />
                Confidential finder verification clues are hidden to protect rightful ownership.
              </div>
            </div>
          </div>
        </div>

        {/* Weighted AI Confidence Breakdown */}
        <div className="saas-card p-6 grid md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-4 text-center md:text-left space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-electric-600 flex items-center justify-center md:justify-start gap-1.5">
              <Sparkles className="w-4 h-4" /> Smart Matching Agent Score
            </div>
            <div className="text-5xl font-display font-extrabold text-navy-900">{match.finalMatchScore}%</div>
            <StatusBadge status={match.classification} />
            <div className="pt-2 space-y-1">
              {(match.matchHighlights || []).map((hl, idx) => (
                <div key={idx} className="text-xs text-slate-600 flex items-center justify-center md:justify-start gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  {hl}
                </div>
              ))}
            </div>
          </div>

          <div className="md:col-span-8 space-y-3">
            {breakdown.map((b) => (
              <div key={b.label} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700">
                  <span>{b.label}</span>
                  <span>{b.value}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-navy-900 via-electric-600 to-accent-600"
                    style={{ width: `${b.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}

