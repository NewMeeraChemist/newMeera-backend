import { Request, Response, NextFunction } from 'express';
import { ApiResponse, Category, Brand, HealthConcern } from '../types/index.js';
import * as catalogService from '../services/catalogService.js';

function setCacheHeaders(
  res: Response,
  maxAgeSeconds: number = 60,
  sMaxAgeSeconds: number = 300
): void {
  res.setHeader(
    'Cache-Control',
    `public, max-age=${maxAgeSeconds}, s-maxage=${sMaxAgeSeconds}, stale-while-revalidate=600`
  );
}

export async function getProducts(
  req: Request,
  res: Response<ApiResponse<catalogService.PaginatedProductsResponse>>,
  next: NextFunction
): Promise<void> {
  try {
    const queryParams: catalogService.GetProductsQueryParams = {
      category: req.query.category as string | undefined,
      brand: req.query.brand as string | undefined,
      concern: req.query.concern as string | undefined,
      search: req.query.search as string | undefined,
      minPrice: req.query.minPrice ? Number(req.query.minPrice) : undefined,
      maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
      requiresPrescription:
        req.query.requiresPrescription !== undefined
          ? req.query.requiresPrescription === 'true'
          : undefined,
      sortBy: req.query.sortBy as catalogService.GetProductsQueryParams['sortBy'],
      page: Number(req.query.page) || 1,
      pageSize: Number(req.query.pageSize) || 12,
    };

    const result = await catalogService.getProductsList(queryParams);
    setCacheHeaders(res, 60, 300);

    res.status(200).json({
      success: true,
      data: result,
      message: 'Products catalog retrieved successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function getProductBySlug(
  req: Request,
  res: Response<ApiResponse<catalogService.ProductDetailResponse>>,
  next: NextFunction
): Promise<void> {
  try {
    const { slug } = req.params;
    const result = await catalogService.getProductBySlug(slug);
    setCacheHeaders(res, 120, 600);

    res.status(200).json({
      success: true,
      data: result,
      message: 'Product details retrieved successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function getCategories(
  _req: Request,
  res: Response<ApiResponse<Category[]>>,
  next: NextFunction
): Promise<void> {
  try {
    const categories = await catalogService.getCategoriesList();
    setCacheHeaders(res, 300, 1800);

    res.status(200).json({
      success: true,
      data: categories,
      message: 'Categories retrieved successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function getCategoryBySlug(
  req: Request,
  res: Response<ApiResponse<Category>>,
  next: NextFunction
): Promise<void> {
  try {
    const { slug } = req.params;
    const category = await catalogService.getCategoryBySlug(slug);
    setCacheHeaders(res, 300, 1800);

    res.status(200).json({
      success: true,
      data: category,
      message: 'Category retrieved successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function getBrands(
  _req: Request,
  res: Response<ApiResponse<Brand[]>>,
  next: NextFunction
): Promise<void> {
  try {
    const brands = await catalogService.getBrandsList();
    setCacheHeaders(res, 300, 1800);

    res.status(200).json({
      success: true,
      data: brands,
      message: 'Brands retrieved successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function getConcerns(
  _req: Request,
  res: Response<ApiResponse<HealthConcern[]>>,
  next: NextFunction
): Promise<void> {
  try {
    const concerns = await catalogService.getConcernsList();
    setCacheHeaders(res, 300, 1800);

    res.status(200).json({
      success: true,
      data: concerns,
      message: 'Health concerns retrieved successfully',
    });
  } catch (error) {
    next(error);
  }
}
