import { Router } from 'express';
import { requireAuth, requireAdmin, requireSuperAdmin } from '../middleware/auth.js';
import { adminAuthLimiter } from '../middleware/rateLimiters.js';
import * as adminController from '../controllers/adminController.js';

const router = Router();

// Admin Verification Endpoint (with 5 req / 15 min rate limiter)
router.get('/admin/verify', adminAuthLimiter, requireAuth, requireAdmin, adminController.verifyAdminStatus);

// All routes below require active admin authentication
router.use('/admin', requireAuth, requireAdmin);

// Dashboard Metrics
router.get('/admin/dashboard/stats', adminController.getDashboardStats);

// Products Management
router.get('/admin/products', adminController.getProducts);
router.post('/admin/products', adminController.createProduct);
router.put('/admin/products/:id', adminController.updateProduct);
router.delete('/admin/products/:id', adminController.softDeleteProduct);
router.post('/admin/products/upload-url', adminController.getProductImageUploadUrl);

// Orders Management
router.get('/admin/orders', adminController.getAllOrders);
router.get('/admin/orders/:id', adminController.getOrderDetail);
router.patch('/admin/orders/:id/status', adminController.updateOrderStatus);

// Prescriptions Queue
router.get('/admin/prescriptions', adminController.getAllPrescriptions);
router.get('/admin/prescriptions/:id/signed-url', adminController.getPrescriptionSignedUrl);
router.patch('/admin/prescriptions/:id/review', adminController.updatePrescriptionStatus);

// Customer Directory
router.get('/admin/customers', adminController.getCustomers);
router.get('/admin/customers/:id', adminController.getCustomerDetail);

// Admin Team Management (Super Admin only)
router.get('/admin/team', requireSuperAdmin, adminController.getAdminUsers);
router.post('/admin/team/invite', requireSuperAdmin, adminController.inviteAdminUser);
router.patch('/admin/team/:id', requireSuperAdmin, adminController.updateAdminUser);

export default router;
