import { Router } from 'express';
import healthRoutes from './healthRoutes.js';
import catalogRoutes from './catalogRoutes.js';
import customerRoutes from './customerRoutes.js';
import orderRoutes from './orderRoutes.js';
import adminRoutes from './adminRoutes.js';
import authRoutes from './authRoutes.js';
import { getCsrfTokenEndpoint } from '../middleware/csrf.js';

const router = Router();

// Health Check & CSRF Token Routes
router.use('/', healthRoutes);
router.use('/', authRoutes);
router.get('/csrf-token', getCsrfTokenEndpoint);

// Public Catalog Routes (/api/products, /api/categories, /api/brands, /api/concerns)
router.use('/', catalogRoutes);

// Authenticated Customer Profile, Address & Prescription Routes (/api/me, /api/me/addresses, /api/me/orders)
router.use('/', customerRoutes);

// Authenticated Order Creation & Cancellation Routes (/api/orders)
router.use('/', orderRoutes);

// Protected Admin Operations & Verification Routes (/api/admin)
router.use('/', adminRoutes);

export default router;
