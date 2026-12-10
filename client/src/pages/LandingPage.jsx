import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Sparkles,
  ArrowRight,
  ScanEye,
  BrainCircuit,
  GitCompare,
  ShieldCheck,
  BellRing,
  QrCode,
  CheckCircle2,
  MapPin,
  Cpu,
  Lock,
  Quote,
  Zap,
} from 'lucide-react';
import Navbar from '../components/Navbar';
import { useLang } from '../context/LanguageContext';
import api from '../lib/api';

const AGENTS = [
  {
    num: '01',
    name: 'Image Intelligence Agent',
    desc: 'Detects objects, dominant colours, visible brands, and extracts vector embeddings via Gemini Vision.',
    icon: ScanEye,
    color: 'text-blue-600 bg-blue-50',
  },
  {
    num: '02',
    name: 'Description Analysis Agent',
    desc: 'Parses natural-language clues, extracts keywords, flags duplicates, and powers semantic search.',
    icon: BrainCircuit,
    color: 'text-purple-600 bg-purple-50',
  },
  {
    num: '03',
    name: 'Smart Matching Agent',
    desc: 'Scores lost & found pairs across image (35%), NLP (25%), attributes (20%), location (10%) & time (10%).',
    icon: GitCompare,
    color: 'text-indigo-600 bg-indigo-50',
  },
  {
    num: '04',
    name: 'Ownership Verification Agent',
    desc: 'Generates secret verification questions from finder clues and escalates uncertain claims to admins.',
    icon: ShieldCheck,
    color: 'text-emerald-600 bg-emerald-50',
  },
  {
    num: '05',
    name: 'Notification Agent',
    desc: 'Dispatches instant alerts on candidate matches, verification challenges, and collection readiness.',
    icon: BellRing,
    color: 'text-amber-600 bg-amber-50',
  },
  {
    num: '06',
    name: 'Recovery Coordination Agent',
    desc: 'Recommends secure campus handover desks and issues cryptographic QR passes until status is Recovered.',
    icon: QrCode,
    color: 'text-sky-600 bg-sky-50',
  },
];

export default function LandingPage() {
  const { t } = useLang();
  const [stats, setStats] = useState({
    totalReports: 0,
    totalMatches: 0,
    recoveredCount: 0,
    recoveryRate: 0,
    activeUsers: 0,
  });

  useEffect(() => {
    api
      .get('/items/public-stats')
      .then((res) => setStats(res.data))
      .catch(() => {});
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-white border-b border-slate-200/80">
        <div
          className="absolute inset-0 pointer-events-none opacity-45"
          style={{
            backgroundImage:
              'radial-gradient(circle at 18% 20%, rgba(37, 99, 235, 0.08), transparent 45%), radial-gradient(circle at 82% 25%, rgba(124, 58, 237, 0.08), transparent 40%)',
          }}
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-20 lg:pt-22 lg:pb-24 relative">
          <div className="grid lg:grid-cols-12 gap-12 items-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="lg:col-span-6 space-y-6"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 border border-blue-200/80 text-electric-700 text-xs font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                Multi-Agent Campus Recovery Architecture
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-display font-extrabold tracking-tight text-navy-900 leading-[1.08]">
                {t('heroTitle')}
              </h1>

              <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                {t('heroSubtitle')}
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <Link to="/report-lost" className="btn-electric px-6 py-3.5 text-sm shadow-elevated">
                  {t('reportLost')}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link to="/report-found" className="btn-secondary px-6 py-3.5 text-sm">
                  {t('reportFound')}
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-3 text-xs font-medium text-slate-500">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  Privacy-Shielded Verification
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-electric-600" />
                  LangGraph 6-Agent Pipeline
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-accent-600" />
                  QR Handover Passes
                </span>
              </div>
            </motion.div>

            {/* Visual Representation: AI Connecting Lost & Found Objects */}
            <motion.div
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: 0.1 }}
              className="lg:col-span-6"
            >
              <div className="bg-navy-900 rounded-3xl p-6 sm:p-8 text-white shadow-elevated border border-slate-800 relative overflow-hidden">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="text-xs font-semibold text-slate-300 tracking-wide uppercase">
                      Live AI Matching Engine
                    </span>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-semibold text-blue-300">
                    94% Very High Match
                  </span>
                </div>

                {/* Lost -> AI Hub -> Found Flow */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                  {/* Lost Card */}
                  <div className="bg-white/10 backdrop-blur border border-white/10 rounded-2xl p-4 space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-rose-300">Lost Report</span>
                    <div className="font-semibold text-sm">Sony XM5 Headphones</div>
                    <div className="text-xs text-slate-300 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-rose-300" /> Central Library
                    </div>
                    <div className="flex flex-wrap gap-1 pt-1">
                      <span className="px-2 py-0.5 rounded bg-white/10 text-[10px]">Black</span>
                      <span className="px-2 py-0.5 rounded bg-white/10 text-[10px]">Over-Ear</span>
                    </div>
                  </div>

                  {/* Center Multi-Agent Node */}
                  <div className="flex flex-col items-center justify-center py-2">
                    <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-electric-500 to-accent-600 flex items-center justify-center shadow-lg ring-4 ring-blue-500/20">
                      <Cpu className="w-8 h-8 text-white" />
                    </div>
                    <div className="mt-2.5 text-center">
                      <div className="text-xs font-bold text-white">6-Agent Core</div>
                      <div className="text-[11px] text-blue-300">Vision + NLP + Proximity</div>
                    </div>
                  </div>

                  {/* Found Card */}
                  <div className="bg-white/10 backdrop-blur border border-white/10 rounded-2xl p-4 space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">Found Submission</span>
                    <div className="font-semibold text-sm">Matte Black Headphones</div>
                    <div className="text-xs text-slate-300 flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-emerald-300" /> Desk 14, Library
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-amber-300 pt-1">
                      <Lock className="w-3 h-3" /> Secret clues shielded
                    </div>
                  </div>
                </div>

                {/* Weighted Score Breakdown */}
                <div className="mt-6 pt-5 border-t border-white/10 grid grid-cols-5 gap-2 text-center">
                  {[
                    { label: 'Image', val: '35%' },
                    { label: 'NLP', val: '25%' },
                    { label: 'Attrs', val: '20%' },
                    { label: 'Zone', val: '10%' },
                    { label: 'Time', val: '10%' },
                  ].map((w) => (
                    <div key={w.label} className="bg-white/5 rounded-xl py-2 px-1">
                      <div className="text-xs font-bold text-white">{w.val}</div>
                      <div className="text-[10px] text-slate-400">{w.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* Platform Statistics (from live DB) */}
      <section className="py-10 bg-navy-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-2 lg:grid-cols-4 gap-6 text-center">
          {[
            { label: 'Campus Reports Indexed', value: stats.totalReports || '8+' },
            { label: 'AI Candidate Matches', value: stats.totalMatches || '4+' },
            { label: 'Verified Recoveries', value: stats.recoveredCount || '1+' },
            { label: 'Active Campus Users', value: stats.activeUsers || '4+' },
          ].map((stat) => (
            <div key={stat.label} className="py-2">
              <div className="text-3xl font-display font-extrabold text-white">{stat.value}</div>
              <div className="text-xs font-medium text-slate-300 mt-1">{stat.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-bold uppercase tracking-wider text-electric-600">How It Works</span>
          <h2 className="text-3xl font-display font-bold text-navy-900 mt-2">
            From Lost Report to QR-Verified Recovery
          </h2>
          <p className="text-sm text-slate-600 mt-2">
            No endless scrolling through bulletin boards. Report once and let our autonomous pipeline handle discovery, verification, and handover.
          </p>
        </div>

        <div className="grid md:grid-cols-4 gap-6">
          {[
            {
              step: '01',
              title: 'Report & Upload Photo',
              desc: 'Submit lost or found details with an image. Finders add confidential clues hidden from public view.',
            },
            {
              step: '02',
              title: 'AI Vision & NLP Analysis',
              desc: 'Gemini Vision & NLP agents extract colours, brand, visual features, and semantic embeddings.',
            },
            {
              step: '03',
              title: 'Weighted Smart Match',
              desc: 'Smart Matching Agent scores candidates across image, text, attributes, campus zone, and time.',
            },
            {
              step: '04',
              title: 'Verify & Collect via QR',
              desc: 'Answer confidential AI questions, pass verification (or admin review), and collect with a QR pass.',
            },
          ].map((item) => (
            <div key={item.step} className="saas-card p-6 space-y-3">
              <div className="w-9 h-9 rounded-xl bg-blue-50 text-electric-600 font-display font-bold text-sm flex items-center justify-center">
                {item.step}
              </div>
              <h3 className="font-display font-bold text-base text-navy-900">{item.title}</h3>
              <p className="text-sm text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Multi-Agent Intelligence */}
      <section className="py-20 bg-white border-y border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-accent-600">
                Multi-Agent Intelligence
              </span>
              <h2 className="text-3xl font-display font-bold text-navy-900 mt-2">
                Six Specialized Agents Collaborating on LangGraph
              </h2>
            </div>
            <Link to="/signup" className="btn-primary text-xs">
              Launch Campus Workspace <Zap className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {AGENTS.map((agent) => {
              const Icon = agent.icon;
              return (
                <div key={agent.num} className="saas-card-hover p-6 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${agent.color}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className="text-xs font-mono font-bold text-slate-400">AGENT {agent.num}</span>
                  </div>
                  <h3 className="font-display font-bold text-base text-navy-900">{agent.name}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{agent.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* AI-Powered Features & Testimonials */}
      <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full space-y-16">
        <div className="grid md:grid-cols-3 gap-6">
          {[
            {
              title: 'Smart Natural-Language Search',
              desc: 'Ask "Find my blue water bottle lost near the computer lab yesterday" and get semantically ranked results.',
            },
            {
              title: 'Campus Hotspot Heatmaps',
              desc: 'Identify high-frequency lost & found zones across libraries, labs, cafeterias, and hostels.',
            },
            {
              title: 'Zero-Leak Privacy Guard',
              desc: 'ID numbers, wallet contents, and secret finder clues are never exposed publicly or revealed before verification.',
            },
          ].map((feat) => (
            <div key={feat.title} className="p-6 rounded-2xl bg-gradient-to-br from-slate-900 to-navy-900 text-white space-y-2">
              <h3 className="font-display font-bold text-base">{feat.title}</h3>
              <p className="text-sm text-slate-300 leading-relaxed">{feat.desc}</p>
            </div>
          ))}
        </div>

        <div>
          <h3 className="text-center text-xl font-display font-bold text-navy-900 mb-8">
            Trusted by Campus Communities
          </h3>
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                quote:
                  'I lost my headphones before finals week. FindIt AI matched them within minutes and verified my NASA sticker clue securely.',
                author: 'Rohan Mehta',
                role: 'B.Tech CSE Student',
              },
              {
                quote:
                  'Escalated verification and live agent logs reduced false claims at our Student Affairs desk by over 80%.',
                author: 'Dr. Kavita Iyer',
                role: 'Dean of Student Affairs',
              },
              {
                quote:
                  'Reporting a found wallet without exposing the owner’s private ID card details made the handover completely stress-free.',
                author: 'Sneha Kulkarni',
                role: 'Faculty Coordinator',
              },
            ].map((item) => (
              <div key={item.author} className="saas-card p-6 flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <Quote className="w-5 h-5 text-electric-600 opacity-60" />
                  <p className="text-sm text-slate-700 leading-relaxed">“{item.quote}”</p>
                </div>
                <div>
                  <div className="text-sm font-bold text-navy-900">{item.author}</div>
                  <div className="text-xs text-slate-500">{item.role}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto bg-white border-t border-slate-200 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2 font-semibold text-navy-900">
            <Sparkles className="w-4 h-4 text-electric-600" />
            FindIt AI — Smart Campus Lost & Found Ecosystem
          </div>
          <div className="flex items-center gap-5">
            <Link to="/login" className="hover:text-navy-900">
              Sign In
            </Link>
            <Link to="/signup" className="hover:text-navy-900">
              Register
            </Link>
            <Link to="/report-lost" className="hover:text-navy-900">
              Report Lost
            </Link>
            <Link to="/report-found" className="hover:text-navy-900">
              Report Found
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

