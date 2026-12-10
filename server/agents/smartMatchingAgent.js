import Match from '../models/Match.js';
import LostItem from '../models/LostItem.js';
import FoundItem from '../models/FoundItem.js';
import Institution from '../models/Institution.js';
import { cosineSimilarity, jaccardSimilarity } from './embeddings.js';
import { logAgentEvent } from './agentLogger.js';

// Campus zone adjacency graph for spatial proximity scoring
const CAMPUS_ZONES = {
  'central library': ['computer science block', 'engineering auditorium', 'science lab building'],
  'computer science block': ['central library', 'science lab building', 'student union cafeteria'],
  'student union cafeteria': ['computer science block', 'main security gate', 'sports complex'],
  'engineering auditorium': ['central library', 'main security gate', 'science lab building'],
  'main security gate': ['student union cafeteria', 'engineering auditorium', 'hostel block a'],
  'sports complex': ['student union cafeteria', 'hostel block a'],
  'hostel block a': ['sports complex', 'main security gate'],
  'science lab building': ['central library', 'computer science block', 'engineering auditorium'],
};

function computeLocationProximity(locA = '', locB = '') {
  const a = locA.toLowerCase().trim();
  const b = locB.toLowerCase().trim();
  if (!a || !b) return 40;
  if (a === b) return 100;
  if (a.includes(b) || b.includes(a)) return 92;

  for (const [zone, neighbors] of Object.entries(CAMPUS_ZONES)) {
    const aMatches = a.includes(zone) || zone.includes(a);
    const bMatches = b.includes(zone) || zone.includes(b);
    if (aMatches && bMatches) return 95;
    if (aMatches && neighbors.some((n) => b.includes(n) || n.includes(b))) return 75;
    if (bMatches && neighbors.some((n) => a.includes(n) || n.includes(a))) return 75;
  }

  // Fallback word overlap
  const overlap = jaccardSimilarity(a.split(/\s+/), b.split(/\s+/));
  return Math.max(25, Math.min(85, overlap + 25));
}

function computeTimeProximity(lostDate, foundDate) {
  if (!lostDate || !foundDate) return 50;
  const lostMs = new Date(lostDate).getTime();
  const foundMs = new Date(foundDate).getTime();
  const diffDays = (foundMs - lostMs) / (1000 * 60 * 60 * 24);

  // If found significantly before it was reported lost (> 2 days earlier), unlikely match
  if (diffDays < -2) return Math.max(10, 45 + diffDays * 5);
  const absDays = Math.abs(diffDays);
  if (absDays <= 1) return 100;
  if (absDays <= 3) return 90;
  if (absDays <= 7) return 75;
  if (absDays <= 14) return 55;
  return 35;
}

function computeAttributeSimilarity(lostItem, foundItem) {
  let score = 0;
  // Category (50 pts)
  if (lostItem.category === foundItem.category) score += 50;
  else if (
    (lostItem.imageMetadata?.category && lostItem.imageMetadata.category === foundItem.category) ||
    (foundItem.imageMetadata?.category && foundItem.imageMetadata.category === lostItem.category)
  ) {
    score += 35;
  }

  // Colour (30 pts)
  const c1 = (lostItem.colour || '').toLowerCase().trim();
  const c2 = (foundItem.colour || '').toLowerCase().trim();
  if (c1 && c2) {
    if (c1 === c2) score += 30;
    else if (c1.includes(c2) || c2.includes(c1)) score += 24;
    else if ((c1 === 'navy' && c2 === 'blue') || (c2 === 'navy' && c1 === 'blue')) score += 22;
    else if ((c1 === 'grey' && c2 === 'silver') || (c2 === 'grey' && c1 === 'silver')) score += 20;
  }

  // Brand (20 pts)
  const b1 = (lostItem.brand || '').toLowerCase().trim();
  const b2 = (foundItem.brand || '').toLowerCase().trim();
  if (b1 && b2 && b1 !== 'unknown' && b2 !== 'unknown') {
    if (b1 === b2) score += 20;
    else if (b1.includes(b2) || b2.includes(b1)) score += 15;
  } else {
    // Neutral partial credit if one brand isn't visible
    score += 8;
  }

  return Math.min(100, score);
}

export function classifyMatchScore(score) {
  if (score >= 90) return 'Very High Match';
  if (score >= 75) return 'High Match';
  if (score >= 50) return 'Possible Match';
  return 'Low Match';
}

export function scorePair(lostItem, foundItem, weights) {
  const w = weights || {
    imageSimilarity: 0.35,
    textSimilarity: 0.25,
    attributeSimilarity: 0.2,
    locationScore: 0.1,
    timeScore: 0.1,
  };

  const imgCos = cosineSimilarity(
    lostItem.embeddingReference?.vector || [],
    foundItem.embeddingReference?.vector || []
  );
  const featJaccard = jaccardSimilarity(
    lostItem.imageMetadata?.visibleFeatures || [],
    foundItem.imageMetadata?.visibleFeatures || []
  );
  const imageSimilarity = Math.min(100, Math.round(imgCos * 0.75 + featJaccard * 0.25));

  const txtCos = cosineSimilarity(
    lostItem.embeddingReference?.textVector || [],
    foundItem.embeddingReference?.textVector || []
  );
  const kwJaccard = jaccardSimilarity(
    lostItem.nlpAnalysis?.keywords || [],
    foundItem.nlpAnalysis?.keywords || []
  );
  const textSimilarity = Math.min(100, Math.round(txtCos * 0.7 + kwJaccard * 0.3));

  const attributeSimilarity = computeAttributeSimilarity(lostItem, foundItem);
  const locationScore = computeLocationProximity(lostItem.lastSeenLocation, foundItem.foundLocation);
  const timeScore = computeTimeProximity(lostItem.lastSeenDate, foundItem.foundDate);

  const finalMatchScore = Math.round(
    imageSimilarity * w.imageSimilarity +
      textSimilarity * w.textSimilarity +
      attributeSimilarity * w.attributeSimilarity +
      locationScore * w.locationScore +
      timeScore * w.timeScore
  );

  const classification = classifyMatchScore(finalMatchScore);
  const highlights = [];
  if (lostItem.category === foundItem.category) highlights.push(`Matching category (${lostItem.category})`);
  if (attributeSimilarity >= 70) highlights.push(`Strong colour/brand alignment (${lostItem.colour})`);
  if (imageSimilarity >= 65) highlights.push(`High visual embedding similarity (${imageSimilarity}%)`);
  if (locationScore >= 75) highlights.push(`Nearby campus zones (${lostItem.lastSeenLocation} ↔ ${foundItem.foundLocation})`);
  if (timeScore >= 75) highlights.push('Consistent lost-to-found timeline');

  return {
    imageSimilarity,
    textSimilarity,
    attributeSimilarity,
    locationScore,
    timeScore,
    finalMatchScore,
    classification,
    matchHighlights: highlights,
  };
}

export async function runSmartMatchingAgent({ mode, item, workflowRunId, institutionId }) {
  const start = Date.now();
  const institution = await Institution.findOne({ institutionId });
  const weights = institution?.matchingWeights;
  const threshold = institution?.minMatchThreshold ?? 50;

  const createdOrUpdatedMatches = [];

  if (mode === 'lost') {
    const candidates = await FoundItem.find({
      institutionId,
      status: { $nin: ['Recovered', 'Rejected'] },
    });

    for (const found of candidates) {
      // Prevent matching user with themselves if same reporter? Keep optional, allow cross-testing if needed
      const scores = scorePair(item, found, weights);
      if (scores.finalMatchScore >= threshold) {
        const match = await Match.findOneAndUpdate(
          { lostItemId: item.itemId, foundItemId: found.itemId },
          {
            $set: {
              lostOwnerId: item.userId,
              finderId: found.finderId,
              institutionId,
              ...scores,
            },
            $setOnInsert: { matchStatus: 'Potential Match' },
          },
          { upsert: true, new: true }
        );
        createdOrUpdatedMatches.push(match);
      }
    }

    if (createdOrUpdatedMatches.length > 0 && item.status === 'Lost') {
      await LostItem.updateOne({ itemId: item.itemId }, { $set: { status: 'Potential Match' } });
    }
  } else {
    const candidates = await LostItem.find({
      institutionId,
      status: { $nin: ['Recovered', 'Rejected'] },
    });

    for (const lost of candidates) {
      const scores = scorePair(lost, item, weights);
      if (scores.finalMatchScore >= threshold) {
        const match = await Match.findOneAndUpdate(
          { lostItemId: lost.itemId, foundItemId: item.itemId },
          {
            $set: {
              lostOwnerId: lost.userId,
              finderId: item.finderId,
              institutionId,
              ...scores,
            },
            $setOnInsert: { matchStatus: 'Potential Match' },
          },
          { upsert: true, new: true }
        );
        createdOrUpdatedMatches.push(match);
        if (lost.status === 'Lost') {
          await LostItem.updateOne({ itemId: lost.itemId }, { $set: { status: 'Potential Match' } });
        }
      }
    }

    if (createdOrUpdatedMatches.length > 0 && item.status === 'Found') {
      await FoundItem.updateOne({ itemId: item.itemId }, { $set: { status: 'Potential Match' } });
    }
  }

  const durationMs = Date.now() - start;
  const topScore = createdOrUpdatedMatches.reduce((max, m) => Math.max(max, m.finalMatchScore), 0);

  await logAgentEvent({
    workflowRunId,
    agentName: 'Smart Matching Agent',
    action: `Found ${createdOrUpdatedMatches.length} potential match${createdOrUpdatedMatches.length === 1 ? '' : 'es'}`,
    details:
      createdOrUpdatedMatches.length > 0
        ? `Top candidate confidence: ${topScore}% (${classifyMatchScore(topScore)}). Similarity weights: 35% image, 25% NLP, 20% attrs, 10% loc, 10% time.`
        : `Evaluated campus repository; no candidates exceeded ${threshold}% similarity threshold yet.`,
    status: 'completed',
    relatedItemId: item.itemId,
    institutionId,
    durationMs,
    mode: 'deterministic',
  });

  return createdOrUpdatedMatches.sort((a, b) => b.finalMatchScore - a.finalMatchScore);
}

