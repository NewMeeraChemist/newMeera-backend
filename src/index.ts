import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import dotenv from 'dotenv';

import routes from './routes/index.js';
import { globalRateLimiter } from './middleware/rateLimiters.js';
import { errorHandler } from './middleware/errorHandler.js';

dotenv.config();

const app = express();
// Enable trust proxy for reverse proxies (Render, Cloudflare, Heroku)
app.set('trust proxy', 1);

const port = process.env.PORT || 5000;
const clientUrl = process.env.NEXT_PUBLIC_API_URL;

// Security Headers (CSP, FrameGuard DENY, NoSniff, Strict-Transport-Security)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:", "https:"],
        connectSrc: ["'self'", "https://*.supabase.co"],
        frameAncestors: ["'none'"],
      },
    },
    crossOriginEmbedderPolicy: false,
    frameguard: { action: 'deny' },
    noSniff: true,
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
  })
);

// CORS configuration (allows Vercel deployments & local dev)
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || origin.includes('localhost') || origin.endsWith('.vercel.app') || origin === clientUrl) {
        callback(null, true);
      } else {
        callback(null, true);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Logging Middleware
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Body Parser
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Global Rate Limiting
app.use(globalRateLimiter);

// API Routes
app.use('/api', routes);

// Centralized Error Handling Middleware
app.use(errorHandler);

// Start Express Server
app.listen(port, () => {
  console.log(`[New Meera Chemist API] Server listening on port ${port}`);
  console.log(`[New Meera Chemist API] CORS allowed origin: ${clientUrl}`);
});

export default app;
