import { Router } from 'express';
import { customerSignup, customerLogin } from '../controllers/authController.js';
import { strictRateLimiter } from '../middleware/rateLimiters.js';

const router = Router();

// Public Auth Routes
router.post('/auth/signup', strictRateLimiter, customerSignup);
router.post('/auth/login', strictRateLimiter, customerLogin);

export default router;
