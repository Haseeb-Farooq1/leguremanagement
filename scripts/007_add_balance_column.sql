-- Add balance column to transactions table if it doesn't exist
DO $$ 
BEGIN
    -- Check if balance column exists, if not add it
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'transactions' 
        AND column_name = 'balance'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.transactions 
        ADD COLUMN balance DECIMAL(15,2) NOT NULL DEFAULT 0;
        
        -- Update existing records to calculate balance based on existing data
        -- For existing records, set balance = receipt_amount - payment_amount
        UPDATE public.transactions 
        SET balance = COALESCE(receipt_amount, 0) - COALESCE(payment_amount, 0)
        WHERE balance = 0;
        
        RAISE NOTICE 'Balance column added to transactions table successfully';
    ELSE
        RAISE NOTICE 'Balance column already exists in transactions table';
    END IF;
END $$;
