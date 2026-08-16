import rateLimit from 'express-rate-limit';

// 1. Global rate limiter for general API routes (100 requests per 1 minute window per IP)
export const globalRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 100, // Limit each IP to 100 requests per minute
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many requests from this IP. Rate limit is 100 requests per minute.',
  },
});

// 2. Sensitive endpoint rate limiter for auth & admin endpoints (15 requests per 15 minutes per IP)
export const strictRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many sensitive requests from this IP. Please try again after 15 minutes.',
  },
});

// 3. Admin login & verify rate limiter (5 attempts per 15 minutes per IP)
export const adminAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Too many admin authentication attempts. Request blocked for 15 minutes.',
  },
});

// 4. Checkout & Order rate limiter (20 order creations per 15 minutes per IP)
export const checkoutRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Order rate limit exceeded. Please wait before creating more orders.',
  },
});

// 5. Catalog & Search rate limiter (60 catalog queries per 1 minute per IP)
export const catalogRateLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: 'Product catalog query rate limit exceeded. Please slow down your requests.',
  },
});
