import { Request, Response, NextFunction } from 'express';
import { ApiResponse, Order } from '../types/index.js';
import * as orderService from '../services/orderService.js';
import { AppError } from '../utils/appError.js';

export async function getOrders(
  req: Request,
  res: Response<ApiResponse<orderService.PaginatedOrdersResponse>>,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const page = Number(req.query.page) || 1;
    const pageSize = Number(req.query.pageSize) || 10;
    const status = req.query.status as string | undefined;

    const result = await orderService.getCustomerOrders(req.user.id, page, pageSize, status);

    res.status(200).json({
      success: true,
      data: result,
      message: 'Orders retrieved successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function getOrderDetail(
  req: Request,
  res: Response<ApiResponse<orderService.OrderDetailResult>>,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const { id } = req.params;
    const result = await orderService.getCustomerOrderDetail(req.user.id, id);

    res.status(200).json({
      success: true,
      data: result,
      message: 'Order detail retrieved successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function createOrder(
  req: Request,
  res: Response<ApiResponse<Order>>,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required to place an order', 401);
    }
    const userId = req.user.id;
    const order = await orderService.createOrderFromCart(userId, req.body);

    res.status(201).json({
      success: true,
      data: order,
      message: 'Order created successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function cancelOrder(
  req: Request,
  res: Response<ApiResponse<Order>>,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const { id } = req.params;
    const order = await orderService.cancelCustomerOrder(req.user.id, id);

    res.status(200).json({
      success: true,
      data: order,
      message: 'Order cancelled successfully and stock restored',
    });
  } catch (error) {
    next(error);
  }
}
