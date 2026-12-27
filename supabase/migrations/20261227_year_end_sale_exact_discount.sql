-- Store automatically calculated sale discounts, including decimal percentages.
ALTER TABLE public.products
    ALTER COLUMN sale_discount_percent TYPE numeric(5,2)
    USING sale_discount_percent::numeric(5,2);

ALTER TABLE public.products
    DROP CONSTRAINT IF EXISTS products_sale_discount_percent_check;

ALTER TABLE public.products
    ADD CONSTRAINT products_sale_discount_percent_check
    CHECK (
        sale_discount_percent IS NULL
        OR (sale_discount_percent > 0 AND sale_discount_percent < 100)
    );
