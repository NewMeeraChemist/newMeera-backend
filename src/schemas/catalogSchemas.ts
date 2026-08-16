import { z } from 'zod';

export const getProductsQuerySchema = z.object({
  query: z.object({
    category: z.string().optional(),
    brand: z.string().optional(),
    concern: z.string().optional(),
    search: z.string().optional(),
    minPrice: z
      .string()
      .optional()
      .transform((val) => (val ? parseFloat(val) : undefined)),
    maxPrice: z
      .string()
      .optional()
      .transform((val) => (val ? parseFloat(val) : undefined)),
    requiresPrescription: z
      .string()
      .optional()
      .transform((val) => (val !== undefined ? val === 'true' : undefined)),
    sortBy: z.enum(['price_asc', 'price_desc', 'newest', 'name_asc']).optional().default('newest'),
    page: z
      .string()
      .optional()
      .default('1')
      .transform((val) => Math.max(1, parseInt(val, 10) || 1)),
    pageSize: z
      .string()
      .optional()
      .default('12')
      .transform((val) => Math.min(50, Math.max(1, parseInt(val, 10) || 12))),
  }),
});

export const productSlugParamSchema = z.object({
  params: z.object({
    slug: z.string().min(1, 'Product slug is required'),
  }),
});

export const categorySlugParamSchema = z.object({
  params: z.object({
    slug: z.string().min(1, 'Category slug is required'),
  }),
});
