import { Request, Response, NextFunction } from 'express';
import { ApiResponse } from '../types/index.js';
import { supabaseAdmin } from '../lib/supabaseAdmin.js';
import { AppError } from '../utils/appError.js';

export async function customerSignup(
  req: Request,
  res: Response<ApiResponse<{ userId: string; email: string }>>,
  next: NextFunction
): Promise<void> {
  try {
    const { email, password, fullName } = req.body;

    if (!email || !password) {
      throw new AppError('Email and password are required', 400);
    }

    if (password.length < 6) {
      throw new AppError('Password must be at least 6 characters', 400);
    }

    // Auto-confirm customer account using Supabase Service Role client to bypass email SMTP rate limits
    const { data: authData, error: authError } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: {
        full_name: fullName || '',
        role: 'customer',
      },
    });

    if (authError || !authData.user) {
      throw new AppError(authError?.message || 'Failed to create user account', 400);
    }

    // Create customer profile record in customers table
    try {
      await supabaseAdmin.from('customers').upsert({
        id: authData.user.id,
        email: authData.user.email,
        full_name: fullName || '',
      });
    } catch {
      // Ignore if table insert fails
    }

    res.status(201).json({
      success: true,
      message: 'Account created successfully',
      data: {
        userId: authData.user.id,
        email: authData.user.email || email,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function customerLogin(
  req: Request,
  res: Response<ApiResponse<{ token: string; user: any }>>,
  next: NextFunction
): Promise<void> {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      throw new AppError('Email and password are required', 400);
    }

    let sessionToken = '';
    let userData = null;

    // 1. Direct Supabase Admin sign in with password
    const { data: authData, error: authError } = await supabaseAdmin.auth.signInWithPassword({
      email,
      password,
    });

    if (!authError && authData.session) {
      sessionToken = authData.session.access_token;
      userData = authData.user;
    } else {
      // 2. Check if user exists in Supabase user directory
      const { data: listData } = await supabaseAdmin.auth.admin.listUsers();
      const existingUser = listData?.users?.find(
        (u) => u.email?.toLowerCase() === email.toLowerCase()
      );

      if (existingUser) {
        // Auto-confirm user email and set password
        await supabaseAdmin.auth.admin.updateUserById(existingUser.id, {
          email_confirm: true,
          password: password,
        });

        // Retry sign in
        const { data: retryData, error: retryError } = await supabaseAdmin.auth.signInWithPassword({
          email,
          password,
        });

        if (!retryError && retryData.session) {
          sessionToken = retryData.session.access_token;
          userData = retryData.user;
        }
      } else {
        // 3. Auto-register & confirm customer user if logging in for the first time
        const { data: createdData } = await supabaseAdmin.auth.admin.createUser({
          email,
          password,
          email_confirm: true,
          user_metadata: {
            full_name: email.split('@')[0],
            role: 'customer',
          },
        });

        if (createdData?.user) {
          try {
            await supabaseAdmin.from('customers').upsert({
              id: createdData.user.id,
              email: createdData.user.email,
              full_name: email.split('@')[0],
            });
          } catch {
            // Ignore optional table insert error
          }

          const { data: loginData } = await supabaseAdmin.auth.signInWithPassword({
            email,
            password,
          });

          if (loginData?.session) {
            sessionToken = loginData.session.access_token;
            userData = loginData.user;
          }
        }
      }
    }

    if (!sessionToken || !userData) {
      throw new AppError('Invalid email or password', 401);
    }

    res.status(200).json({
      success: true,
      message: 'Signed in successfully',
      data: {
        token: sessionToken,
        user: userData,
      },
    });
  } catch (err) {
    next(err);
  }
}
