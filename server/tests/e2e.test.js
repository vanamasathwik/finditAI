import assert from 'node:assert/strict';
import express from 'express';
import cors from 'cors';
import { connectDB, disconnectDB } from '../config/db.js';
import { seedIfEmpty } from '../utils/seedData.js';
import authRoutes from '../routes/auth.js';
import itemsRoutes from '../routes/items.js';
import matchesRoutes from '../routes/matches.js';
import verificationsRoutes from '../routes/verifications.js';
import notificationsRoutes from '../routes/notifications.js';
import recoveryRoutes from '../routes/recovery.js';
import adminRoutes from '../routes/admin.js';
import superAdminRoutes from '../routes/superAdmin.js';

async function runE2E() {
  await connectDB();
  await seedIfEmpty();

  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api/auth', authRoutes);
  app.use('/api/items', itemsRoutes);
  app.use('/api/matches', matchesRoutes);
  app.use('/api/verifications', verificationsRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/recovery', recoveryRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api/super-admin', superAdminRoutes);

  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}/api`;

  const req = async (path, options = {}) => {
    const res = await fetch(`${baseUrl}${path}`, {
      ...options,
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    });
    const body = await res.json();
    return { status: res.status, body };
  };

  try {
    // 1. Public stats from seeded MongoDB records
    const statsRes = await req('/items/public-stats');
    assert.equal(statsRes.status, 200);
    assert.ok(statsRes.body.totalLost >= 4, 'Seeded lost items present');
    assert.ok(statsRes.body.totalFound >= 4, 'Seeded found items present');
    console.log('✓ 1. Public DB stats verified:', statsRes.body);

    // 2. Register new student + check RBAC protection
    const regRes = await req('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'E2E Test Student',
        email: 'e2e.student@campus.edu',
        studentId: 'CS2026-999',
        department: 'Computer Science',
        phone: '+91 99999 88888',
        password: 'Password123',
      }),
    });
    assert.equal(regRes.status, 201);
    const studentToken = regRes.body.token;
    assert.equal(regRes.body.user.role, 'student_faculty');

    const rbacCheck = await req('/admin/analytics', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(rbacCheck.status, 403, 'Student must be blocked from Admin Analytics');
    console.log('✓ 2. Registration & RBAC 403 enforcement verified');

    // 3. Finder logs in & reports Found Item with confidential secret
    const finderLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'finder@campus.edu', password: 'Demo@1234' }),
    });
    assert.equal(finderLogin.status, 200);
    const finderToken = finderLogin.body.token;

    const foundCreate = await req('/items/found', {
      method: 'POST',
      headers: { Authorization: `Bearer ${finderToken}` },
      body: JSON.stringify({
        itemName: 'Silver MacBook Pro Charger 96W',
        category: 'Electronics',
        description: 'Found white/silver Apple USB-C laptop power adapter in Science Lab Building.',
        colour: 'White',
        brand: 'Apple',
        foundLocation: 'Science Lab Building',
        foundDate: new Date().toISOString().split('T')[0],
        confidentialCharacteristics: 'Green electrical tape wrapped near MagSafe tip and initials MK written',
      }),
    });
    assert.equal(foundCreate.status, 201);
    assert.equal(foundCreate.body.item.confidentialCharacteristics, undefined, 'Confidential secret must NOT be returned');

    // Verify public GET /items/found strips confidentialCharacteristics
    const foundList = await req('/items/found', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(foundList.status, 200);
    for (const item of foundList.body.items) {
      assert.equal(item.confidentialCharacteristics, undefined, 'Public feed must strip confidentialCharacteristics');
    }
    console.log('✓ 3. Found item creation & zero-leak privacy shield verified');

    // 4. Student reports matching Lost Item -> triggers 6-Agent LangGraph Workflow
    const lostCreate = await req('/items/lost', {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({
        itemName: 'Apple MacBook Pro 96W Charger',
        category: 'Electronics',
        description: 'Lost my white Apple USB-C MacBook Pro power charger in Science Lab Building.',
        colour: 'White',
        brand: 'Apple',
        lastSeenLocation: 'Science Lab Building',
        lastSeenDate: new Date().toISOString().split('T')[0],
        approximateTime: '10:30 AM',
      }),
    });
    assert.equal(lostCreate.status, 201);
    assert.ok(lostCreate.body.matchesFound >= 1, 'Smart Matching Agent must find the Apple charger match');
    const targetMatch = lostCreate.body.matches[0];
    assert.ok(targetMatch.finalMatchScore >= 50);
    console.log(`✓ 4. Lost item + 6-Agent workflow matched (${targetMatch.finalMatchScore}% ${targetMatch.classification})`);

    // 5. Notifications generated for student
    const notifRes = await req('/notifications', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(notifRes.status, 200);
    assert.ok(notifRes.body.notifications.some((n) => n.relatedMatchId === targetMatch.matchId));
    console.log('✓ 5. Notification Agent event verified');

    // 6. Ownership Verification -> must NOT expose expectedTokens
    const verStart = await req('/verifications/start', {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ matchId: targetMatch.matchId }),
    });
    assert.equal(verStart.status, 200);
    for (const q of verStart.body.verification.generatedQuestions) {
      assert.equal(q.expectedTokens, undefined, 'Expected tokens must never be sent to claimant');
    }

    const verSubmit = await req(`/verifications/${verStart.body.verification.verificationId}/submit`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({
        answers: verStart.body.verification.generatedQuestions.map((q, idx) => ({
          questionId: q.questionId,
          answerText:
            idx === 0
              ? 'Green electrical tape wrapped near the MagSafe tip with initials MK written'
              : idx === 1
              ? 'Apple 96W USB-C charger with green tape'
              : 'Science Lab Building desk',
        })),
      }),
    });
    assert.equal(verSubmit.status, 200);
    assert.equal(verSubmit.body.verification.verificationResult, 'Verification Successful');
    console.log('✓ 6. Ownership Verification Agent passed:', verSubmit.body.verification.aiConfidence + '%');

    // 7. Recovery Coordination Agent -> Schedule & Complete QR Handover
    const recReq = await req('/recovery/request', {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ matchId: targetMatch.matchId }),
    });
    assert.equal(recReq.status, 201);
    const rec = recReq.body.recovery;
    assert.ok(rec.qrToken.startsWith('FINDIT-QR-'));

    const recComplete = await req(`/recovery/${rec.recoveryId}/complete`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ qrToken: rec.qrToken }),
    });
    assert.equal(recComplete.status, 200);
    assert.equal(recComplete.body.recovery.recoveryStatus, 'Recovered');
    console.log('✓ 7. QR-based Recovery Coordination handover completed -> Recovered');

    // 8. Smart Search & Campus Heatmap
    const searchRes = await req('/items/smart-search', {
      method: 'POST',
      headers: { Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ query: 'Find my blue water bottle that I lost near the computer lab yesterday' }),
    });
    assert.equal(searchRes.status, 200);
    assert.ok(searchRes.body.results.length >= 1);

    const heatRes = await req('/items/campus-heatmap', {
      headers: { Authorization: `Bearer ${studentToken}` },
    });
    assert.equal(heatRes.status, 200);
    assert.ok(heatRes.body.hotspots.length >= 1);
    console.log('✓ 8. Smart NL Search & Campus Heatmap verified');

    // 9. Campus Admin & Super Admin endpoints
    const adminLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'admin@campus.edu', password: 'Demo@1234' }),
    });
    const adminToken = adminLogin.body.token;
    const [anaRes, logsRes] = await Promise.all([
      req('/admin/analytics', { headers: { Authorization: `Bearer ${adminToken}` } }),
      req('/admin/agent-logs', { headers: { Authorization: `Bearer ${adminToken}` } }),
    ]);
    assert.equal(anaRes.status, 200);
    assert.ok(anaRes.body.kpis.recoveredItems >= 2);
    assert.equal(logsRes.status, 200);
    assert.ok(logsRes.body.logs.length >= 10);

    const superLogin = await req('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'superadmin@findit.ai', password: 'Demo@1234' }),
    });
    const superRes = await req('/super-admin/overview', {
      headers: { Authorization: `Bearer ${superLogin.body.token}` },
    });
    assert.equal(superRes.status, 200);
    assert.ok(superRes.body.institutions.length >= 1);
    console.log('✓ 9. Campus Admin Analytics, Live Agent Logs & Super Admin Console verified');

    console.log('\nALL END-TO-END TESTS PASSED!');
  } finally {
    server.close();
    await disconnectDB();
  }
}

runE2E().catch((err) => {
  console.error('E2E Test Failed:', err);
  process.exit(1);
});

