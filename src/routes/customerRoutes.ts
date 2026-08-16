import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  updateProfileSchema,
  createAddressSchema,
  updateAddressSchema,
  addressIdParamSchema,
  createPrescriptionSchema,
  getOrdersQuerySchema,
  orderIdParamSchema,
} from '../schemas/customerSchemas.js';
import * as customerController from '../controllers/customerController.js';
import * as orderController from '../controllers/orderController.js';

const router = Router();

// Require auth on all customer endpoints
router.use(requireAuth);

// Profile Routes
router.get('/me', customerController.getProfile);
router.patch('/me', validate(updateProfileSchema), customerController.updateProfile);

// Delivery Addresses Routes
router.get('/me/addresses', customerController.getAddresses);
router.post('/me/addresses', validate(createAddressSchema), customerController.createAddress);
router.patch('/me/addresses/:id', validate(updateAddressSchema), customerController.updateAddress);
router.delete(
  '/me/addresses/:id',
  validate(addressIdParamSchema),
  customerController.deleteAddress
);

// Prescriptions Upload Route
router.post(
  '/me/prescriptions',
  validate(createPrescriptionSchema),
  customerController.uploadPrescription
);

// Customer Orders Routes
router.get('/me/orders', validate(getOrdersQuerySchema), orderController.getOrders);
router.get('/me/orders/:id', validate(orderIdParamSchema), orderController.getOrderDetail);

export default router;
