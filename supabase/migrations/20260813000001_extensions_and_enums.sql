-- Migration 1: Enable required extensions and define custom ENUM types
-- Target: Supabase Postgres

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Order Status Enum
DO $$ BEGIN
    CREATE TYPE order_status_enum AS ENUM (
        'pending', 
        'confirmed', 
        'packed', 
        'shipped', 
        'delivered', 
        'cancelled', 
        'refunded'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Payment Status Enum
DO $$ BEGIN
    CREATE TYPE payment_status_enum AS ENUM (
        'pending', 
        'paid', 
        'failed', 
        'refunded'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Prescription Review Status Enum
DO $$ BEGIN
    CREATE TYPE prescription_status_enum AS ENUM (
        'pending_review', 
        'approved', 
        'rejected'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- Admin User Role Enum
DO $$ BEGIN
    CREATE TYPE admin_role_enum AS ENUM (
        'super_admin', 
        'manager', 
        'support'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;
