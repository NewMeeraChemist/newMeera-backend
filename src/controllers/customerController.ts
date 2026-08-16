import { Request, Response, NextFunction } from 'express';
import { ApiResponse, Address, Prescription } from '../types/index.js';
import * as customerService from '../services/customerService.js';
import { AppError } from '../utils/appError.js';

export async function getProfile(
  req: Request,
  res: Response<ApiResponse<customerService.CustomerProfileData>>,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const profile = await customerService.getCustomerProfile(req.user.id, req.user.email || '');

    res.status(200).json({
      success: true,
      data: profile,
      message: 'Customer profile retrieved successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function updateProfile(
  req: Request,
  res: Response<ApiResponse<customerService.CustomerProfileData>>,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const updatedProfile = await customerService.updateCustomerProfile(req.user.id, {
      fullName: req.body.fullName,
      phone: req.body.phone,
    });

    res.status(200).json({
      success: true,
      data: updatedProfile,
      message: 'Customer profile updated successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function getAddresses(
  req: Request,
  res: Response<ApiResponse<Address[]>>,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const addresses = await customerService.getCustomerAddresses(req.user.id);

    res.status(200).json({
      success: true,
      data: addresses,
      message: 'Addresses retrieved successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function createAddress(
  req: Request,
  res: Response<ApiResponse<Address>>,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const address = await customerService.createCustomerAddress(req.user.id, req.body);

    res.status(201).json({
      success: true,
      data: address,
      message: 'Address created successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function updateAddress(
  req: Request,
  res: Response<ApiResponse<Address>>,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const { id } = req.params;
    const address = await customerService.updateCustomerAddress(req.user.id, id, req.body);

    res.status(200).json({
      success: true,
      data: address,
      message: 'Address updated successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function deleteAddress(
  req: Request,
  res: Response<ApiResponse<null>>,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const { id } = req.params;
    await customerService.deleteCustomerAddress(req.user.id, id);

    res.status(200).json({
      success: true,
      data: null,
      message: 'Address deleted successfully',
    });
  } catch (error) {
    next(error);
  }
}

export async function uploadPrescription(
  req: Request,
  res: Response<
    ApiResponse<{
      prescription: Prescription;
      signedUploadUrl: string;
      path: string;
    }>
  >,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError('Authentication required', 401);
    }

    const { fileName, orderId } = req.body;
    const result = await customerService.createPrescriptionUploadUrl(
      req.user.id,
      fileName,
      orderId
    );

    res.status(201).json({
      success: true,
      data: result,
      message: 'Prescription upload record created. Use signedUploadUrl to PUT prescription file.',
    });
  } catch (error) {
    next(error);
  }
}
