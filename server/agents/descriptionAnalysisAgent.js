import { GoogleGenAI } from '@google/genai';
import { tokenize, generateSemanticEmbedding, cosineSimilarity } from './embeddings.js';
import { logAgentEvent } from './agentLogger.js';

export async function runDescriptionAnalysisAgent({ itemInput, imageMetadata, workflowRunId, itemId, institutionId }) {
  const start = Date.now();
  const rawText = [
    itemInput.itemName,
    itemInput.category,
    itemInput.colour,
    itemInput.brand,
    itemInput.description,
    imageMetadata?.description || '',
    ...(imageMetadata?.visibleFeatures || []),
  ].join(' ');

  const keywords = tokenize(rawText).slice(0, 20);
  const attributes = [
    `category:${(itemInput.category || '').toLowerCase()}`,
    `colour:${(itemInput.colour || imageMetadata?.primaryColour || '').toLowerCase()}`,
    `brand:${(itemInput.brand || imageMetadata?.brand || 'unknown').toLowerCase()}`,
  ];

  let summary = `${itemInput.colour} ${itemInput.brand && itemInput.brand !== 'Unknown' ? itemInput.brand + ' ' : ''}${itemInput.itemName} (${itemInput.category})`;
  let mode = 'demo-fallback';

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const res = await ai.models.generateContent({
        model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
        contents: `Extract 6-10 concise lowercase search keywords and a 1-sentence normalized summary for this lost/found item. Return ONLY JSON {"keywords":[],"summary":""}.\nItem: ${rawText}`,
      });
      const jsonMatch = (res.text || '').match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (Array.isArray(parsed.keywords) && parsed.keywords.length) {
          for (const k of parsed.keywords) {
            const clean = String(k).toLowerCase().trim();
            if (clean && !keywords.includes(clean)) keywords.unshift(clean);
          }
        }
        if (parsed.summary) summary = parsed.summary;
        mode = 'gemini-ai';
      }
    } catch {
      // fallback seamlessly
    }
  }

  const textVector = generateSemanticEmbedding(`${rawText} ${keywords.join(' ')}`, 64);
  const durationMs = Date.now() - start;

  await logAgentEvent({
    workflowRunId,
    agentName: 'Description Analysis Agent',
    action: `Extracted ${keywords.length} semantic characteristics`,
    details: `Keywords: ${keywords.slice(0, 7).join(', ')}`,
    status: 'completed',
    relatedItemId: itemId,
    institutionId,
    durationMs,
    mode,
  });

  return {
    nlpAnalysis: {
      keywords: keywords.slice(0, 20),
      attributes,
      normalizedColour: (itemInput.colour || '').toLowerCase().trim(),
      normalizedBrand: (itemInput.brand || 'unknown').toLowerCase().trim(),
      summary,
    },
    textVector,
  };
}

export function detectDuplicateItem(candidateTextVector, candidateMeta, existingItems = []) {
  let bestSim = 0;
  let bestId = null;

  for (const item of existingItems) {
    const existingVec = item.embeddingReference?.textVector || [];
    const sim = cosineSimilarity(candidateTextVector, existingVec);
    const sameCategory = item.category === candidateMeta.category;
    const sameColour = (item.colour || '').toLowerCase() === (candidateMeta.colour || '').toLowerCase();
    const boosted = Math.min(100, sim + (sameCategory ? 8 : 0) + (sameColour ? 7 : 0));
    if (boosted > bestSim) {
      bestSim = boosted;
      bestId = item.itemId;
    }
  }

  return {
    isPotentialDuplicate: bestSim >= 82,
    similarItemId: bestSim >= 82 ? bestId : null,
    similarityScore: bestSim,
  };
}

export function parseSmartSearchQuery(query = '') {
  const q = query.toLowerCase();
  const categories = [
    { match: ['phone', 'laptop', 'macbook', 'headphone', 'earbud', 'airpod', 'charger', 'tablet', 'ipad', 'camera'], cat: 'Electronics' },
    { match: ['wallet', 'purse', 'cash', 'money', 'cardholder'], cat: 'Wallets and Money' },
    { match: ['id card', 'badge', 'student id', 'passport', 'license'], cat: 'ID Cards' },
    { match: ['book', 'textbook', 'notebook', 'pen', 'calculator', 'stationery'], cat: 'Books and Stationery' },
    { match: ['bag', 'backpack', 'tote', 'luggage', 'pouch'], cat: 'Bags' },
    { match: ['jacket', 'hoodie', 'coat', 'shirt', 'cap', 'scarf'], cat: 'Clothing' },
    { match: ['bottle', 'flask', 'watch', 'glasses', 'key', 'umbrella', 'ring'], cat: 'Accessories' },
  ];

  const colours = ['black', 'blue', 'navy', 'white', 'silver', 'grey', 'gray', 'red', 'green', 'brown', 'yellow', 'pink', 'purple', 'orange'];
  const locations = ['library', 'computer lab', 'computer science', 'cafeteria', 'canteen', 'auditorium', 'security', 'sports', 'hostel', 'science lab', 'parking', 'gate'];

  const detectedCategory = categories.find((c) => c.match.some((m) => q.includes(m)))?.cat || null;
  const detectedColour = colours.find((c) => q.includes(c)) || null;
  const detectedLocation = locations.find((l) => q.includes(l)) || null;
  const queryVector = generateSemanticEmbedding(query, 64);

  return {
    rawQuery: query,
    detectedCategory,
    detectedColour,
    detectedLocation,
    keywords: tokenize(query),
    queryVector,
  };
}

