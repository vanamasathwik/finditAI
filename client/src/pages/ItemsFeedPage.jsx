import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, MapPin, Calendar, Plus, Flame, Shield } from 'lucide-react';
import Navbar from '../components/Navbar';
import StatusBadge from '../components/StatusBadge';
import api, { ITEM_CATEGORIES } from '../lib/api';

export default function ItemsFeedPage({ mode = 'lost' }) {
  const [items, setItems] = useState([]);
  const [hotspots, setHotspots] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [loading, setLoading] = useState(true);

  const isLost = mode === 'lost';

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const [itemsRes, heatRes] = await Promise.all([
          api.get(`/items/${mode}`, { params: { search, category } }),
          api.get('/items/campus-heatmap'),
        ]);
        setItems(itemsRes.data.items || []);
        setHotspots(heatRes.data.hotspots || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [mode, search, category]);

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-display font-bold text-navy-900">
              {isLost ? 'Campus Lost Items Directory' : 'Campus Found Items Directory'}
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              {isLost
                ? 'Active belongings reported missing across campus buildings.'
                : 'Items discovered on campus. Sensitive ID & confidential details are strictly shielded.'}
            </p>
          </div>
          <Link to={isLost ? '/report-lost' : '/report-found'} className="btn-electric">
            <Plus className="w-4 h-4" />
            {isLost ? 'Report Lost Item' : 'Report Found Item'}
          </Link>
        </div>

        {/* Filters */}
        <div className="saas-card p-4 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${isLost ? 'lost' : 'found'} items by name, colour, brand, or location...`}
              className="input-field pl-10"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="input-field sm:w-56"
          >
            <option value="All">All Categories</option>
            {ITEM_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div className="grid lg:grid-cols-12 gap-6">
          {/* Items Grid */}
          <div className="lg:col-span-9">
            {loading ? (
              <div className="saas-card p-10 text-center text-sm text-slate-500">Loading campus reports...</div>
            ) : items.length === 0 ? (
              <div className="saas-card p-10 text-center text-sm text-slate-500">
                No {mode} items match your filter.
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {items.map((item) => (
                  <div key={item.itemId} className="saas-card-hover overflow-hidden flex flex-col">
                    <div className="h-40 bg-slate-100 relative">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.itemName} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                          No Photo Uploaded
                        </div>
                      )}
                      <div className="absolute top-3 left-3">
                        <StatusBadge status={item.status} />
                      </div>
                    </div>
                    <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-semibold text-electric-600">
                          <span>{item.category}</span>
                          <span>{item.colour}</span>
                        </div>
                        <h3 className="font-display font-bold text-sm text-navy-900 mt-1 line-clamp-1">
                          {item.itemName}
                        </h3>
                        <p className="text-xs text-slate-600 mt-1 line-clamp-2">{item.description}</p>
                        {item.containsSensitiveInfo && (
                          <div className="mt-2 inline-flex items-center gap-1 text-[10px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded">
                            <Shield className="w-3 h-3" /> Sensitive Info Shielded
                          </div>
                        )}
                      </div>
                      <div className="pt-2 border-t border-slate-100 text-xs text-slate-500 space-y-1">
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {isLost ? item.lastSeenLocation : item.foundLocation}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          {new Date(isLost ? item.lastSeenDate : item.foundDate).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Campus Heatmap Sidebar */}
          <div className="lg:col-span-3 space-y-4">
            <div className="saas-card p-5 space-y-4">
              <div className="flex items-center gap-2 font-display font-bold text-sm text-navy-900">
                <Flame className="w-4 h-4 text-orange-500" />
                Campus Hotspot Heatmap
              </div>
              <p className="text-xs text-slate-500">
                Locations with highest lost &amp; found report activity.
              </p>
              <div className="space-y-3">
                {hotspots.slice(0, 6).map((h) => {
                  const max = hotspots[0]?.totalActivity || 1;
                  const pct = Math.max(15, Math.round((h.totalActivity / max) * 100));
                  return (
                    <div key={h.location} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-medium text-slate-800 truncate pr-2">{h.location}</span>
                        <span className="font-mono font-semibold text-slate-500">{h.totalActivity}</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-electric-500 to-accent-600"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-slate-400">
                        {h.lostCount} lost • {h.foundCount} found
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

