import express from 'express';
import path from 'path';
import LostItem from '../models/LostItem.js';
import FoundItem from '../models/FoundItem.js';
import Match from '../models/Match.js';
import RecoveryRecord from '../models/RecoveryRecord.js';
import User from '../models/User.js';
import { authenticate } from '../middleware/auth.js';
import { uploadItemImage, UPLOADS_DIR } from '../middleware/upload.js';
import { executeItemIngestionWorkflow } from '../agents/workflowManager.js';
import { parseSmartSearchQuery } from '../agents/descriptionAnalysisAgent.js';
import { cosineSimilarity } from '../agents/embeddings.js';

const router = express.Router();

// GET /api/items/public-stats (Landing page live DB stats)
router.get('/public-stats', async (_req, res) => {
  try {
    const [totalLost, totalFound, totalMatches, recoveredCount, activeUsers] = await Promise.all([
      LostItem.countDocuments(),
      FoundItem.countDocuments(),
      Match.countDocuments(),
      RecoveryRecord.countDocuments({ recoveryStatus: 'Recovered' }),
      User.countDocuments(),
    ]);
    const totalReports = totalLost + totalFound;
    const recoveryRate = totalLost > 0 ? Math.min(99, Math.round((recoveredCount / totalLost) * 100)) : 0;

    return res.json({
      totalLost,
      totalFound,
      totalReports,
      totalMatches,
      recoveredCount,
      recoveryRate,
      activeUsers,
      aiMode: process.env.GEMINI_API_KEY?.trim() ? 'gemini-vision' : 'demo-fallback',
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load platform stats.' });
  }
});

// POST /api/items/lost
router.post('/lost', authenticate, uploadItemImage.single('image'), async (req, res) => {
  try {
    const {
      itemName,
      category,
      description,
      colour,
      brand,
      lastSeenLocation,
      lastSeenDate,
      approximateTime,
      identifyingCharacteristics,
      imageUrl: providedImageUrl,
    } = req.body;

    if (!itemName || !category || !description || !colour || !lastSeenLocation || !lastSeenDate) {
      return res.status(400).json({ error: 'Please complete all required lost item fields.' });
    }

    const imageUrl = req.file ? `/uploads/${req.file.filename}` : providedImageUrl || '';
    const localImagePath = req.file ? path.join(UPLOADS_DIR, req.file.filename) : null;

    const lostItem = await LostItem.create({
      userId: req.user.userId,
      reporterName: req.user.fullName,
      institutionId: req.user.institutionId,
      itemName: itemName.trim(),
      category,
      imageUrl,
      description: description.trim(),
      colour: colour.trim(),
      brand: (brand || 'Unknown').trim(),
      lastSeenLocation: lastSeenLocation.trim(),
      lastSeenDate: new Date(lastSeenDate),
      approximateTime: approximateTime || '',
      identifyingCharacteristics: identifyingCharacteristics || '',
      status: 'Lost',
    });

    const workflowResult = await executeItemIngestionWorkflow({
      mode: 'lost',
      item: lostItem,
      localImagePath,
    });

    const freshItem = await LostItem.findOne({ itemId: lostItem.itemId });

    return res.status(201).json({
      message: 'Lost item reported and analyzed by FindIt AI multi-agent pipeline.',
      item: freshItem,
      duplicateFlag: workflowResult.duplicateFlag,
      matchesFound: workflowResult.matches?.length || 0,
      matches: workflowResult.matches || [],
      workflowRunId: workflowResult.workflowRunId,
    });
  } catch (err) {
    console.error('Report lost error:', err);
    return res.status(500).json({ error: err.message || 'Failed to report lost item.' });
  }
});

// POST /api/items/found
router.post('/found', authenticate, uploadItemImage.single('image'), async (req, res) => {
  try {
    const {
      itemName,
      category,
      description,
      colour,
      brand,
      foundLocation,
      foundDate,
      additionalObservations,
      confidentialCharacteristics,
      containsSensitiveInfo,
      imageUrl: providedImageUrl,
    } = req.body;

    if (!itemName || !category || !description || !colour || !foundLocation || !foundDate || !confidentialCharacteristics) {
      return res.status(400).json({
        error: 'All required fields including confidential verification characteristics must be provided.',
      });
    }

    const imageUrl = req.file ? `/uploads/${req.file.filename}` : providedImageUrl || '';
    const localImagePath = req.file ? path.join(UPLOADS_DIR, req.file.filename) : null;

    const foundItem = await FoundItem.create({
      finderId: req.user.userId,
      finderName: req.user.fullName,
      institutionId: req.user.institutionId,
      itemName: itemName.trim(),
      category,
      imageUrl,
      description: description.trim(),
      colour: colour.trim(),
      brand: (brand || 'Unknown').trim(),
      foundLocation: foundLocation.trim(),
      foundDate: new Date(foundDate),
      additionalObservations: (additionalObservations || '').trim(),
      confidentialCharacteristics: confidentialCharacteristics.trim(),
      containsSensitiveInfo: containsSensitiveInfo === 'true' || containsSensitiveInfo === true || ['ID Cards', 'Wallets and Money'].includes(category),
      status: 'Found',
    });

    const workflowResult = await executeItemIngestionWorkflow({
      mode: 'found',
      item: foundItem,
      localImagePath,
    });

    const freshItem = await FoundItem.findOne({ itemId: foundItem.itemId });

    return res.status(201).json({
      message: 'Found item reported securely. Confidential clues are hidden from public view.',
      item: freshItem.toPublicJSON(),
      duplicateFlag: workflowResult.duplicateFlag,
      matchesFound: workflowResult.matches?.length || 0,
      matches: workflowResult.matches || [],
      workflowRunId: workflowResult.workflowRunId,
    });
  } catch (err) {
    console.error('Report found error:', err);
    return res.status(500).json({ error: err.message || 'Failed to report found item.' });
  }
});

// GET /api/items/lost
router.get('/lost', authenticate, async (req, res) => {
  try {
    const { category, status, search, mine } = req.query;
    const filter = { institutionId: req.user.institutionId };
    if (category && category !== 'All') filter.category = category;
    if (status && status !== 'All') filter.status = status;
    if (mine === 'true') filter.userId = req.user.userId;
    if (search) {
      filter.$or = [
        { itemName: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { colour: { $regex: search, $options: 'i' } },
        { brand: { $regex: search, $options: 'i' } },
        { lastSeenLocation: { $regex: search, $options: 'i' } },
      ];
    }

    const items = await LostItem.find(filter).sort({ createdAt: -1 }).limit(100);
    return res.json({ items });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load lost items.' });
  }
});

// GET /api/items/found (Privacy protected: never exposes confidentialCharacteristics)
router.get('/found', authenticate, async (req, res) => {
  try {
    const { category, status, search, mine } = req.query;
    const filter = { institutionId: req.user.institutionId };
    if (category && category !== 'All') filter.category = category;
    if (status && status !== 'All') filter.status = status;
    if (mine === 'true') filter.finderId = req.user.userId;
    if (search) {
      filter.$or = [
        { itemName: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { colour: { $regex: search, $options: 'i' } },
        { brand: { $regex: search, $options: 'i' } },
        { foundLocation: { $regex: search, $options: 'i' } },
      ];
    }

    const items = await FoundItem.find(filter).sort({ createdAt: -1 }).limit(100);
    // Redact sensitive item details on public feed for ID Cards / Wallets if flagged
    const safeItems = items.map((item) => {
      const obj = item.toPublicJSON();
      if (obj.containsSensitiveInfo && obj.finderId !== req.user.userId && req.user.role === 'student_faculty') {
        obj.description = `${obj.colour} ${obj.itemName} (Sensitive details shielded for owner verification)`;
      }
      return obj;
    });
    return res.json({ items: safeItems });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load found items.' });
  }
});

// GET /api/items/my-reports
router.get('/my-reports', authenticate, async (req, res) => {
  try {
    const [lostItems, foundItems, matches, recoveries] = await Promise.all([
      LostItem.find({ userId: req.user.userId }).sort({ createdAt: -1 }),
      FoundItem.find({ finderId: req.user.userId }).sort({ createdAt: -1 }),
      Match.find({ $or: [{ lostOwnerId: req.user.userId }, { finderId: req.user.userId }] }).sort({ finalMatchScore: -1 }),
      RecoveryRecord.find({ $or: [{ claimantId: req.user.userId }, { finderId: req.user.userId }] }).sort({ createdAt: -1 }),
    ]);

    const recoveredCount =
      lostItems.filter((i) => i.status === 'Recovered').length +
      foundItems.filter((i) => i.status === 'Recovered').length;

    return res.json({
      stats: {
        myLostCount: lostItems.length,
        myFoundCount: foundItems.length,
        potentialMatchesCount: matches.filter((m) => m.matchStatus !== 'Rejected').length,
        recoveredCount,
      },
      lostItems,
      foundItems: foundItems.map((f) => f.toPublicJSON()),
      recoveries,
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to fetch user reports.' });
  }
});

// POST /api/items/smart-search (Natural Language Semantic Search)
router.post('/smart-search', authenticate, async (req, res) => {
  try {
    const { query, scope = 'all' } = req.body;
    if (!query || !query.trim()) {
      return res.status(400).json({ error: 'Please enter a natural-language search query.' });
    }

    const parsed = parseSmartSearchQuery(query);
    const results = [];

    const scoreCandidate = (item, type) => {
      const vecSim = cosineSimilarity(parsed.queryVector, item.embeddingReference?.textVector || []);
      let bonus = 0;
      const loc = (type === 'lost' ? item.lastSeenLocation : item.foundLocation) || '';
      if (parsed.detectedCategory && item.category === parsed.detectedCategory) bonus += 18;
      if (parsed.detectedColour && (item.colour || '').toLowerCase().includes(parsed.detectedColour)) bonus += 15;
      if (parsed.detectedLocation && loc.toLowerCase().includes(parsed.detectedLocation)) bonus += 15;
      const textBlob = `${item.itemName} ${item.description} ${item.brand} ${item.colour} ${loc}`.toLowerCase();
      const kwHits = parsed.keywords.filter((kw) => textBlob.includes(kw)).length;
      bonus += Math.min(20, kwHits * 6);
      return Math.min(99, Math.round(vecSim * 0.65 + bonus));
    };

    if (scope === 'all' || scope === 'found') {
      const found = await FoundItem.find({ institutionId: req.user.institutionId });
      for (const f of found) {
        const relevance = scoreCandidate(f, 'found');
        if (relevance >= 25) {
          results.push({ type: 'found', relevance, item: f.toPublicJSON() });
        }
      }
    }

    if (scope === 'all' || scope === 'lost') {
      const lost = await LostItem.find({ institutionId: req.user.institutionId });
      for (const l of lost) {
        const relevance = scoreCandidate(l, 'lost');
        if (relevance >= 25) {
          results.push({ type: 'lost', relevance, item: l });
        }
      }
    }

    results.sort((a, b) => b.relevance - a.relevance);

    return res.json({
      parsedIntent: {
        detectedCategory: parsed.detectedCategory,
        detectedColour: parsed.detectedColour,
        detectedLocation: parsed.detectedLocation,
        keywords: parsed.keywords.slice(0, 8),
      },
      results: results.slice(0, 15),
    });
  } catch (err) {
    return res.status(500).json({ error: 'Smart search failed.' });
  }
});

// GET /api/items/campus-heatmap
router.get('/campus-heatmap', authenticate, async (req, res) => {
  try {
    const [lostAgg, foundAgg] = await Promise.all([
      LostItem.aggregate([
        { $match: { institutionId: req.user.institutionId } },
        { $group: { _id: '$lastSeenLocation', lostCount: { $sum: 1 } } },
      ]),
      FoundItem.aggregate([
        { $match: { institutionId: req.user.institutionId } },
        { $group: { _id: '$foundLocation', foundCount: { $sum: 1 } } },
      ]),
    ]);

    const map = new Map();
    for (const row of lostAgg) {
      map.set(row._id, { location: row._id, lostCount: row.lostCount, foundCount: 0 });
    }
    for (const row of foundAgg) {
      const existing = map.get(row._id) || { location: row._id, lostCount: 0, foundCount: 0 };
      existing.foundCount = row.foundCount;
      map.set(row._id, existing);
    }

    const hotspots = Array.from(map.values())
      .map((h) => ({ ...h, totalActivity: h.lostCount + h.foundCount }))
      .sort((a, b) => b.totalActivity - a.totalActivity);

    return res.json({ hotspots });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to generate campus heatmap.' });
  }
});

// DELETE /api/items/:type/:itemId
router.delete('/:type/:itemId', authenticate, async (req, res) => {
  try {
    const { type, itemId } = req.params;
    const isAdmin = ['campus_admin', 'super_admin'].includes(req.user.role);

    if (type === 'lost') {
      const item = await LostItem.findOne({ itemId });
      if (!item) return res.status(404).json({ error: 'Lost item not found.' });
      if (item.userId !== req.user.userId && !isAdmin) {
        return res.status(403).json({ error: 'Not authorized to remove this report.' });
      }
      await LostItem.deleteOne({ itemId });
      await Match.deleteMany({ lostItemId: itemId });
      return res.json({ message: 'Lost item report deleted.' });
    }

    if (type === 'found') {
      const item = await FoundItem.findOne({ itemId });
      if (!item) return res.status(404).json({ error: 'Found item not found.' });
      if (item.finderId !== req.user.userId && !isAdmin) {
        return res.status(403).json({ error: 'Not authorized to remove this report.' });
      }
      await FoundItem.deleteOne({ itemId });
      await Match.deleteMany({ foundItemId: itemId });
      return res.json({ message: 'Found item report deleted.' });
    }

    return res.status(400).json({ error: 'Invalid item type.' });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to delete report.' });
  }
});

export default router;

