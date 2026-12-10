import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { Trash2, QrCode, MapPin, CheckCircle2, FileText, X } from 'lucide-react';
import Navbar from '../components/Navbar';
import StatusBadge from '../components/StatusBadge';
import api from '../lib/api';

export default function MyReportsRecoveryPage() {
  const [data, setData] = useState({ lostItems: [], foundItems: [], recoveries: [] });
  const [tab, setTab] = useState('recovery');
  const [selectedQr, setSelectedQr] = useState(null);
  const [qrInput, setQrInput] = useState('');
  const [completing, setCompleting] = useState(false);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);

  const loadReports = async () => {
    setLoading(true);
    try {
      const res = await api.get('/items/my-reports');
      setData(res.data);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReports();
  }, []);

  const handleDelete = async (type, itemId) => {
    await api.delete(`/items/${type}/${itemId}`);
    loadReports();
  };

  const handleCompleteHandover = async (e) => {
    e.preventDefault();
    if (!selectedQr) return;
    setCompleting(true);
    setMsg('');
    try {
      await api.post(`/recovery/${selectedQr.recoveryId}/complete`, {
        qrToken: qrInput || selectedQr.qrToken,
        handoverNotes: 'QR Recovery Pass scanned & verified at campus collection desk.',
      });
      setMsg('Recovery completed! Status updated to Recovered.');
      setSelectedQr(null);
      loadReports();
    } catch (err) {
      setMsg(err.response?.data?.error || 'Handover failed.');
    } finally {
      setCompleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold text-navy-900">My Reports &amp; Recovery Tracking</h1>
            <p className="text-sm text-slate-500 mt-1">
              Manage your submissions and track verified campus handovers via QR Recovery Passes.
            </p>
          </div>
          <div className="flex gap-2">
            <Link to="/report-lost" className="btn-electric text-xs">+ Report Lost</Link>
            <Link to="/report-found" className="btn-secondary text-xs">+ Report Found</Link>
          </div>
        </div>

        {msg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-800">
            {msg}
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-2 border-b border-slate-200 pb-3">
          {[
            { id: 'recovery', label: `Recovery Tracking (${data.recoveries.length})` },
            { id: 'lost', label: `My Lost Reports (${data.lostItems.length})` },
            { id: 'found', label: `My Found Reports (${data.foundItems.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors ${
                tab === t.id ? 'bg-navy-900 text-white' : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="saas-card p-10 text-center text-sm text-slate-500">Loading your records...</div>
        ) : tab === 'recovery' ? (
          data.recoveries.length === 0 ? (
            <div className="saas-card p-10 text-center space-y-2">
              <QrCode className="w-8 h-8 text-slate-300 mx-auto" />
              <div className="text-sm font-semibold text-slate-700">No active recovery handovers yet</div>
              <p className="text-xs text-slate-500">
                Once a potential match passes ownership verification, your QR Recovery Pass appears here.
              </p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 gap-4">
              {data.recoveries.map((rec) => (
                <div key={rec.recoveryId} className="saas-card p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-mono text-slate-400">{rec.recoveryId}</span>
                      <h3 className="font-display font-bold text-base text-navy-900">
                        {rec.lostItem?.itemName || rec.foundItem?.itemName || 'Verified Belonging'}
                      </h3>
                    </div>
                    <StatusBadge status={rec.recoveryStatus} />
                  </div>

                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 space-y-1">
                    <div className="flex items-center gap-1.5 font-semibold text-navy-900">
                      <MapPin className="w-3.5 h-3.5 text-electric-600" />
                      Collection Point: {rec.collectionLocation}
                    </div>
                    <div>QR Token: <span className="font-mono font-semibold">{rec.qrToken}</span></div>
                    {rec.recoveredAt && (
                      <div className="text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Recovered on {new Date(rec.recoveredAt).toLocaleString()}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <Link to={`/matches/${rec.matchId}`} className="text-xs font-semibold text-electric-600 hover:underline">
                      View Match Details
                    </Link>
                    {rec.recoveryStatus !== 'Recovered' && (
                      <button
                        onClick={() => {
                          setSelectedQr(rec);
                          setQrInput(rec.qrToken);
                        }}
                        className="btn-electric text-xs py-2"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        Open QR Recovery Pass
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {(tab === 'lost' ? data.lostItems : data.foundItems).map((item) => (
              <div key={item.itemId} className="saas-card overflow-hidden flex flex-col">
                <div className="h-36 bg-slate-100 relative">
                  {item.imageUrl ? (
                    <img src={item.imageUrl} alt={item.itemName} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                      <FileText className="w-5 h-5 mr-1" /> No Photo
                    </div>
                  )}
                  <div className="absolute top-3 left-3">
                    <StatusBadge status={item.status} />
                  </div>
                </div>
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="text-[11px] font-mono text-slate-400">{item.itemId}</div>
                    <h3 className="font-display font-bold text-sm text-navy-900 mt-0.5">{item.itemName}</h3>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{item.description}</p>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
                    <span>{tab === 'lost' ? item.lastSeenLocation : item.foundLocation}</span>
                    {item.status !== 'Recovered' && (
                      <button
                        onClick={() => handleDelete(tab, item.itemId)}
                        className="text-rose-600 hover:text-rose-700 p-1"
                        title="Delete report"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* QR Pass Modal */}
        {selectedQr && (
          <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl max-w-md w-full p-6 space-y-5 shadow-elevated relative">
              <button
                onClick={() => setSelectedQr(null)}
                className="absolute top-4 right-4 p-1.5 rounded-xl text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="text-center space-y-1">
                <span className="text-xs font-bold uppercase tracking-wider text-electric-600">
                  Recovery Coordination Agent
                </span>
                <h3 className="font-display font-bold text-lg text-navy-900">Campus Handover QR Pass</h3>
                <p className="text-xs text-slate-500">{selectedQr.collectionLocation}</p>
              </div>

              <div className="flex justify-center p-4 bg-slate-50 rounded-2xl border border-slate-200">
                <QRCodeSVG
                  value={JSON.stringify({
                    token: selectedQr.qrToken,
                    matchId: selectedQr.matchId,
                    location: selectedQr.collectionLocation,
                  })}
                  size={180}
                  fgColor="#0B1437"
                />
              </div>

              <div className="text-center text-xs font-mono font-bold text-navy-900 bg-blue-50 py-2 rounded-xl">
                {selectedQr.qrToken}
              </div>

              <form onSubmit={handleCompleteHandover} className="space-y-3 pt-2 border-t border-slate-100">
                <label className="block text-xs font-semibold text-slate-700">
                  Confirm Handover Token (at Campus Desk)
                </label>
                <input
                  type="text"
                  required
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  className="input-field font-mono text-xs"
                />
                <button type="submit" disabled={completing} className="btn-primary w-full text-xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  {completing ? 'Confirming Handover...' : 'Confirm Item Collected (Mark Recovered)'}
                </button>
              </form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

