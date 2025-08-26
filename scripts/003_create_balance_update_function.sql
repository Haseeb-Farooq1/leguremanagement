-- Create function to automatically calculate running balance
CREATE OR REPLACE FUNCTION update_transaction_balance()
RETURNS TRIGGER AS $$
DECLARE
  prev_balance DECIMAL(15,2) := 0;
  current_balance DECIMAL(15,2);
BEGIN
  -- Get the previous balance (from the transaction with the highest serial number that's less than current)
  SELECT COALESCE(balance, 0) INTO prev_balance
  FROM public.transactions 
  WHERE company_id = NEW.company_id 
    AND serial_number < NEW.serial_number
  ORDER BY serial_number DESC 
  LIMIT 1;
  
  -- Calculate new balance: previous balance + receipts - payments
  current_balance := prev_balance + COALESCE(NEW.receipt_amount, 0) - COALESCE(NEW.payment_amount, 0);
  
  -- Update the current transaction's balance
  NEW.balance := current_balance;
  
  -- Update all subsequent transactions' balances
  UPDATE public.transactions 
  SET balance = balance + (COALESCE(NEW.receipt_amount, 0) - COALESCE(NEW.payment_amount, 0))
  WHERE company_id = NEW.company_id 
    AND serial_number > NEW.serial_number;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update balances on insert/update
DROP TRIGGER IF EXISTS trigger_update_balance ON public.transactions;
CREATE TRIGGER trigger_update_balance
  BEFORE INSERT OR UPDATE ON public.transactions
  FOR EACH ROW
  EXECUTE FUNCTION update_transaction_balance();
