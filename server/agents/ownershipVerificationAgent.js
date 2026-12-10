import { GoogleGenAI } from '@google/genai';
import { v4 as uuidv4 } from 'uuid';
import Verification from '../models/Verification.js';
import Match from '../models/Match.js';
import FoundItem from '../models/FoundItem.js';
import LostItem from '../models/LostItem.js';
import { tokenize } from './embeddings.js';
import { logAgentEvent } from './agentLogger.js';

function buildQuestionsFromConfidential(foundItem, lostItem) {
  const secretText = foundItem.confidentialCharacteristics || '';
  const extraObs = foundItem.additionalObservations || '';
  const secretTokens = tokenize(`${secretText} ${foundItem.brand || ''} ${extraObs}`);
  const category = foundItem.category;

  const questions = [];

  if (category === 'Wallets and Money') {
    questions.push({
      questionId: 'Q1',
      questionText: 'What specific brand, logo, or inner stamp is printed inside the wallet, or what cards/items are inside?',
      fieldHint: 'confidential_contents',
      expectedTokens: secretTokens,
    });
    questions.push({
      questionId: 'Q2',
      questionText: 'Describe any unique mark, scratch, sticker, or inside compartment detail that only the owner would know.',
      fieldHint: 'unique_mark',
      expectedTokens: tokenize(`${secretText} ${extraObs}`),
    });
    questions.push({
      questionId: 'Q3',
      questionText: 'Approximately when and where exactly did you realize the item was missing?',
      fieldHint: 'context_consistency',
      expectedTokens: tokenize(`${lostItem.lastSeenLocation} ${foundItem.foundLocation}`),
    });
  } else if (category === 'ID Cards') {
    questions.push({
      questionId: 'Q1',
      questionText: 'What is the exact department, batch year, or last 3 digits/characters of the ID printed on the card?',
      fieldHint: 'id_details',
      expectedTokens: secretTokens,
    });
    questions.push({
      questionId: 'Q2',
      questionText: 'Describe the lanyard, holder colour, or any sticker/mark attached to the ID card.',
      fieldHint: 'accessory_detail',
      expectedTokens: tokenize(`${secretText} ${extraObs}`),
    });
    questions.push({
      questionId: 'Q3',
      questionText: 'Mention a specific campus building or room you visited right before losing it.',
      fieldHint: 'location_detail',
      expectedTokens: tokenize(`${lostItem.lastSeenLocation} ${foundItem.foundLocation}`),
    });
  } else if (category === 'Electronics') {
    questions.push({
      questionId: 'Q1',
      questionText: 'Describe any distinguishing sticker, engraving, wallpaper, case detail, or serial suffix on the device.',
      fieldHint: 'device_secret',
      expectedTokens: secretTokens,
    });
    questions.push({
      questionId: 'Q2',
      questionText: 'What accessories, cables, or marks are present on the item or inside its case?',
      fieldHint: 'accessories_marks',
      expectedTokens: tokenize(`${secretText} ${extraObs} ${foundItem.brand || ''}`),
    });
    questions.push({
      questionId: 'Q3',
      questionText: 'Confirm the brand/model and any wear-and-tear detail not visible from a distance.',
      fieldHint: 'brand_wear',
      expectedTokens: tokenize(`${foundItem.brand || ''} ${secretText}`),
    });
  } else {
    questions.push({
      questionId: 'Q1',
      questionText: 'Describe a confidential identifying mark, tag, name label, or unique feature on/inside this item.',
      fieldHint: 'confidential_mark',
      expectedTokens: secretTokens,
    });
    questions.push({
      questionId: 'Q2',
      questionText: 'What specific contents, attachments, or brand details belong to this item?',
      fieldHint: 'contents_brand',
      expectedTokens: tokenize(`${secretText} ${foundItem.brand || ''} ${extraObs}`),
    });
    questions.push({
      questionId: 'Q3',
      questionText: 'Describe the exact spot or circumstance where you last had it on campus.',
      fieldHint: 'circumstance',
      expectedTokens: tokenize(`${lostItem.lastSeenLocation} ${foundItem.foundLocation}`),
    });
  }

  return questions;
}

export async function generateVerificationChallenge({ matchId, claimantId, workflowRunId }) {
  const start = Date.now();
  const match = await Match.findOne({ matchId });
  if (!match) throw new Error('Match not found.');

  // Check if an active pending verification already exists for this match & claimant
  const existing = await Verification.findOne({
    matchId,
    claimantId,
    verificationResult: { $in: ['Pending', 'Additional Verification Required'] },
  });
  if (existing) {
    return existing;
  }

  const foundItem = await FoundItem.findOne({ itemId: match.foundItemId }).select('+confidentialCharacteristics');
  const lostItem = await LostItem.findOne({ itemId: match.lostItemId }).select('+identifyingCharacteristics');
  if (!foundItem || !lostItem) throw new Error('Associated lost or found item not found.');

  let questions = buildQuestionsFromConfidential(foundItem, lostItem);
  let mode = 'demo-fallback';

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `You are an Ownership Verification Agent. Based on the confidential finder notes below, generate 3 concise verification questions to test if a claimant truly owns the item.
NEVER reveal the secret details in the question text!
Found Item: ${foundItem.itemName} (${foundItem.category}, ${foundItem.colour}, Brand: ${foundItem.brand})
Confidential Characteristics (SECRET): ${foundItem.confidentialCharacteristics}
Additional Observations: ${foundItem.additionalObservations}
Return ONLY JSON array: [{"questionId":"Q1","questionText":"...","expectedKeywords":["word1","word2"]}]`;

      const res = await ai.models.generateContent({
        model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
        contents: prompt,
      });
      const arrMatch = (res.text || '').match(/\[[\s\S]*\]/);
      if (arrMatch) {
        const parsed = JSON.parse(arrMatch[0]);
        if (Array.isArray(parsed) && parsed.length >= 2) {
          const fallbackTokens = tokenize(`${foundItem.confidentialCharacteristics} ${foundItem.brand}`);
          questions = parsed.slice(0, 3).map((q, idx) => ({
            questionId: q.questionId || `Q${idx + 1}`,
            questionText: q.questionText,
            fieldHint: 'ai_generated',
            expectedTokens: Array.isArray(q.expectedKeywords) && q.expectedKeywords.length
              ? q.expectedKeywords.map((k) => String(k).toLowerCase())
              : fallbackTokens,
          }));
          mode = 'gemini-ai';
        }
      }
    } catch {
      // fallback cleanly
    }
  }

  const verification = await Verification.create({
    matchId,
    claimantId,
    institutionId: match.institutionId,
    generatedQuestions: questions,
    verificationResult: 'Pending',
  });

  await Match.updateOne({ matchId }, { $set: { matchStatus: 'Verification Pending' } });
  await LostItem.updateOne({ itemId: match.lostItemId }, { $set: { status: 'Verification Pending' } });

  await logAgentEvent({
    workflowRunId: workflowRunId || `WF-${uuidv4().slice(0, 8)}`,
    agentName: 'Ownership Verification Agent',
    action: `Generated ${questions.length} confidential verification questions`,
    details: `Match ${matchId} | Confidential secrets shielded from claimant.`,
    status: 'completed',
    relatedMatchId: matchId,
    relatedItemId: foundItem.itemId,
    institutionId: match.institutionId,
    durationMs: Date.now() - start,
    mode,
  });

  // Strip expectedTokens before returning
  const safeObj = verification.toObject();
  safeObj.generatedQuestions = safeObj.generatedQuestions.map(({ expectedTokens, ...rest }) => rest);
  return safeObj;
}

function scoreAnswerAgainstTokens(answerText = '', expectedTokens = []) {
  const ansTokens = tokenize(answerText);
  if (!ansTokens.length) return 0;
  if (!expectedTokens.length) return ansTokens.length >= 2 ? 70 : 40;

  let hits = 0;
  for (const exp of expectedTokens) {
    if (ansTokens.some((a) => a === exp || a.includes(exp) || exp.includes(a))) {
      hits++;
    }
  }
  // Reward matching key secret tokens meaningfully (matching 2-3 key facts out of a full paragraph is strong!)
  const ratio = hits / Math.min(expectedTokens.length, 4);
  return Math.min(100, Math.round(ratio * 100));
}

export async function evaluateVerificationSubmission({ verificationId, answers, workflowRunId }) {
  const start = Date.now();
  const verification = await Verification.findOne({ verificationId }).select('+generatedQuestions.expectedTokens');
  if (!verification) throw new Error('Verification session not found.');

  const match = await Match.findOne({ matchId: verification.matchId });
  const foundItem = await FoundItem.findOne({ itemId: match.foundItemId }).select('+confidentialCharacteristics');

  const combinedAnswerText = answers.map((a) => a.answerText || '').join(' ');
  const secretTokens = tokenize(`${foundItem.confidentialCharacteristics} ${foundItem.brand} ${foundItem.additionalObservations}`);

  let aiConfidence = 0;
  let aiEvaluationSummary = '';
  let inconsistenciesDetected = [];
  let mode = 'demo-fallback';

  // Per-question scoring
  const scoredAnswers = verification.generatedQuestions.map((q) => {
    const userAns = answers.find((a) => a.questionId === q.questionId)?.answerText || '';
    const qScore = scoreAnswerAgainstTokens(userAns, q.expectedTokens?.length ? q.expectedTokens : secretTokens);
    return {
      questionId: q.questionId,
      questionText: q.questionText,
      answerText: userAns,
      score: qScore,
    };
  });

  const overallSecretOverlap = scoreAnswerAgainstTokens(combinedAnswerText, secretTokens);
  const avgQ = scoredAnswers.reduce((sum, a) => sum + a.score, 0) / (scoredAnswers.length || 1);
  aiConfidence = Math.min(100, Math.round(avgQ * 0.55 + overallSecretOverlap * 0.45));

  // Detect too-short or empty answers
  for (const sa of scoredAnswers) {
    if (!sa.answerText || sa.answerText.trim().length < 3) {
      inconsistenciesDetected.push(`Insufficient detail provided for ${sa.questionId}`);
    }
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey) {
    try {
      const ai = new GoogleGenAI({ apiKey });
      const prompt = `Evaluate ownership claim consistency.
Finder confidential facts (GROUND TRUTH): ${foundItem.confidentialCharacteristics} | Brand: ${foundItem.brand} | Notes: ${foundItem.additionalObservations}
Claimant Q&A:
${scoredAnswers.map((a) => `${a.questionText}\nAnswer: ${a.answerText}`).join('\n\n')}
Return ONLY JSON: {"confidence": 0-100, "inconsistencies": ["..."], "summary": "brief objective assessment without quoting exact ground truth secrets"}`;

      const res = await ai.models.generateContent({
        model: process.env.GEMINI_MODEL || 'gemini-2.5-flash',
        contents: prompt,
      });
      const jsonMatch = (res.text || '').match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        if (typeof parsed.confidence === 'number') aiConfidence = Math.max(0, Math.min(100, Math.round(parsed.confidence)));
        if (Array.isArray(parsed.inconsistencies)) inconsistenciesDetected = parsed.inconsistencies;
        if (parsed.summary) aiEvaluationSummary = parsed.summary;
        mode = 'gemini-ai';
      }
    } catch {
      // fallback seamlessly
    }
  }

  const isSensitiveCategory = ['ID Cards', 'Wallets and Money'].includes(foundItem.category);
  let verificationResult = 'Manual Admin Review Required';
  let adminReviewStatus = 'Pending Review';

  if (aiConfidence >= 70 && inconsistenciesDetected.length === 0 && (!isSensitiveCategory || aiConfidence >= 80)) {
    verificationResult = 'Verification Successful';
    adminReviewStatus = 'Not Required';
  } else if (aiConfidence >= 45 && verification.verificationResult === 'Pending') {
    verificationResult = 'Additional Verification Required';
    adminReviewStatus = 'Pending Review';
  } else {
    verificationResult = 'Manual Admin Review Required';
    adminReviewStatus = 'Pending Review';
  }

  if (!aiEvaluationSummary) {
    if (verificationResult === 'Verification Successful') {
      aiEvaluationSummary = `Claimant answers strongly align (${aiConfidence}% confidence) with confidential finder records.`;
    } else if (verificationResult === 'Additional Verification Required') {
      aiEvaluationSummary = `Partial alignment (${aiConfidence}% confidence). Additional detail or administrator review recommended before authorizing handover.`;
    } else {
      aiEvaluationSummary = `Uncertain ownership verification (${aiConfidence}% confidence)${isSensitiveCategory ? ' on sensitive item category' : ''}. Escalated to Campus Administrator.`;
    }
  }

  verification.submittedAnswers = scoredAnswers;
  verification.aiConfidence = aiConfidence;
  verification.aiEvaluationSummary = aiEvaluationSummary;
  verification.inconsistenciesDetected = inconsistenciesDetected;
  verification.verificationResult = verificationResult;
  verification.adminReviewStatus = adminReviewStatus;
  await verification.save();

  // Update match & item statuses safely (similarity score ALONE never authorizes collection!)
  const newMatchStatus =
    verificationResult === 'Verification Successful'
      ? 'Verification Successful'
      : 'Manual Review Required';
  await Match.updateOne({ matchId: match.matchId }, { $set: { matchStatus: newMatchStatus } });
  await LostItem.updateOne(
    { itemId: match.lostItemId },
    { $set: { status: verificationResult === 'Verification Successful' ? 'Verification Successful' : 'Verification Pending' } }
  );

  await logAgentEvent({
    workflowRunId: workflowRunId || `WF-${uuidv4().slice(0, 8)}`,
    agentName: 'Ownership Verification Agent',
    action: `Verification evaluated: ${verificationResult}`,
    details: `Confidence: ${aiConfidence}% | Admin review: ${adminReviewStatus}`,
    status: verificationResult === 'Verification Successful' ? 'completed' : 'escalated',
    relatedMatchId: match.matchId,
    relatedItemId: match.foundItemId,
    institutionId: match.institutionId,
    durationMs: Date.now() - start,
    mode,
  });

  const cleanResult = verification.toObject();
  cleanResult.generatedQuestions = cleanResult.generatedQuestions.map(({ expectedTokens, ...rest }) => rest);
  return cleanResult;
}

