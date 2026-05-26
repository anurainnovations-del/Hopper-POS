-- =====================================================
-- Pedro's Roving Market - Seed Data
-- Run this in Supabase SQL Editor to populate test data
-- =====================================================

-- 1. Create a Test Store
-- We use a fixed UUID so we can reference it in products
INSERT INTO public.stores (id, name, address, is_active, is_open, image_url)
VALUES (
  'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
  'Pedro''s Flagship Store',
  '123 Market St, Food City',
  true,
  true,
  'https://images.unsplash.com/photo-1542838132-92c53300491e?q=80&w=2574&auto=format&fit=crop'
) ON CONFLICT (id) DO NOTHING;

-- Add more sample stores
INSERT INTO public.stores (id, name, address, is_active, is_open, image_url)
VALUES 
  (
    'b1ffcd99-9c0b-4ef8-bb6d-6bb9bd380a22',
    'Downtown Fresh Market',
    '456 Main Street, Downtown',
    true,
    true,
    'https://images.unsplash.com/photo-1488459716781-31db52582fe9?q=80&w=2574&auto=format&fit=crop'
  ),
  (
    'c2ggde99-9c0b-4ef8-bb6d-6bb9bd380a33',
    'Eastside Grocers',
    '789 East Avenue, Eastside',
    true,
    false,
    'https://images.unsplash.com/photo-1534723328310-e82dad3ee43f?q=80&w=2574&auto=format&fit=crop'
  ),
  (
    'd3hhef99-9c0b-4ef8-bb6d-6bb9bd380a44',
    'Westend Food Hub',
    '321 West Boulevard, Westend',
    true,
    true,
    'https://images.unsplash.com/photo-1583258292688-d0213dc5a3a8?q=80&w=2574&auto=format&fit=crop'
  ),
  (
    'e4iifg99-9c0b-4ef8-bb6d-6bb9bd380a55',
    'Northside Organic Co-op',
    '654 North Road, Northside',
    true,
    true,
    'https://images.unsplash.com/photo-1604719312566-8912e9227c6a?q=80&w=2574&auto=format&fit=crop'
  )
ON CONFLICT (id) DO NOTHING;

-- 2. Create Products for the Store
INSERT INTO public.products (store_id, name, category, description, price, image_url, is_available)
VALUES 
  -- Vegetables
  (
    'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    'Fresh Tomatoes',
    'Vegetables',
    'Locally grown, ripe red tomatoes. Perfect for salads and sauces.',
    2.50,
    'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?q=80&w=2574&auto=format&fit=crop',
    true
  ),
  (
    'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    'Organic Carrots',
    'Vegetables',
    'Crunchy, sweet organic carrots sold by the bunch.',
    1.80,
    'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?q=80&w=2574&auto=format&fit=crop',
    true
  ),
  -- Fruits
  (
    'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    'Bananas (1kg)',
    'Fruits',
    'Sweet and energy-rich bananas.',
    1.20,
    'https://images.unsplash.com/photo-1603833665858-e61d17a86224?q=80&w=2574&auto=format&fit=crop',
    true
  ),
  (
    'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    'Red Apples',
    'Fruits',
    'Crisp and juicy red apples.',
    3.00,
    'https://images.unsplash.com/photo-1560806887-1e4cd0b6cbd6?q=80&w=2574&auto=format&fit=crop',
    true
  ),
  -- Meat
  (
    'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11',
    'Chicken Breast (500g)',
    'Meat',
    'Fresh, boneless chicken breast.',
    5.50,
    'https://images.unsplash.com/photo-1604503468506-a8da13d82791?q=80&w=2574&auto=format&fit=crop',
    true
  );

-- 3. Verify Data
SELECT COUNT(*) as product_count FROM public.products WHERE store_id = 'a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11';
