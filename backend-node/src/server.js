require('dotenv').config();
const http = require('http');
const path = require('path');
const zlib = require('zlib');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');

const authRoutes = require('./routes/authRoutes');
const propertyRoutes = require('./routes/propertyRoutes');
const visitRoutes = require('./routes/visitRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const adminRoutes = require('./routes/adminRoutes');
const aiRoutes = require('./routes/aiRoutes');
const { registerChatHandler } = require('./sockets/chatHandler');
const { uploadMiddleware, uploadDir } = require('./middlewares/uploadMiddleware');
const { authMiddleware, requireActiveAccount } = require('./middlewares/authMiddleware');
const { securityHeaders, createRateLimiter } = require('./middlewares/securityMiddleware');
const { ensureSchemaReady } = require('./config/ensureSchema');

ensureSchemaReady();

const allowedOrigins = (process.env.CLIENT_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

function isOriginAllowed(origin) {
  if (!origin) return true; // non-browser / same-origin / server-to-server
  if (allowedOrigins.length === 0) return true;
  if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) return true;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) return true;
  if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)) return true;
  return false;
}

const corsOptions = {
  origin: (origin, cb) => {
    if (isOriginAllowed(origin)) return cb(null, true);
    return cb(new Error('Origin not allowed by CORS'));
  },
  credentials: true,
};

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: corsOptions.origin, methods: ['GET', 'POST'] },
});
registerChatHandler(io);
app.set('io', io);

app.use(securityHeaders);
app.use(cors(corsOptions));
app.use(express.json({ limit: '105mb' }));
app.use(express.urlencoded({ limit: '105mb', extended: true }));

const apiRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 240,
  keyPrefix: 'api',
  message: 'Too many API requests. Please wait a moment and try again.',
});
const uploadRateLimiter = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 40,
  keyPrefix: 'upload',
  message: 'Upload rate limit reached. Please wait a few minutes.',
});

app.use('/api/v1', apiRateLimiter);

// Lightweight non-blocking gzip compression for JSON API responses (>1.5KB)
app.use('/api/v1', (req, res, next) => {
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!acceptEncoding.includes('gzip')) return next();
  const origJson = res.json.bind(res);
  res.json = (body) => {
    try {
      const jsonStr = JSON.stringify(body);
      if (!jsonStr || jsonStr.length < 1536 || jsonStr.length > 5 * 1024 * 1024 || res.headersSent) {
        return origJson(body);
      }
      zlib.gzip(jsonStr, (err, compressed) => {
        if (err || res.headersSent) return origJson(body);
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        return res.send(compressed);
      });
      return res;
    } catch {
      return origJson(body);
    }
  };
  return next();
});

app.use('/uploads', express.static(uploadDir, {
  dotfiles: 'deny',
  setHeaders: (res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
  },
}));

app.get('/api/v1/health', (_req, res) => res.json({ status: 'ok', service: 'prent-backend', time: new Date().toISOString() }));

// Universal media & verification document upload (authenticated active users only)
app.post('/api/v1/upload', authMiddleware, requireActiveAccount, uploadRateLimiter, uploadMiddleware.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'No file uploaded' });
  const protocol = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.get('host') || 'localhost:5000';
  const fullUrl = `${protocol}://${host}/uploads/${req.file.filename}`;
  res.status(201).json({
    url: fullUrl,
    relativeUrl: `/uploads/${req.file.filename}`,
    filename: req.file.filename,
    originalName: req.file.originalname,
    size: req.file.size,
  });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/notifications', (req, res, next) => {
  req.url = '/notifications' + req.url;
  authRoutes(req, res, next);
});
app.use('/api/v1/properties', propertyRoutes);
app.use('/api/v1/visits', visitRoutes);
app.use('/api/v1/payments', paymentRoutes);
app.use('/api/v1/ai', aiRoutes);
app.use('/api/v1', adminRoutes); // /ratings, /reports, /admin/*, /owner/face-verify

// Central error handler (never expose internal stack/DB errors in production)
// eslint-disable-next-line no-unused-vars
app.use((err, _req, res, _next) => {
  console.error(err);
  const status = err.status || 500;
  const isProd = process.env.NODE_ENV === 'production';
  const safeMessage = status >= 500 && isProd ? 'Internal server error' : (err.message || 'Internal server error');
  res.status(status).json({ message: safeMessage });
});

const PORT = Number(process.env.PORT || 5000);
server.listen(PORT, '0.0.0.0', () => console.log(`PointKey API listening on http://127.0.0.1:${PORT} [SMTP: ${process.env.EMAIL_SMTP_USER || 'none'}]`));
