import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GitCompare, MapPin, Calendar, ArrowRight, ShieldCheck, Lock } from 'lucide-react';
import Navbar from '../components/Navbar';
import StatusBadge from '../components/StatusBadge';
import api from '../lib/api';

export default function MatchesPage() {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/matches')
      .then((res) => setMatches(res.data.matches || []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-electric-600">
              Module 6 • Smart Matching Agent
            </span>
            <h1 className="text-2xl font-display font-bold text-navy-900 mt-1">AI Smart Matches</h1>
            <p className="text-sm text-slate-500 mt-1">
              Similarity scores reflect candidate likelihood (not proof of ownership). Complete verification to claim an item.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-600">
            <Lock className="w-4 h-4 text-accent-600" />
            Confidential clues shielded until verified
          </div>
        </div>

        {loading ? (
          <div className="saas-card p-10 text-center text-sm text-slate-500">Scanning AI matches...</div>
        ) : matches.length === 0 ? (
          <div className="saas-card p-12 text-center space-y-3">
            <GitCompare className="w-10 h-10 text-slate-300 mx-auto" />
            <h3 className="font-display font-bold text-base text-navy-900">No potential matches discovered yet</h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Once a lost or found report matches another campus submission above the similarity threshold, it appears here automatically.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {matches.map((m) => (
              <div key={m.matchId} className="saas-card-hover p-5">
                <div className="grid lg:grid-cols-12 gap-6 items-center">
                  {/* Side-by-Side Images */}
                  <div className="lg:col-span-5 grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600">Lost Item</span>
                      <div className="h-32 rounded-xl bg-slate-100 overflow-hidden border border-slate-200">
                        {m.lostItem?.imageUrl ? (
                          <img src={m.lostItem.imageUrl} alt={m.lostItem.itemName} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[11px] text-slate-400">No Photo</div>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-navy-900 truncate">{m.lostItem?.itemName}</div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3" /> {m.lostItem?.lastSeenLocation}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Found Item</span>
                      <div className="h-32 rounded-xl bg-slate-100 overflow-hidden border border-slate-200">
                        {m.foundItem?.imageUrl ? (
                          <img src={m.foundItem.imageUrl} alt={m.foundItem.itemName} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[11px] text-slate-400">No Photo</div>
                        )}
                      </div>
                      <div className="text-xs font-semibold text-navy-900 truncate">{m.foundItem?.itemName}</div>
                      <div className="text-[11px] text-slate-500 flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3" /> {m.foundItem?.foundLocation}
                      </div>
                    </div>
                  </div>

                  {/* Match Score & Breakdown */}
                  <div className="lg:col-span-4 space-y-3">
                    <div className="flex items-center gap-3">
                      <div className="text-3xl font-display font-extrabold text-navy-900">{m.finalMatchScore}%</div>
                      <div className="space-y-1">
                        <StatusBadge status={m.classification} />
                        <div>
                          <StatusBadge status={m.matchStatus} />
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5 text-center text-[10px]">
                      <div className="bg-slate-50 border border-slate-200 rounded-lg py-1.5">
                        <div className="font-bold text-navy-900">{m.imageSimilarity}%</div>
                        <div className="text-slate-500">Image</div>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded-lg py-1.5">
                        <div className="font-bold text-navy-900">{m.textSimilarity}%</div>
                        <div className="text-slate-500">NLP</div>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded-lg py-1.5">
                        <div className="font-bold text-navy-900">{m.attributeSimilarity}%</div>
                        <div className="text-slate-500">Attrs</div>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded-lg py-1.5">
                        <div className="font-bold text-navy-900">{m.locationScore}%</div>
                        <div className="text-slate-500">Zone</div>
                      </div>
                      <div className="bg-slate-50 border border-slate-200 rounded-lg py-1.5">
                        <div className="font-bold text-navy-900">{m.timeScore}%</div>
                        <div className="text-slate-500">Time</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3 h-3" />
                        Lost: {m.lostItem?.lastSeenDate ? new Date(m.lostItem.lastSeenDate).toLocaleDateString() : '—'}
                      </span>
                      <span>•</span>
                      <span>
                        Found: {m.foundItem?.foundDate ? new Date(m.foundItem.foundDate).toLocaleDateString() : '—'}
                      </span>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="lg:col-span-3 flex flex-col gap-2.5">
                    <Link to={`/matches/${m.matchId}`} className="btn-primary w-full text-xs">
                      View Details &amp; Compare
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                    {['Potential Match', 'Verification Pending'].includes(m.matchStatus) && (
                      <Link to={`/verify/${m.matchId}`} className="btn-electric w-full text-xs">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verify Ownership
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

