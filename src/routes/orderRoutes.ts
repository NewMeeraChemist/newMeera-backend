import { Router } from 'express';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { checkoutRateLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import { createOrderSchema, orderIdParamSchema } from '../schemas/customerSchemas.js';
import * as orderController from '../controllers/orderController.js';

const router = Router();

// Order Creation Route (Supports logged-in and guest customers)
router.post('/orders', checkoutRateLimiter, optionalAuth, validate(createOrderSchema), orderController.createOrder);

// Cancellation Route (Requires authenticated user)
router.post('/orders/:id/cancel', requireAuth, checkoutRateLimiter, validate(orderIdParamSchema), orderController.cancelOrder);

export default router;
