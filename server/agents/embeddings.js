// Semantic synonym groups so natural language & image descriptions match accurately
const SYNONYM_MAP = {
  earbuds: 'headphones audio wireless earphones',
  airpods: 'headphones audio wireless earphones apple',
  headphones: 'audio wireless earphones headset',
  headset: 'headphones audio wireless',
  earphones: 'headphones audio wireless',
  laptop: 'computer macbook notebook pc',
  macbook: 'laptop computer apple notebook',
  phone: 'smartphone mobile iphone android',
  iphone: 'smartphone mobile apple phone',
  charger: 'adapter cable power usb',
  bottle: 'flask thermos water hydroflask',
  flask: 'bottle thermos water',
  thermos: 'bottle flask water',
  wallet: 'purse billfold leather cardholder',
  purse: 'wallet handbag pouch',
  backpack: 'bag rucksack knapsack schoolbag',
  bag: 'backpack tote satchel pouch',
  id: 'identity card badge student',
  badge: 'id card identity',
  keys: 'keychain keyring key fob',
  keychain: 'keys keyring fob',
  glasses: 'spectacles eyewear sunglasses',
  spectacles: 'glasses eyewear',
  watch: 'smartwatch timepiece wristwatch',
  smartwatch: 'watch wearable apple',
  notebook: 'book diary journal textbook',
  textbook: 'book notebook manual',
  jacket: 'hoodie coat sweater',
  hoodie: 'jacket sweatshirt coat',
  navy: 'blue dark',
  cobalt: 'blue',
  crimson: 'red maroon',
  silver: 'grey gray metallic',
  gray: 'grey silver',
  charcoal: 'black dark grey',
  matte: 'finish smooth',
};

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'is', 'was', 'were', 'it', 'its', 'my', 'i', 'lost', 'found', 'near',
  'around', 'yesterday', 'today', 'this', 'that', 'very', 'some', 'has', 'have',
]);

export function tokenize(text = '') {
  const raw = String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP_WORDS.has(w));

  const expanded = new Set(raw);
  for (const token of raw) {
    if (SYNONYM_MAP[token]) {
      for (const syn of SYNONYM_MAP[token].split(' ')) {
        expanded.add(syn);
      }
    }
  }
  return Array.from(expanded);
}

function hashToken(token, seed = 0) {
  let h = 2166136261 ^ seed;
  for (let i = 0; i < token.length; i++) {
    h ^= token.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function generateSemanticEmbedding(text = '', dims = 64) {
  const vec = new Array(dims).fill(0);
  const tokens = tokenize(text);
  if (tokens.length === 0) return vec;

  // Unigrams + bigrams for richer semantic representation
  const features = [...tokens];
  for (let i = 0; i < tokens.length - 1; i++) {
    features.push(`${tokens[i]}_${tokens[i + 1]}`);
  }

  for (const feat of features) {
    const idx1 = hashToken(feat, 13) % dims;
    const idx2 = hashToken(feat, 97) % dims;
    const sign1 = hashToken(feat, 31) % 2 === 0 ? 1 : -1;
    const sign2 = hashToken(feat, 71) % 2 === 0 ? 1 : -1;
    vec[idx1] += sign1 * 1.0;
    vec[idx2] += sign2 * 0.5;
  }

  return normalizeVector(vec);
}

export function normalizeVector(vec) {
  const norm = Math.sqrt(vec.reduce((acc, v) => acc + v * v, 0));
  if (!norm) return vec;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

export function cosineSimilarity(vecA = [], vecB = []) {
  if (!vecA.length || !vecB.length || vecA.length !== vecB.length) return 0;
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    magA += vecA[i] * vecA[i];
    magB += vecB[i] * vecB[i];
  }
  if (!magA || !magB) return 0;
  const rawCos = dot / (Math.sqrt(magA) * Math.sqrt(magB));
  // Map [-1, 1] -> [0, 100] with emphasis on positive cosine alignment
  const clamped = Math.max(0, rawCos);
  return Math.round(clamped * 100);
}

export function jaccardSimilarity(tokensA = [], tokensB = []) {
  const setA = new Set(tokensA);
  const setB = new Set(tokensB);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  const union = new Set([...setA, ...setB]).size;
  return Math.round((intersection / union) * 100);
}

