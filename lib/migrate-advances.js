// Migration script for advances table
// Run this SQL in your Supabase dashboard SQL editor

console.log(`
📋 ADVANCES TABLE MIGRATION SQL
================================

Run the following SQL commands in your Supabase dashboard SQL editor:

-- Step 1: Add advance_no column if it doesn't exist
ALTER TABLE public.advances 
ADD COLUMN IF NOT EXISTS advance_no TEXT;

-- Step 2: Update existing advances with advance numbers (if any exist)
DO $$ 
DECLARE
    advance_record RECORD;
    advance_no TEXT;
BEGIN
    FOR advance_record IN 
        SELECT id, created_at 
        FROM public.advances 
        WHERE advance_no IS NULL
    LOOP
        advance_no := 'ADV-' || EXTRACT(EPOCH FROM advance_record.created_at)::bigint || '-' || UPPER(SUBSTRING(advance_record.id::text, 1, 6));
        
        UPDATE public.advances 
        SET advance_no = advance_no 
        WHERE id = advance_record.id;
    END LOOP;
END $$;

-- Step 3: Make advance_no NOT NULL and add UNIQUE constraint
ALTER TABLE public.advances 
ALTER COLUMN advance_no SET NOT NULL;

-- Step 4: Add unique constraint if it doesn't exist
DO $$ 
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.table_constraints 
        WHERE constraint_name = 'advances_advance_no_key' 
        AND table_name = 'advances'
        AND table_schema = 'public'
    ) THEN
        ALTER TABLE public.advances 
        ADD CONSTRAINT advances_advance_no_key UNIQUE (advance_no);
    END IF;
END $$;

-- Step 5: Create index for better performance
CREATE INDEX IF NOT EXISTS idx_advances_advance_no ON public.advances(advance_no);

-- Verify the table structure
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns 
WHERE table_name = 'advances' 
AND table_schema = 'public'
ORDER BY ordinal_position;

✅ After running these commands, your advances table will:
   - Have a unique advance_no field for each advance
   - Support creating multiple advances per company
   - Maintain a proper ledger with unique identifiers

📝 The advance creation dialog has been updated to automatically generate unique advance numbers.
`)
