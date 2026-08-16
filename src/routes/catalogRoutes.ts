import { Router } from 'express';
import { catalogRateLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import {
  getProductsQuerySchema,
  productSlugParamSchema,
  categorySlugParamSchema,
} from '../schemas/catalogSchemas.js';
import * as catalogController from '../controllers/catalogController.js';

const router = Router();

// Products Catalog Routes (Rate limited per IP to prevent catalog scrapers)
router.get('/products', catalogRateLimiter, validate(getProductsQuerySchema), catalogController.getProducts);
router.get('/products/:slug', catalogRateLimiter, validate(productSlugParamSchema), catalogController.getProductBySlug);

// Categories Routes
router.get('/categories', catalogController.getCategories);
router.get(
  '/categories/:slug',
  validate(categorySlugParamSchema),
  catalogController.getCategoryBySlug
);

// Brands & Concerns Routes
router.get('/brands', catalogController.getBrands);
router.get('/concerns', catalogController.getConcerns);

export default router;
