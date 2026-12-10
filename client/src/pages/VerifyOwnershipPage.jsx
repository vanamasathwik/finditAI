import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, Lock, CheckCircle2, AlertCircle, Clock, QrCode, ArrowLeft } from 'lucide-react';
import Navbar from '../components/Navbar';
import StatusBadge from '../components/StatusBadge';
import api from '../lib/api';

export default function VerifyOwnershipPage() {
  const { matchId } = useParams();
  const navigate = useNavigate();
  const [match, setMatch] = useState(null);
  const [verification, setVerification] = useState(null);
  const [answers, setAnswers] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [scheduling, setScheduling] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function init() {
      try {
        const [matchRes, verRes] = await Promise.all([
          api.get(`/matches/${matchId}`),
          api.post('/verifications/start', { matchId }),
        ]);
        setMatch(matchRes.data.match);
        setVerification(verRes.data.verification);
      } catch (err) {
        setError(err.response?.data?.error || 'Could not initialize ownership verification.');
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [matchId]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const payload = (verification.generatedQuestions || []).map((q) => ({
        questionId: q.questionId,
        answerText: answers[q.questionId] || '',
      }));
      const { data } = await api.post(`/verifications/${verification.verificationId}/submit`, {
        answers: payload,
      });
      setVerification(data.verification);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to evaluate answers.');
    } finally {
      setSubmitting(false);
    }
  };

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

  const isEvaluated =
    verification &&
    ['Verification Successful', 'Additional Verification Required', 'Manual Admin Review Required', 'Rejected'].includes(
      verification.verificationResult
    );

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex items-center gap-3">
          <Link to={`/matches/${matchId}`} className="p-2 rounded-xl bg-white border border-slate-200 text-slate-600">
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-accent-600">
              Module 7 • Ownership Verification Agent
            </span>
            <h1 className="text-2xl font-display font-bold text-navy-900">Verify Item Ownership</h1>
          </div>
        </div>

        {loading ? (
          <div className="saas-card p-10 text-center text-sm text-slate-500">
            Generating AI verification challenge from confidential finder records...
          </div>
        ) : error && !verification ? (
          <div className="saas-card p-6 text-sm text-rose-600">{error}</div>
        ) : (
          <>
            {/* Potentially Matched Item Summary */}
            {match && (
              <div className="saas-card p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  {match.foundItem?.imageUrl && (
                    <img
                      src={match.foundItem.imageUrl}
                      alt={match.foundItem.itemName}
                      className="w-14 h-14 rounded-xl object-cover border border-slate-200"
                    />
                  )}
                  <div>
                    <div className="text-sm font-bold text-navy-900">{match.foundItem?.itemName}</div>
                    <div className="text-xs text-slate-500">
                      Found at {match.foundItem?.foundLocation} • Match Confidence: {match.finalMatchScore}%
                    </div>
                  </div>
                </div>
                <StatusBadge status={verification?.verificationResult || 'Pending'} />
              </div>
            )}

            {/* Verification Progress Stepper */}
            <div className="saas-card p-4 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="p-2 rounded-xl bg-blue-50 text-electric-700 font-semibold">
                1. Challenge Generated
              </div>
              <div
                className={`p-2 rounded-xl font-semibold ${
                  isEvaluated ? 'bg-blue-50 text-electric-700' : 'bg-navy-900 text-white'
                }`}
              >
                2. Owner Answers
              </div>
              <div
                className={`p-2 rounded-xl font-semibold ${
                  isEvaluated ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'
                }`}
              >
                3. AI / Admin Decision
              </div>
            </div>

            {isEvaluated ? (
              <div className="saas-card p-6 sm:p-8 space-y-5">
                <div className="flex items-start gap-3.5">
                  {verification.verificationResult === 'Verification Successful' ? (
                    <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0" />
                  ) : verification.verificationResult === 'Additional Verification Required' ? (
                    <AlertCircle className="w-8 h-8 text-amber-500 shrink-0" />
                  ) : (
                    <Clock className="w-8 h-8 text-accent-600 shrink-0" />
                  )}
                  <div className="space-y-1">
                    <h2 className="text-lg font-display font-bold text-navy-900">
                      {verification.verificationResult}
                    </h2>
                    <p className="text-sm text-slate-600">{verification.aiEvaluationSummary}</p>
                    <p className="text-xs font-mono text-slate-400">
                      AI Verification Confidence: {verification.aiConfidence}% • Admin Review: {verification.adminReviewStatus}
                    </p>
                  </div>
                </div>

                {verification.verificationResult === 'Verification Successful' && (
                  <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="text-xs text-emerald-900">
                      <strong>Ownership Confirmed!</strong> Proceed to schedule collection at a secure campus desk and receive your QR Recovery Pass.
                    </div>
                    <button onClick={handleScheduleCollection} disabled={scheduling} className="btn-primary text-xs shrink-0">
                      <QrCode className="w-4 h-4" />
                      {scheduling ? 'Issuing QR Pass...' : 'Schedule Collection'}
                    </button>
                  </div>
                )}

                {verification.verificationResult !== 'Verification Successful' && (
                  <div className="p-4 rounded-xl bg-purple-50 border border-purple-200 text-xs text-purple-900 space-y-2">
                    <div>
                      <strong>Escalated to Campus Administrator:</strong> To prevent false claims, a campus administrator will review your answers alongside confidential item records before authorizing collection.
                    </div>
                    <Link to="/dashboard" className="btn-secondary text-xs inline-flex">
                      Return to Dashboard
                    </Link>
                  </div>
                )}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="saas-card p-6 sm:p-8 space-y-6">
                <div className="p-3.5 rounded-xl bg-slate-900 text-white text-xs flex items-center gap-2.5">
                  <Lock className="w-4 h-4 text-blue-300 shrink-0" />
                  Answer accurately using details only the true owner would know. Similarity scores alone never authorize item handover.
                </div>

                {error && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">{error}</div>
                )}

                <div className="space-y-5">
                  {(verification?.generatedQuestions || []).map((q, idx) => (
                    <div key={q.questionId} className="space-y-2">
                      <label className="block text-sm font-semibold text-navy-900">
                        {idx + 1}. {q.questionText}
                      </label>
                      <textarea
                        rows={2}
                        required
                        value={answers[q.questionId] || ''}
                        onChange={(e) => setAnswers({ ...answers, [q.questionId]: e.target.value })}
                        className="input-field"
                        placeholder="Type your specific answer here..."
                      />
                    </div>
                  ))}
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <Link to={`/matches/${matchId}`} className="btn-secondary">Cancel</Link>
                  <button type="submit" disabled={submitting} className="btn-electric px-6">
                    <ShieldCheck className="w-4 h-4" />
                    {submitting ? 'Evaluating Answers...' : 'Submit Verification'}
                  </button>
                </div>
              </form>
            )}
          </>
        )}
      </main>
    </div>
  );
}

