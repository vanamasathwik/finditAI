import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { connectDB, getDbStatus } from './config/db.js';
import { UPLOADS_DIR } from './middleware/upload.js';
import { seedIfEmpty } from './utils/seedData.js';

import authRoutes from './routes/auth.js';
import itemsRoutes from './routes/items.js';
import matchesRoutes from './routes/matches.js';
import verificationsRoutes from './routes/verifications.js';
import notificationsRoutes from './routes/notifications.js';
import recoveryRoutes from './routes/recovery.js';
import adminRoutes from './routes/admin.js';
import superAdminRoutes from './routes/superAdmin.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5001;

app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: process.env.CLIENT_URL || ['http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api', apiLimiter);

// Serve uploaded & seeded item images safely
app.use('/uploads', express.static(UPLOADS_DIR));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'FindIt AI Backend',
    db: getDbStatus(),
    aiMode: process.env.GEMINI_API_KEY?.trim() ? 'gemini-vision' : 'demo-fallback',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/items', itemsRoutes);
app.use('/api/matches', matchesRoutes);
app.use('/api/verifications', verificationsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/recovery', recoveryRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/super-admin', superAdminRoutes);

// Multer & global error handler
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err.message);
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'Uploaded image exceeds the 5MB limit.' });
  }
  return res.status(err.status || 400).json({ error: err.message || 'Server error' });
});

async function bootstrap() {
  await connectDB();
  await seedIfEmpty();
  app.listen(PORT, () => {
    console.log(`FindIt AI server running on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Fatal startup error:', err);
  process.exit(1);
});

