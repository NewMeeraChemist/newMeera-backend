import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config();
dotenv.config({ path: path.resolve(process.cwd(), 'apps/api/.env') });

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !supabaseServiceRoleKey) {
  console.error('Error: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be defined in apps/api/.env');
  process.exit(1);
}

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

async function seedDatabase() {
  console.log('🌱 Starting Supabase database seeding for New Meera Chemist...');

  // 1. Seed Categories
  const categoriesData = [
    { name: 'Medicines', slug: 'medicines', image_url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=300&auto=format&fit=crop&q=80' },
    { name: 'Wellness & Supplements', slug: 'wellness-supplements', image_url: 'https://images.unsplash.com/photo-1577401239170-897942555fb3?w=300&auto=format&fit=crop&q=80' },
    { name: 'Personal Care', slug: 'personal-care', image_url: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=300&auto=format&fit=crop&q=80' },
    { name: 'Ayurveda & Herbs', slug: 'ayurveda-herbs', image_url: 'https://images.unsplash.com/photo-1585435557343-3b092031a831?w=300&auto=format&fit=crop&q=80' },
    { name: 'Baby Care', slug: 'baby-care', image_url: 'https://images.unsplash.com/photo-1515488042361-ee00e0ddd4e4?w=300&auto=format&fit=crop&q=80' },
    { name: 'Health Devices', slug: 'health-devices', image_url: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=300&auto=format&fit=crop&q=80' },
  ];

  console.log('Inserting categories...');
  const { data: categories, error: catErr } = await supabaseAdmin
    .from('categories')
    .upsert(categoriesData, { onConflict: 'slug' })
    .select();

  if (catErr) console.warn('Categories error:', catErr.message);

  // 2. Seed Brands
  const brandsData = [
    { name: 'Cipla', slug: 'cipla', logo_url: 'https://placehold.co/120x60/f0fdfa/0d9488?text=Cipla' },
    { name: 'Sun Pharma', slug: 'sun-pharma', logo_url: 'https://placehold.co/120x60/f0fdfa/0d9488?text=Sun+Pharma' },
    { name: 'Himalaya Wellness', slug: 'himalaya', logo_url: 'https://placehold.co/120x60/f0fdfa/0d9488?text=Himalaya' },
    { name: 'Dabur', slug: 'dabur', logo_url: 'https://placehold.co/120x60/f0fdfa/0d9488?text=Dabur' },
    { name: 'Dr. Morepen', slug: 'dr-morepen', logo_url: 'https://placehold.co/120x60/f0fdfa/0d9488?text=Dr.+Morepen' },
    { name: 'Abbott', slug: 'abbott', logo_url: 'https://placehold.co/120x60/f0fdfa/0d9488?text=Abbott' },
  ];

  console.log('Inserting brands...');
  const { data: brands, error: brandErr } = await supabaseAdmin
    .from('brands')
    .upsert(brandsData, { onConflict: 'slug' })
    .select();

  if (brandErr) console.warn('Brands error:', brandErr.message);

  // 3. Seed Health Concerns
  const concernsData = [
    { name: 'Diabetes Care', slug: 'diabetes-care', icon_url: 'Activity', description: 'Monitor & manage blood glucose levels' },
    { name: 'Cardiac & BP', slug: 'cardiac-bp', icon_url: 'Heart', description: 'Hypertension & heart health wellness' },
    { name: 'Immunity Booster', slug: 'immunity-booster', icon_url: 'ShieldCheck', description: 'Vitamins, Zinc & herbal supplements' },
    { name: 'Skin & Dermatology', slug: 'skin-dermatology', icon_url: 'Sparkles', description: 'Skincare, acne treatments & lotions' },
    { name: 'Joints & Bones', slug: 'joints-bones', icon_url: 'Bone', description: 'Calcium, Vitamin D3 & pain relief' },
  ];

  console.log('Inserting health concerns...');
  const { data: concerns, error: concernErr } = await supabaseAdmin
    .from('concerns')
    .upsert(concernsData, { onConflict: 'slug' })
    .select();

  if (concernErr) console.warn('Concerns error:', concernErr.message);

  // Helper maps
  const catMap = new Map((categories || []).map((c) => [c.slug, c.id]));
  const brandMap = new Map((brands || []).map((b) => [b.slug, b.id]));

  // 4. Seed Products
  const productsData = [
    {
      name: 'Multivitamin Daily Health Capsules (60 Softgels)',
      slug: 'multivitamin-daily-health-capsules',
      description: 'Comprehensive daily multivitamin with Zinc, Vitamin D3, B12 & Ginseng for energy and immune support.',
      category_id: catMap.get('wellness-supplements'),
      brand_id: brandMap.get('dr-morepen'),
      mrp: 699,
      sale_price: 499,
      stock_qty: 50,
      sku: 'HLTH-MVI-001',
      requires_prescription: false,
      is_active: true,
      thumbnail_url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400&auto=format&fit=crop&q=80',
    },
    {
      name: 'Digital Blood Pressure Monitor (Automatic Upper Arm)',
      slug: 'digital-blood-pressure-monitor',
      description: 'Medical-grade automatic digital BP machine with large LCD screen and pulse arrhythmia indicator.',
      category_id: catMap.get('health-devices'),
      brand_id: brandMap.get('dr-morepen'),
      mrp: 2499,
      sale_price: 1799,
      stock_qty: 25,
      sku: 'DEV-BP-002',
      requires_prescription: false,
      is_active: true,
      thumbnail_url: 'https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=400&auto=format&fit=crop&q=80',
    },
    {
      name: 'Amoxycillin 500mg Antibiotic Capsules (10 Strip)',
      slug: 'amoxycillin-500mg-capsules',
      description: 'Broad-spectrum prescription antibiotic for bacterial infections. Requires valid doctor prescription.',
      category_id: catMap.get('medicines'),
      brand_id: brandMap.get('cipla'),
      mrp: 145,
      sale_price: 110,
      stock_qty: 100,
      sku: 'MED-AMX-500',
      requires_prescription: true,
      is_active: true,
      thumbnail_url: 'https://images.unsplash.com/photo-1584308666744-24d5c474f2ae?w=400&auto=format&fit=crop&q=80',
    },
    {
      name: 'Pure Herbal Chyawanprash Immunity Booster (1 kg)',
      slug: 'pure-herbal-chyawanprash',
      description: 'Traditional Ayurvedic immunity booster enriched with Amla, Giloy, Ashwagandha & 40+ herbs.',
      category_id: catMap.get('ayurveda-herbs'),
      brand_id: brandMap.get('dabur'),
      mrp: 399,
      sale_price: 329,
      stock_qty: 40,
      sku: 'AYU-CHW-100',
      requires_prescription: false,
      is_active: true,
      thumbnail_url: 'https://images.unsplash.com/photo-1585435557343-3b092031a831?w=400&auto=format&fit=crop&q=80',
    },
    {
      name: 'Metformin 500mg Sustained Release Tablets (15s)',
      slug: 'metformin-500mg-sr-tablets',
      description: 'First-line medication for Type-2 Diabetes management. Strict doctor prescription required.',
      category_id: catMap.get('medicines'),
      brand_id: brandMap.get('sun-pharma'),
      mrp: 65,
      sale_price: 48,
      stock_qty: 80,
      sku: 'MED-MET-500',
      requires_prescription: true,
      is_active: true,
      thumbnail_url: 'https://5.imimg.com/data5/SELLER/Default/2024/9/448127068/IU/CN/OA/228799824/glycomet-sr-500mg-metformin-sustained-release-tablets-1000x1000.jpg',
    },
    {
      name: 'Hydrating Face Moisturizing Lotion with Ceramide (200ml)',
      slug: 'hydrating-face-moisturizing-lotion',
      description: 'Dermatologist recommended non-comedogenic moisturizing lotion for sensitive skin.',
      category_id: catMap.get('personal-care'),
      brand_id: brandMap.get('himalaya'),
      mrp: 550,
      sale_price: 425,
      stock_qty: 30,
      sku: 'SKN-MST-200',
      requires_prescription: false,
      is_active: true,
      thumbnail_url: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=400&auto=format&fit=crop&q=80',
    },
  ];

  console.log('Inserting products...');
  const { data: insertedProducts, error: prodErr } = await supabaseAdmin
    .from('products')
    .upsert(productsData, { onConflict: 'slug' })
    .select('*');

  if (prodErr) {
    console.warn('Products error:', prodErr.message);
  } else if (insertedProducts && insertedProducts.length > 0) {
    console.log('Inserting product gallery images...');
    const productImagesData = insertedProducts
      .filter((p) => p.thumbnail_url)
      .map((p) => ({
        product_id: p.id,
        image_url: p.thumbnail_url,
        sort_order: 0,
      }));

    if (productImagesData.length > 0) {
      await supabaseAdmin.from('product_images').upsert(productImagesData);
    }
  }

  console.log('✅ Database seeding complete!');
}

seedDatabase()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('❌ Seeding failed:', err);
    process.exit(1);
  });
