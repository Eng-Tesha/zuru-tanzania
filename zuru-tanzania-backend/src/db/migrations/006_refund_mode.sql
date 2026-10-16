-- refund_mode records HOW the refund was triggered, not which gateway did it
-- (payments.provider already says that). The original constraint mixed the two
-- and rejected every real provider name.

ALTER TABLE payments DROP CONSTRAINT payments_refund_mode_check;
ALTER TABLE payments
  ADD CONSTRAINT payments_refund_mode_check
  CHECK (refund_mode IN ('manual', 'auto'));