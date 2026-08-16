import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { checkoutRateLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import { createOrderSchema, orderIdParamSchema } from '../schemas/customerSchemas.js';
import * as orderController from '../controllers/orderController.js';

const router = Router();

// Require auth on all order creation/modification endpoints
router.use(requireAuth);

// Order Creation & Cancellation Routes (Rate limited per IP)
router.post('/orders', checkoutRateLimiter, validate(createOrderSchema), orderController.createOrder);
router.post('/orders/:id/cancel', checkoutRateLimiter, validate(orderIdParamSchema), orderController.cancelOrder);

export default router;
