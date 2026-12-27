-- Adora Jewels: Year-End Sale product controls
-- Run this once in the Supabase SQL Editor before deploying the matching website code.

ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS is_year_end_sale boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS sale_discount_percent integer;

ALTER TABLE public.products
    DROP CONSTRAINT IF EXISTS products_sale_discount_percent_check;

ALTER TABLE public.products
    ADD CONSTRAINT products_sale_discount_percent_check
    CHECK (
        sale_discount_percent IS NULL
        OR sale_discount_percent IN (30, 40, 50, 70)
    );

-- Existing products remain excluded from the Year-End Sale by default.
