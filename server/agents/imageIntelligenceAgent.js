import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import { generateSemanticEmbedding } from './embeddings.js';
import { logAgentEvent } from './agentLogger.js';

const OBJECT_HINTS = [
  { keywords: ['headphone', 'earbud', 'airpod', 'earphone', 'sony', 'bose', 'jbl'], object: 'Wireless Headphones', category: 'Electronics', features: ['Over-ear or in-ear design', 'Audio hardware', 'Portable electronic device'] },
  { keywords: ['laptop', 'macbook', 'notebook', 'dell', 'hp', 'lenovo', 'thinkpad'], object: 'Laptop Computer', category: 'Electronics', features: ['Metallic or matte chassis', 'Clamshell display', 'Campus workstation'] },
  { keywords: ['phone', 'iphone', 'samsung', 'pixel', 'oneplus', 'mobile'], object: 'Smartphone', category: 'Electronics', features: ['Glass touchscreen', 'Protective case contour', 'Camera array'] },
  { keywords: ['wallet', 'purse', 'leather', 'cardholder', 'billfold'], object: 'Wallet / Cardholder', category: 'Wallets and Money', features: ['Folded pocket design', 'Stitched edges', 'Card compartments'] },
  { keywords: ['id', 'card', 'badge', 'student card', 'library card'], object: 'Campus ID Card', category: 'ID Cards', features: ['Rectangular PVC card', 'Lanyard slot', 'Printed institution badge'] },
  { keywords: ['bottle', 'flask', 'thermos', 'hydro', 'water'], object: 'Insulated Water Bottle', category: 'Accessories', features: ['Cylindrical body', 'Screw-top cap', 'Carry loop'] },
  { keywords: ['bag', 'backpack', 'rucksack', 'tote', 'jansport', 'wildcraft'], object: 'Backpack / Bag', category: 'Bags', features: ['Zippered main compartment', 'Padded shoulder straps', 'Side bottle pockets'] },
  { keywords: ['book', 'textbook', 'notebook', 'diary', 'calculus', 'physics'], object: 'Book / Study Material', category: 'Books and Stationery', features: ['Bound cover', 'Printed pages', 'Handwritten or printed spine'] },
  { keywords: ['watch', 'smartwatch', 'fitbit', 'garmin'], object: 'Wristwatch / Smartwatch', category: 'Accessories', features: ['Circular or square dial', 'Silicone or metal strap', 'Buckle clasp'] },
  { keywords: ['jacket', 'hoodie', 'sweater', 'coat'], object: 'Outerwear / Hoodie', category: 'Clothing', features: ['Fabric weave', 'Front zip or pullover', 'Collar or hood'] },
  { keywords: ['key', 'keys', 'keychain', 'fob'], object: 'Keys & Keychain', category: 'Accessories', features: ['Metal key ring', 'Distinctive fob or tag', 'Metallic teeth'] },
  { keywords: ['glasses', 'spectacles', 'sunglasses', 'rayban'], object: 'Eyeglasses', category: 'Accessories', features: ['Framed lenses', 'Hinged temples', 'Nose pads'] },
];

const COLOUR_KEYWORDS = ['black', 'navy', 'blue', 'white', 'silver', 'grey', 'gray', 'red', 'maroon', 'green', 'yellow', 'brown', 'tan', 'pink', 'purple', 'orange', 'gold'];

function detectMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === '.jpg' || ext === '.jpeg') return 'image/jpeg';
  if (ext === '.webp') return 'image/webp';
  if (ext === '.gif') return 'image/gif';
  if (ext === '.svg') return 'image/svg+xml';
  return 'image/png';
}

function buildFallbackAnalysis(itemInput, imagePath) {
  const combined = `${itemInput.itemName || ''} ${itemInput.description || ''} ${itemInput.brand || ''} ${itemInput.colour || ''} ${imagePath || ''}`.toLowerCase();

  let matchedHint = OBJECT_HINTS.find((h) => h.keywords.some((kw) => combined.includes(kw)));
  if (!matchedHint) {
    matchedHint = {
      object: itemInput.itemName || 'Personal Belonging',
      category: itemInput.category || 'Other',
      features: ['Distinctive surface texture', 'Portable personal item', 'Visible wear contour'],
    };
  }

  const detectedColours = COLOUR_KEYWORDS.filter((c) => combined.includes(c));
  const primaryColour = itemInput.colour || detectedColours[0] || 'Neutral';
  const secondaryColours = detectedColours.filter((c) => c.toLowerCase() !== primaryColour.toLowerCase()).slice(0, 2);
  const brand = itemInput.brand && itemInput.brand !== 'Unknown' ? itemInput.brand : 'Unbranded / Not visible';

  // If SVG uploaded or seeded, also inspect text content inside SVG for richer cues
  let svgExtra = '';
  if (imagePath && imagePath.endsWith('.svg') && fs.existsSync(imagePath)) {
    try {
      const svgText = fs.readFileSync(imagePath, 'utf8').replace(/<[^>]+>/g, ' ').trim();
      if (svgText) svgExtra = ` Visual label hints: ${svgText.slice(0, 80)}.`;
    } catch {
      // ignore read failure
    }
  }

  const description = `[Demo AI Mode] ${primaryColour} ${matchedHint.object.toLowerCase()}${brand !== 'Unbranded / Not visible' ? ` by ${brand}` : ''} with ${matchedHint.features.join(', ').toLowerCase()}.${svgExtra}`;

  return {
    object: matchedHint.object,
    category: itemInput.category || matchedHint.category,
    primaryColour,
    secondaryColours,
    brand,
    type: matchedHint.object,
    visibleFeatures: matchedHint.features,
    description,
    mode: 'demo-fallback',
    analyzedAt: new Date(),
  };
}

export async function runImageIntelligenceAgent({ itemInput, localImagePath, workflowRunId, itemId, institutionId }) {
  const start = Date.now();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  let metadata = null;

  if (apiKey && localImagePath && fs.existsSync(localImagePath) && !localImagePath.endsWith('.svg')) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const imageBytes = fs.readFileSync(localImagePath).toString('base64');
      const mimeType = detectMimeType(localImagePath);

      const prompt = `Analyze this lost/found campus item image and return ONLY valid JSON with keys:
{
  "object": "concise main object name",
  "category": "one of: Electronics, Wallets and Money, ID Cards, Books and Stationery, Bags, Clothing, Accessories, Other",
  "primaryColour": "primary colour",
  "secondaryColours": ["array of secondary colours"],
  "brand": "visible brand or Unknown",
  "type": "specific item subtype",
  "visibleFeatures": ["3-5 visual characteristics"],
  "description": "1-2 sentence objective visual description without guessing private serial numbers"
}`;

      const response = await ai.models.generateContent({
        model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
        contents: [
          {
            role: 'user',
            parts: [
              { text: prompt },
              { inlineData: { data: imageBytes, mimeType } },
            ],
          },
        ],
      });

      const rawText = response.text || '';
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        metadata = {
          object: parsed.object || itemInput.itemName,
          category: parsed.category || itemInput.category,
          primaryColour: parsed.primaryColour || itemInput.colour,
          secondaryColours: Array.isArray(parsed.secondaryColours) ? parsed.secondaryColours : [],
          brand: parsed.brand || itemInput.brand || 'Unknown',
          type: parsed.type || parsed.object || itemInput.itemName,
          visibleFeatures: Array.isArray(parsed.visibleFeatures) ? parsed.visibleFeatures : [],
          description: parsed.description || itemInput.description,
          mode: 'gemini-vision',
          analyzedAt: new Date(),
        };
      }
    } catch (err) {
      console.warn('Gemini Vision API error, falling back to Demo AI Mode:', err.message);
    }
  }

  if (!metadata) {
    metadata = buildFallbackAnalysis(itemInput, localImagePath);
  }

  const embeddingInput = [
    metadata.object,
    metadata.category,
    metadata.primaryColour,
    ...(metadata.secondaryColours || []),
    metadata.brand,
    metadata.type,
    ...(metadata.visibleFeatures || []),
    metadata.description,
  ].join(' ');

  const vector = generateSemanticEmbedding(embeddingInput, 64);
  const durationMs = Date.now() - start;

  await logAgentEvent({
    workflowRunId,
    agentName: 'Image Intelligence Agent',
    action: `Analyzed item visual profile (${metadata.object})`,
    details: `Mode: ${metadata.mode === 'gemini-vision' ? 'Gemini Vision AI' : 'Demo AI Mode'} | Primary colour: ${metadata.primaryColour} | Features: ${(metadata.visibleFeatures || []).slice(0, 3).join(', ')}`,
    status: 'completed',
    relatedItemId: itemId,
    institutionId,
    durationMs,
    mode: metadata.mode === 'gemini-vision' ? 'gemini-ai' : 'demo-fallback',
  });

  return {
    imageMetadata: metadata,
    imageVector: vector,
  };
}

