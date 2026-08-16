import { supabaseAdmin } from '../lib/supabaseAdmin.js';
import { AppError } from '../utils/appError.js';
import {
  Product,
  Category,
  Brand,
  HealthConcern,
  ProductImage,
  Review,
} from '../types/index.js';

export interface GetProductsQueryParams {
  category?: string;
  brand?: string;
  concern?: string;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  requiresPrescription?: boolean;
  sortBy?: 'price_asc' | 'price_desc' | 'newest' | 'name_asc';
  page: number;
  pageSize: number;
}

export interface PaginatedProductsResponse {
  products: Product[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface ProductDetailResponse {
  product: Product;
  images: ProductImage[];
  reviews: Review[];
  ratingSummary: {
    averageRating: number;
    totalReviews: number;
  };
  relatedProducts: Product[];
}

export async function getProductsList(
  params: GetProductsQueryParams
): Promise<PaginatedProductsResponse> {
  const {
    category,
    brand,
    concern,
    search,
    minPrice,
    maxPrice,
    requiresPrescription,
    sortBy = 'newest',
    page = 1,
    pageSize = 12,
  } = params;

  // Enforce page size cap (maximum 50 products per page to prevent scrapers dumping catalog)
  const cappedPageSize = Math.min(Math.max(1, Number(pageSize) || 12), 50);

  let query = supabaseAdmin.from('products').select('*', { count: 'exact' }).eq('is_active', true);

  // Category filter (slug or UUID)
  if (category) {
    // Check if category parameter is a UUID or slug
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(category);
    if (isUuid) {
      query = query.eq('category_id', category);
    } else {
      const { data: catRecord } = await supabaseAdmin
        .from('categories')
        .select('id')
        .eq('slug', category)
        .single();
      if (catRecord) {
        query = query.eq('category_id', catRecord.id);
      } else {
        // Category slug not found -> return empty results
        return {
          products: [],
          pagination: { page, pageSize, total: 0, totalPages: 0 },
        };
      }
    }
  }

  // Brand filter (slug or UUID)
  if (brand) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(brand);
    if (isUuid) {
      query = query.eq('brand_id', brand);
    } else {
      const { data: brandRecord } = await supabaseAdmin
        .from('brands')
        .select('id')
        .eq('slug', brand)
        .single();
      if (brandRecord) {
        query = query.eq('brand_id', brandRecord.id);
      } else {
        return {
          products: [],
          pagination: { page, pageSize, total: 0, totalPages: 0 },
        };
      }
    }
  }

  // Concern filter
  if (concern) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(concern);
    let concernId = concern;
    if (!isUuid) {
      const { data: concernRecord } = await supabaseAdmin
        .from('concerns')
        .select('id')
        .eq('slug', concern)
        .single();
      if (concernRecord) {
        concernId = concernRecord.id;
      }
    }

    const { data: productConcerns } = await supabaseAdmin
      .from('product_concerns')
      .select('product_id')
      .eq('concern_id', concernId);

    const matchingProductIds = productConcerns?.map((pc) => pc.product_id) || [];
    if (matchingProductIds.length === 0) {
      return {
        products: [],
        pagination: { page, pageSize, total: 0, totalPages: 0 },
      };
    }
    query = query.in('id', matchingProductIds);
  }

  // Search filter (keyword in name or description)
  if (search) {
    query = query.or(`name.ilike.%${search}%,description.ilike.%${search}%`);
  }

  // Price range filters
  if (minPrice !== undefined) {
    query = query.gte('sale_price', minPrice);
  }
  if (maxPrice !== undefined) {
    query = query.lte('sale_price', maxPrice);
  }

  // Prescription filter
  if (requiresPrescription !== undefined) {
    query = query.eq('requires_prescription', requiresPrescription);
  }

  // Sorting
  switch (sortBy) {
    case 'price_asc':
      query = query.order('sale_price', { ascending: true });
      break;
    case 'price_desc':
      query = query.order('sale_price', { ascending: false });
      break;
    case 'name_asc':
      query = query.order('name', { ascending: true });
      break;
    case 'newest':
    default:
      query = query.order('created_at', { ascending: false });
      break;
  }

  // Pagination bounds (capped at max 50)
  const from = (page - 1) * cappedPageSize;
  const to = from + cappedPageSize - 1;
  query = query.range(from, to);

  const { data, count, error } = await query;

  if (error) {
    throw new AppError(`Failed to fetch products: ${error.message}`, 500);
  }

  const total = count || 0;
  const totalPages = Math.ceil(total / cappedPageSize);

  const formattedProducts: Product[] = (data || []).map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    categoryId: row.category_id,
    brandId: row.brand_id,
    mrp: Number(row.mrp),
    salePrice: Number(row.sale_price),
    stockQty: row.stock_qty,
    sku: row.sku,
    requiresPrescription: row.requires_prescription,
    isActive: row.is_active,
    thumbnailUrl: row.thumbnail_url,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  return {
    products: formattedProducts,
    pagination: {
      page,
      pageSize,
      total,
      totalPages,
    },
  };
}

export async function getProductBySlug(slug: string): Promise<ProductDetailResponse> {
  // 1. Fetch single active product
  const { data: productRow, error: productError } = await supabaseAdmin
    .from('products')
    .select('*')
    .eq('slug', slug)
    .eq('is_active', true)
    .single();

  if (productError || !productRow) {
    throw new AppError('Product not found', 404);
  }

  const productId = productRow.id;

  // 2. Fetch additional images
  const { data: imagesData } = await supabaseAdmin
    .from('product_images')
    .select('*')
    .eq('product_id', productId)
    .order('sort_order', { ascending: true });

  // 3. Fetch product reviews
  const { data: reviewsData } = await supabaseAdmin
    .from('reviews')
    .select('*')
    .eq('product_id', productId)
    .order('created_at', { ascending: false });

  // 4. Calculate rating summary
  const reviews: Review[] = (reviewsData || []).map((r) => ({
    id: r.id,
    productId: r.product_id,
    customerId: r.customer_id,
    rating: r.rating,
    comment: r.comment,
    createdAt: r.created_at,
  }));

  const totalReviews = reviews.length;
  const sumRating = reviews.reduce((sum, r) => sum + r.rating, 0);
  const averageRating = totalReviews > 0 ? Number((sumRating / totalReviews).toFixed(1)) : 0;

  // 5. Fetch up to 4 related products (same category or brand)
  let relatedQuery = supabaseAdmin
    .from('products')
    .select('*')
    .eq('is_active', true)
    .neq('id', productId)
    .limit(4);

  if (productRow.category_id) {
    relatedQuery = relatedQuery.eq('category_id', productRow.category_id);
  } else if (productRow.brand_id) {
    relatedQuery = relatedQuery.eq('brand_id', productRow.brand_id);
  }

  const { data: relatedData } = await relatedQuery;

  const product: Product = {
    id: productRow.id,
    name: productRow.name,
    slug: productRow.slug,
    description: productRow.description,
    categoryId: productRow.category_id,
    brandId: productRow.brand_id,
    mrp: Number(productRow.mrp),
    salePrice: Number(productRow.sale_price),
    stockQty: productRow.stock_qty,
    sku: productRow.sku,
    requiresPrescription: productRow.requires_prescription,
    isActive: productRow.is_active,
    thumbnailUrl: productRow.thumbnail_url,
    createdAt: productRow.created_at,
    updatedAt: productRow.updated_at,
  };

  let images: ProductImage[] = (imagesData || []).map((img) => ({
    id: img.id,
    productId: img.product_id,
    imageUrl: img.image_url,
    sortOrder: img.sort_order,
  }));

  if (images.length === 0 && productRow.thumbnail_url) {
    images = [
      {
        id: `thumb-${productRow.id}`,
        productId: productRow.id,
        imageUrl: productRow.thumbnail_url,
        sortOrder: 0,
      },
    ];
  }

  const relatedProducts: Product[] = (relatedData || []).map((r) => ({
    id: r.id,
    name: r.name,
    slug: r.slug,
    description: r.description,
    categoryId: r.category_id,
    brandId: r.brand_id,
    mrp: Number(r.mrp),
    salePrice: Number(r.sale_price),
    stockQty: r.stock_qty,
    sku: r.sku,
    requiresPrescription: r.requires_prescription,
    isActive: r.is_active,
    thumbnailUrl: r.thumbnail_url,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));

  return {
    product,
    images,
    reviews,
    ratingSummary: {
      averageRating,
      totalReviews,
    },
    relatedProducts,
  };
}

export async function getCategoriesList(): Promise<Category[]> {
  const { data, error } = await supabaseAdmin
    .from('categories')
    .select('*')
    .order('name', { ascending: true });

  if (error) {
    throw new AppError(`Failed to fetch categories: ${error.message}`, 500);
  }

  return (data || []).map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    parentId: row.parent_id,
    imageUrl: row.image_url,
    createdAt: row.created_at,
  }));
}

export async function getCategoryBySlug(slug: string): Promise<Category> {
  const { data, error } = await supabaseAdmin
    .from('categories')
    .select('*')
    .eq('slug', slug)
    .single();

  if (error || !data) {
    throw new AppError('Category not found', 404);
  }

  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    parentId: data.parent_id,
    imageUrl: data.image_url,
    createdAt: data.created_at,
  };
}

export async function getBrandsList(): Promise<Brand[]> {
  const { data, error } = await supabaseAdmin
    .from('brands')
    .select('*')
    .order('name', { ascending: true });

  if (error) {
    throw new AppError(`Failed to fetch brands: ${error.message}`, 500);
  }

  return (data || []).map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    logoUrl: row.logo_url,
    createdAt: row.created_at,
  }));
}

export async function getConcernsList(): Promise<HealthConcern[]> {
  const { data, error } = await supabaseAdmin
    .from('concerns')
    .select('*')
    .order('name', { ascending: true });

  if (error) {
    throw new AppError(`Failed to fetch health concerns: ${error.message}`, 500);
  }

  return (data || []).map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    iconUrl: row.icon_url,
    description: row.description,
    createdAt: row.created_at,
  }));
}
