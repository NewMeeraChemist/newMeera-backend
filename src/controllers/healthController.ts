import { Request, Response, NextFunction } from 'express';
import { ApiResponse } from '../types/index.js';
import { supabaseAdmin } from '../lib/supabaseAdmin.js';

export interface HealthCheckData {
  status: string;
  timestamp: string;
  uptime: number;
  environment: string;
  supabaseConnected: boolean;
}

export async function getHealthCheck(
  _req: Request,
  res: Response<ApiResponse<HealthCheckData>>,
  next: NextFunction
): Promise<void> {
  try {
    let supabaseConnected = false;
    try {
      const { data, error } = await supabaseAdmin.from('categories').select('id').limit(1);
      if (!error && data) {
        supabaseConnected = true;
      }
    } catch {
      supabaseConnected = false;
    }

    res.status(200).json({
      success: true,
      data: {
        status: 'OK',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: process.env.NODE_ENV || 'development',
        supabaseConnected,
      },
      message: 'New Meera Chemist REST API Health Status',
    });
  } catch (error) {
    next(error);
  }
}
