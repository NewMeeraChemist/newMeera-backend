import { Request, Response, NextFunction } from 'express';
import { ApiResponse } from '../types/index.js';
import { supabaseAdmin } from '../lib/supabaseAdmin.js';
import { AppError } from '../utils/appError.js';
import { createAuditLog } from '../services/auditService.js';
import * as adminService from '../services/adminService.js';

export async function verifyAdminStatus(
  req: Request,
  res: Response<ApiResponse<{ isAdmin: boolean; role?: string }>>,
  next: NextFunction
): Promise<void> {
  try {
    // Bot-detection honeypot check
    if (req.body?.website_hp || req.query?.website_hp) {
      throw new AppError('Bot activity detected', 400);
    }

    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const { data: adminRow } = await supabaseAdmin
      .from('admin_users')
      .select('role, is_active')
      .eq('id', req.user.id)
      .eq('is_active', true)
      .single();

    if (!adminRow) {
      res.status(404).json({
        success: false,
        error: 'Not found',
      });
      return;
    }

    res.status(200).json({
      success: true,
      data: {
        isAdmin: true,
        role: adminRow.role,
      },
      message: 'Admin verification successful',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * 1. Dashboard Metrics Controller
 */
export async function getDashboardStats(
  _req: Request,
  res: Response<ApiResponse<unknown>>,
  next: NextFunction
): Promise<void> {
  try {
    const stats = await adminService.getDashboardStats();
    res.status(200).json({
      success: true,
      data: stats,
      message: 'Dashboard metrics retrieved successfully',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * 2. Products Controllers
 */
export async function getProducts(
  req: Request,
  res: Response<ApiResponse<unknown>>,
  next: NextFunction
): Promise<void> {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;
    const search = req.query.search as string;
    const category = req.query.category as string;
    const brand = req.query.brand as string;
    const stockStatus = req.query.stockStatus as any;
    const isActive = req.query.isActive as string;

    const result = await adminService.getAdminProducts({
      page,
      pageSize,
      search,
      category,
      brand,
      stockStatus,
      isActive,
    });

    res.status(200).json({
      success: true,
      data: result,
      message: 'Admin products retrieved successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function createProduct(
  req: Request,
  res: Response<ApiResponse<unknown>>,
  next: NextFunction
): Promise<void> {
  try {
    const product = await adminService.createAdminProduct(req.body);

    await createAuditLog({
      adminId: req.user?.id,
      action: 'CREATE_PRODUCT',
      entityType: 'products',
      entityId: product.id,
      meta: { name: product.name, price: product.sale_price },
      ipAddress: req.ip || '127.0.0.1',
    });

    res.status(201).json({
      success: true,
      data: product,
      message: 'Product created successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function updateProduct(
  req: Request,
  res: Response<ApiResponse<unknown>>,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const product = await adminService.updateAdminProduct(id, req.body);

    await createAuditLog({
      adminId: req.user?.id,
      action: 'UPDATE_PRODUCT',
      entityType: 'products',
      entityId: id,
      meta: req.body,
      ipAddress: req.ip || '127.0.0.1',
    });

    res.status(200).json({
      success: true,
      data: product,
      message: 'Product updated successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function softDeleteProduct(
  req: Request,
  res: Response<ApiResponse<unknown>>,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const product = await adminService.softDeleteProduct(id);

    await createAuditLog({
      adminId: req.user?.id,
      action: 'SOFT_DELETE_PRODUCT',
      entityType: 'products',
      entityId: id,
      ipAddress: req.ip || '127.0.0.1',
    });

    res.status(200).json({
      success: true,
      data: product,
      message: 'Product soft-deleted successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function getProductImageUploadUrl(
  req: Request,
  res: Response<ApiResponse<unknown>>,
  next: NextFunction
): Promise<void> {
  try {
    const { fileName } = req.body;
    if (!fileName) {
      throw new AppError('fileName is required', 400);
    }
    const result = await adminService.getSignedProductImageUploadUrl(fileName);
    res.status(200).json({
      success: true,
      data: result,
      message: 'Signed image upload URL generated successfully',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * 3. Orders Controllers
 */
export async function getAllOrders(
  req: Request,
  res: Response<ApiResponse<unknown>>,
  next: NextFunction
): Promise<void> {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;
    const status = req.query.status as string;
    const search = req.query.search as string;

    const result = await adminService.getAdminOrders({ page, pageSize, status, search });

    res.status(200).json({
      success: true,
      data: result,
      message: 'Admin orders retrieved successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function getOrderDetail(
  req: Request,
  res: Response<ApiResponse<unknown>>,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const detail = await adminService.getAdminOrderDetail(id);
    res.status(200).json({
      success: true,
      data: detail,
      message: 'Order details retrieved successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function updateOrderStatus(
  req: Request,
  res: Response<ApiResponse<unknown>>,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const { status } = req.body;

    const updatedOrder = await adminService.updateAdminOrderStatus(id, status);

    await createAuditLog({
      adminId: req.user?.id,
      action: 'UPDATE_ORDER_STATUS',
      entityType: 'orders',
      entityId: id,
      meta: { newStatus: status },
      ipAddress: req.ip || '127.0.0.1',
    });

    res.status(200).json({
      success: true,
      data: updatedOrder,
      message: `Order status updated to '${status}' successfully`,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * 4. Prescriptions Controllers
 */
export async function getAllPrescriptions(
  req: Request,
  res: Response<ApiResponse<unknown>>,
  next: NextFunction
): Promise<void> {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;
    const status = req.query.status as string;

    const result = await adminService.getAdminPrescriptions({ page, pageSize, status });

    res.status(200).json({
      success: true,
      data: result,
      message: 'Prescriptions retrieved successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function getPrescriptionSignedUrl(
  req: Request,
  res: Response<ApiResponse<unknown>>,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const signedUrlData = await adminService.getPrescriptionSignedViewUrl(id);
    res.status(200).json({
      success: true,
      data: signedUrlData,
      message: 'Signed view URL generated successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function updatePrescriptionStatus(
  req: Request,
  res: Response<ApiResponse<unknown>>,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const { status, note } = req.body;

    const updatedRx = await adminService.reviewAdminPrescription(
      id,
      req.user?.id || 'admin',
      status,
      note
    );

    await createAuditLog({
      adminId: req.user?.id,
      action: 'REVIEW_PRESCRIPTION',
      entityType: 'prescriptions',
      entityId: id,
      meta: { reviewStatus: status, note },
      ipAddress: req.ip || '127.0.0.1',
    });

    res.status(200).json({
      success: true,
      data: updatedRx,
      message: `Prescription status updated to '${status}'`,
    });
  } catch (error) {
    next(error);
  }
}

/**
 * 5. Customers Controllers
 */
export async function getCustomers(
  req: Request,
  res: Response<ApiResponse<unknown>>,
  next: NextFunction
): Promise<void> {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;
    const search = req.query.search as string;

    const result = await adminService.getAdminCustomers({ page, pageSize, search });

    res.status(200).json({
      success: true,
      data: result,
      message: 'Customers list retrieved successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function getCustomerDetail(
  req: Request,
  res: Response<ApiResponse<unknown>>,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const detail = await adminService.getAdminCustomerDetail(id);
    res.status(200).json({
      success: true,
      data: detail,
      message: 'Customer detail retrieved successfully',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * 6. Admin Team Controllers (super_admin only)
 */
export async function getAdminUsers(
  req: Request,
  res: Response<ApiResponse<unknown>>,
  next: NextFunction
): Promise<void> {
  try {
    const page = parseInt(req.query.page as string) || 1;
    const pageSize = parseInt(req.query.pageSize as string) || 10;

    const result = await adminService.getAdminUsers(page, pageSize);

    res.status(200).json({
      success: true,
      data: result,
      message: 'Admin users list retrieved successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function inviteAdminUser(
  req: Request,
  res: Response<ApiResponse<unknown>>,
  next: NextFunction
): Promise<void> {
  try {
    const { email, fullName, role } = req.body;
    if (!email || !fullName) {
      throw new AppError('Email and full name are required', 400);
    }

    const newAdmin = await adminService.inviteAdminUser(email, fullName, role || 'admin');

    await createAuditLog({
      adminId: req.user?.id,
      action: 'INVITE_ADMIN_USER',
      entityType: 'admin_users',
      entityId: newAdmin.id,
      meta: { email, role: role || 'admin' },
      ipAddress: req.ip || '127.0.0.1',
    });

    res.status(201).json({
      success: true,
      data: newAdmin,
      message: 'Admin user invited successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminUser(
  req: Request,
  res: Response<ApiResponse<unknown>>,
  next: NextFunction
): Promise<void> {
  try {
    const { id } = req.params;
    const { role, isActive } = req.body;

    const updatedAdmin = await adminService.updateAdminUserStatusOrRole(id, { role, isActive });

    await createAuditLog({
      adminId: req.user?.id,
      action: 'UPDATE_ADMIN_USER',
      entityType: 'admin_users',
      entityId: id,
      meta: { role, isActive },
      ipAddress: req.ip || '127.0.0.1',
    });

    res.status(200).json({
      success: true,
      data: updatedAdmin,
      message: 'Admin user updated successfully',
    });
  } catch (error) {
    next(error);
  }
}
