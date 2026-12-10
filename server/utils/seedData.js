import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Institution from '../models/Institution.js';
import LostItem from '../models/LostItem.js';
import FoundItem from '../models/FoundItem.js';
import Match from '../models/Match.js';
import Verification from '../models/Verification.js';
import Notification from '../models/Notification.js';
import RecoveryRecord from '../models/RecoveryRecord.js';
import AgentLog from '../models/AgentLog.js';
import { SEED_UPLOADS_DIR } from '../middleware/upload.js';
import { executeItemIngestionWorkflow } from '../agents/workflowManager.js';
import { initiateRecoveryHandover, completeRecoveryHandover } from '../agents/recoveryCoordinationAgent.js';
import { generateVerificationChallenge, evaluateVerificationSubmission } from '../agents/ownershipVerificationAgent.js';

function createSeedSvg(filename, { bg, accent, title, subtitle, iconType }) {
  let shape = '';
  if (iconType === 'headphones') {
    shape = `
      <path d="M120 175 C120 105, 240 105, 240 175" fill="none" stroke="${accent}" stroke-width="16" stroke-linecap="round"/>
      <rect x="104" y="165" width="32" height="58" rx="14" fill="${accent}"/>
      <rect x="224" y="165" width="32" height="58" rx="14" fill="${accent}"/>
      <circle cx="120" cy="194" r="8" fill="#FFFFFF" opacity="0.25"/>
      <circle cx="240" cy="194" r="8" fill="#FFFFFF" opacity="0.25"/>
    `;
  } else if (iconType === 'wallet') {
    shape = `
      <rect x="95" y="125" width="170" height="110" rx="16" fill="${accent}"/>
      <rect x="195" y="160" width="76" height="40" rx="10" fill="#1E293B" stroke="#FFFFFF" stroke-opacity="0.25" stroke-width="2"/>
      <circle cx="215" cy="180" r="6" fill="#38BDF8"/>
      <line x1="112" y1="142" x2="245" y2="142" stroke="#FFFFFF" stroke-opacity="0.25" stroke-dasharray="6 5" stroke-width="2"/>
    `;
  } else if (iconType === 'bottle') {
    shape = `
      <rect x="155" y="90" width="50" height="22" rx="6" fill="#334155"/>
      <rect x="140" y="112" width="80" height="145" rx="22" fill="${accent}"/>
      <rect x="152" y="135" width="14" height="95" rx="7" fill="#FFFFFF" opacity="0.22"/>
    `;
  } else if (iconType === 'idcard') {
    shape = `
      <line x1="180" y1="65" x2="180" y2="112" stroke="#2563EB" stroke-width="8" stroke-linecap="round"/>
      <rect x="95" y="112" width="170" height="122" rx="14" fill="#FFFFFF" stroke="${accent}" stroke-width="4"/>
      <rect x="115" y="136" width="46" height="54" rx="8" fill="${accent}" opacity="0.85"/>
      <rect x="174" y="140" width="72" height="10" rx="5" fill="#0F172A"/>
      <rect x="174" y="160" width="52" height="8" rx="4" fill="#64748B"/>
      <rect x="115" y="205" width="131" height="10" rx="5" fill="#CBD5E1"/>
    `;
  } else if (iconType === 'backpack') {
    shape = `
      <path d="M148 105 C148 82, 212 82, 212 105" fill="none" stroke="${accent}" stroke-width="10" stroke-linecap="round"/>
      <rect x="115" y="108" width="130" height="142" rx="28" fill="${accent}"/>
      <rect x="135" y="172" width="90" height="56" rx="14" fill="#0F172A" opacity="0.35"/>
      <line x1="145" y1="152" x2="215" y2="152" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="4" stroke-linecap="round"/>
    `;
  } else {
    shape = `
      <rect x="102" y="118" width="156" height="106" rx="12" fill="${accent}"/>
      <rect x="112" y="128" width="136" height="86" rx="6" fill="#0F172A" opacity="0.85"/>
      <rect x="88" y="228" width="184" height="14" rx="7" fill="#94A3B8"/>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="300" viewBox="0 0 360 300">
  <defs>
    <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${bg}"/>
      <stop offset="100%" stop-color="#E2E8F0"/>
    </linearGradient>
  </defs>
  <rect width="360" height="300" rx="20" fill="url(#g)"/>
  <circle cx="180" cy="160" r="95" fill="#FFFFFF" opacity="0.45"/>
  ${shape}
  <text x="180" y="274" font-family="Inter, system-ui, sans-serif" font-size="13" font-weight="600" fill="#0F172A" text-anchor="middle">${title}</text>
  <text x="180" y="290" font-family="Inter, system-ui, sans-serif" font-size="10" fill="#475569" text-anchor="middle">${subtitle}</text>
</svg>`;

  const filePath = path.join(SEED_UPLOADS_DIR, filename);
  fs.writeFileSync(filePath, svg, 'utf8');
  return `/uploads/seed/${filename}`;
}

export async function seedIfEmpty() {
  const userCount = await User.countDocuments();
  if (userCount > 0) return;

  console.log('Seeding FindIt AI campus database with sample multi-agent records...');

  await Institution.create({
    institutionId: 'INST-CAMPUS-01',
    name: 'National Institute of Technology Campus',
    domain: 'campus.edu',
  });

  const passwordHash = await bcrypt.hash('Demo@1234', 10);

  const [student, finder, admin, superAdmin] = await User.create([
    {
      userId: 'USR-STU-101',
      fullName: 'Aarav Sharma',
      email: 'student@campus.edu',
      studentId: 'CS2024-108',
      department: 'Computer Science & Engineering',
      phone: '+91 98765 43210',
      role: 'student_faculty',
      institutionId: 'INST-CAMPUS-01',
      passwordHash,
    },
    {
      userId: 'USR-FND-102',
      fullName: 'Priya Nair',
      email: 'finder@campus.edu',
      studentId: 'EC2024-214',
      department: 'Electronics & Communication',
      phone: '+91 98765 43211',
      role: 'student_faculty',
      institutionId: 'INST-CAMPUS-01',
      passwordHash,
    },
    {
      userId: 'USR-ADM-201',
      fullName: 'Dr. Vikram Rao',
      email: 'admin@campus.edu',
      studentId: 'FAC-ADMIN-01',
      department: 'Campus Security & Student Affairs',
      phone: '+91 98765 00001',
      role: 'campus_admin',
      institutionId: 'INST-CAMPUS-01',
      passwordHash,
    },
    {
      userId: 'USR-SUP-999',
      fullName: 'Ananya Verma',
      email: 'superadmin@findit.ai',
      studentId: 'SYS-ROOT-01',
      department: 'FindIt AI Platform Operations',
      phone: '+91 90000 00000',
      role: 'super_admin',
      institutionId: 'INST-CAMPUS-01',
      passwordHash,
    },
  ]);

  // Create crisp visual assets for seeded items
  const imgHeadphonesLost = createSeedSvg('headphones-lost.svg', {
    bg: '#EFF6FF',
    accent: '#0F172A',
    title: 'Sony WH-1000XM5 Wireless Headphones',
    subtitle: 'Matte Black • Over-Ear Design',
    iconType: 'headphones',
  });
  const imgHeadphonesFound = createSeedSvg('headphones-found.svg', {
    bg: '#F5F3FF',
    accent: '#1E293B',
    title: 'Black Over-Ear Bluetooth Headphones',
    subtitle: 'Found at Central Library 2F',
    iconType: 'headphones',
  });
  const imgWalletLost = createSeedSvg('wallet-lost.svg', {
    bg: '#FEF2F2',
    accent: '#1F2937',
    title: 'Black Leather Bifold Wallet',
    subtitle: 'Lost near Student Union Cafeteria',
    iconType: 'wallet',
  });
  const imgWalletFound = createSeedSvg('wallet-found.svg', {
    bg: '#F8FAFC',
    accent: '#111827',
    title: 'Dark Leather Wallet Found',
    subtitle: 'Confidential details shielded',
    iconType: 'wallet',
  });
  const imgBottleLost = createSeedSvg('bottle-lost.svg', {
    bg: '#EFF6FF',
    accent: '#2563EB',
    title: 'Blue Insulated Hydro Flask',
    subtitle: '750ml • Computer Science Block',
    iconType: 'bottle',
  });
  const imgBottleFound = createSeedSvg('bottle-found.svg', {
    bg: '#ECFEFF',
    accent: '#1D4ED8',
    title: 'Navy Blue Metal Water Bottle',
    subtitle: 'Found in CS Lab 3',
    iconType: 'bottle',
  });
  const imgBagFound = createSeedSvg('backpack-found.svg', {
    bg: '#F0FDF4',
    accent: '#334155',
    title: 'Charcoal Laptop Backpack',
    subtitle: 'Found at Engineering Auditorium',
    iconType: 'backpack',
  });
  const imgIdLost = createSeedSvg('idcard-lost.svg', {
    bg: '#EEF2FF',
    accent: '#1D4ED8',
    title: 'Student Campus ID Card',
    subtitle: 'Blue lanyard • Science Lab Building',
    iconType: 'idcard',
  });

  const now = Date.now();
  const daysAgo = (d) => new Date(now - d * 24 * 60 * 60 * 1000);

  // 1. Found items first, then Lost items so ingestion workflow creates real matches & logs!
  const found1 = await FoundItem.create({
    itemId: 'FND-SEED-001',
    finderId: finder.userId,
    finderName: finder.fullName,
    institutionId: 'INST-CAMPUS-01',
    itemName: 'Black Wireless Over-Ear Headphones',
    category: 'Electronics',
    imageUrl: imgHeadphonesFound,
    description: 'Found matte black Sony over-ear wireless headphones on study desk 14 in Central Library.',
    colour: 'Black',
    brand: 'Sony',
    foundLocation: 'Central Library',
    foundDate: daysAgo(1),
    additionalObservations: 'Stored inside a dark grey hard-shell carrying pouch.',
    confidentialCharacteristics: 'Small silver NASA sticker on the inside of left earcup and USB-C braided blue cable inside pouch',
    status: 'Found',
  });
  await executeItemIngestionWorkflow({ mode: 'found', item: found1, localImagePath: path.join(SEED_UPLOADS_DIR, 'headphones-found.svg') });

  const found2 = await FoundItem.create({
    itemId: 'FND-SEED-002',
    finderId: finder.userId,
    finderName: finder.fullName,
    institutionId: 'INST-CAMPUS-01',
    itemName: 'Black Leather Bifold Wallet',
    category: 'Wallets and Money',
    imageUrl: imgWalletFound,
    description: 'Found a black leather wallet on a bench outside Student Union Cafeteria.',
    colour: 'Black',
    brand: 'Fossil',
    foundLocation: 'Student Union Cafeteria',
    foundDate: daysAgo(2),
    additionalObservations: 'Handed to cafeteria counter before logging here.',
    confidentialCharacteristics: 'Fossil embossed logo inside, metro smart card, and a tiny scratch on the bottom right corner',
    containsSensitiveInfo: true,
    status: 'Found',
  });
  await executeItemIngestionWorkflow({ mode: 'found', item: found2, localImagePath: path.join(SEED_UPLOADS_DIR, 'wallet-found.svg') });

  const found3 = await FoundItem.create({
    itemId: 'FND-SEED-003',
    finderId: finder.userId,
    finderName: finder.fullName,
    institutionId: 'INST-CAMPUS-01',
    itemName: 'Blue Insulated Water Bottle',
    category: 'Accessories',
    imageUrl: imgBottleFound,
    description: 'Found a royal blue stainless steel water bottle left near the computer lab projector desk.',
    colour: 'Blue',
    brand: 'Hydro Flask',
    foundLocation: 'Computer Science Block',
    foundDate: daysAgo(3),
    additionalObservations: 'Matte finish with black screw cap.',
    confidentialCharacteristics: 'White hackathon sticker on the bottom base and tiny dent near cap',
    status: 'Found',
  });
  await executeItemIngestionWorkflow({ mode: 'found', item: found3, localImagePath: path.join(SEED_UPLOADS_DIR, 'bottle-found.svg') });

  const found4 = await FoundItem.create({
    itemId: 'FND-SEED-004',
    finderId: finder.userId,
    finderName: finder.fullName,
    institutionId: 'INST-CAMPUS-01',
    itemName: 'Charcoal Laptop Backpack',
    category: 'Bags',
    imageUrl: imgBagFound,
    description: 'Grey/charcoal waterproof backpack left in row G of Engineering Auditorium after seminar.',
    colour: 'Grey',
    brand: 'Wildcraft',
    foundLocation: 'Engineering Auditorium',
    foundDate: daysAgo(4),
    additionalObservations: 'Contains a spiral notebook inside front pocket.',
    confidentialCharacteristics: 'Red keychain carabiner on top zipper and name initials AS written inside tag',
    status: 'Found',
  });
  await executeItemIngestionWorkflow({ mode: 'found', item: found4, localImagePath: path.join(SEED_UPLOADS_DIR, 'backpack-found.svg') });

  // Lost items triggering Smart Matching Agent & Notification Agent!
  const lost1 = await LostItem.create({
    itemId: 'LOST-SEED-001',
    userId: student.userId,
    reporterName: student.fullName,
    institutionId: 'INST-CAMPUS-01',
    itemName: 'Sony WH-1000XM5 Wireless Headphones',
    category: 'Electronics',
    imageUrl: imgHeadphonesLost,
    description: 'Lost my matte black Sony wireless over-ear headphones in a hard case while studying at Central Library.',
    colour: 'Black',
    brand: 'Sony',
    lastSeenLocation: 'Central Library',
    lastSeenDate: daysAgo(1),
    approximateTime: '4:30 PM',
    identifyingCharacteristics: 'NASA sticker inside left cup and blue USB-C cable in case',
    status: 'Lost',
  });
  await executeItemIngestionWorkflow({ mode: 'lost', item: lost1, localImagePath: path.join(SEED_UPLOADS_DIR, 'headphones-lost.svg') });

  const lost2 = await LostItem.create({
    itemId: 'LOST-SEED-002',
    userId: student.userId,
    reporterName: student.fullName,
    institutionId: 'INST-CAMPUS-01',
    itemName: 'Black Fossil Leather Wallet',
    category: 'Wallets and Money',
    imageUrl: imgWalletLost,
    description: 'Dropped my black leather wallet near the Student Union Cafeteria during lunch break.',
    colour: 'Black',
    brand: 'Fossil',
    lastSeenLocation: 'Student Union Cafeteria',
    lastSeenDate: daysAgo(2),
    approximateTime: '1:15 PM',
    identifyingCharacteristics: 'Fossil print inside, metro card',
    status: 'Lost',
  });
  await executeItemIngestionWorkflow({ mode: 'lost', item: lost2, localImagePath: path.join(SEED_UPLOADS_DIR, 'wallet-lost.svg') });

  const lost3 = await LostItem.create({
    itemId: 'LOST-SEED-003',
    userId: student.userId,
    reporterName: student.fullName,
    institutionId: 'INST-CAMPUS-01',
    itemName: 'Blue Water Bottle (Hydro Flask)',
    category: 'Accessories',
    imageUrl: imgBottleLost,
    description: 'Left my blue insulated water bottle near the Computer Science Block lab yesterday.',
    colour: 'Blue',
    brand: 'Hydro Flask',
    lastSeenLocation: 'Computer Science Block',
    lastSeenDate: daysAgo(3),
    approximateTime: '11:00 AM',
    identifyingCharacteristics: 'Hackathon sticker at bottom',
    status: 'Lost',
  });
  await executeItemIngestionWorkflow({ mode: 'lost', item: lost3, localImagePath: path.join(SEED_UPLOADS_DIR, 'bottle-lost.svg') });

  const lost4 = await LostItem.create({
    itemId: 'LOST-SEED-004',
    userId: student.userId,
    reporterName: student.fullName,
    institutionId: 'INST-CAMPUS-01',
    itemName: 'Student Campus ID Card',
    category: 'ID Cards',
    imageUrl: imgIdLost,
    description: 'Lost my campus student ID card with blue lanyard near Science Lab Building.',
    colour: 'Blue',
    brand: 'Campus ID',
    lastSeenLocation: 'Science Lab Building',
    lastSeenDate: daysAgo(1),
    approximateTime: '3:00 PM',
    identifyingCharacteristics: 'CS2024-108',
    status: 'Lost',
  });
  await executeItemIngestionWorkflow({ mode: 'lost', item: lost4, localImagePath: path.join(SEED_UPLOADS_DIR, 'idcard-lost.svg') });

  // Complete a full end-to-end verified & recovered example for Match #3 (Water Bottle) so dashboard stats & charts look rich immediately!
  const bottleMatch = await Match.findOne({ lostItemId: 'LOST-SEED-003', foundItemId: 'FND-SEED-003' });
  if (bottleMatch) {
    const ver = await generateVerificationChallenge({ matchId: bottleMatch.matchId, claimantId: student.userId, workflowRunId: 'WF-SEED-REC' });
    const evalRes = await evaluateVerificationSubmission({
      verificationId: ver.verificationId,
      answers: ver.generatedQuestions.map((q, idx) => ({
        questionId: q.questionId,
        answerText:
          idx === 0
            ? 'White hackathon sticker on the bottom base and small dent near the cap'
            : idx === 1
            ? 'Hydro Flask matte royal blue finish with black screw cap'
            : 'Left near the Computer Science Block lab projector desk',
      })),
      workflowRunId: 'WF-SEED-REC',
    });
    if (evalRes.verificationResult !== 'Verification Successful') {
      await Verification.updateOne(
        { verificationId: ver.verificationId },
        { $set: { adminReviewStatus: 'Approved', verificationResult: 'Verification Successful', reviewedBy: admin.userId } }
      );
    }
    const rec = await initiateRecoveryHandover({
      matchId: bottleMatch.matchId,
      preferredLocation: 'Central Library Lost & Found Counter',
      actorUserId: student.userId,
      workflowRunId: 'WF-SEED-REC',
    });
    await completeRecoveryHandover({
      recoveryId: rec.recoveryId,
      qrToken: rec.qrToken,
      handoverNotes: 'Collected and verified at Central Library Lost & Found Counter.',
      workflowRunId: 'WF-SEED-REC',
    });
  }

  // Create an escalated pending admin review example on the Wallet match so Campus Admin dashboard immediately has a reviewable item!
  const walletMatch = await Match.findOne({ lostItemId: 'LOST-SEED-002', foundItemId: 'FND-SEED-002' });
  if (walletMatch) {
    const verW = await generateVerificationChallenge({ matchId: walletMatch.matchId, claimantId: student.userId, workflowRunId: 'WF-SEED-ESC' });
    await evaluateVerificationSubmission({
      verificationId: verW.verificationId,
      answers: [
        { questionId: 'Q1', answerText: 'It is a black leather wallet' },
        { questionId: 'Q2', answerText: 'Has some cards inside' },
        { questionId: 'Q3', answerText: 'Student Union Cafeteria' },
      ],
      workflowRunId: 'WF-SEED-ESC',
    });
  }

  console.log('Seed completed! Demo accounts: student@campus.edu, finder@campus.edu, admin@campus.edu, superadmin@findit.ai (Password: Demo@1234)');
}

