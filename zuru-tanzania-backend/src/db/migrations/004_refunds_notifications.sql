-- Refund bookkeeping. payments.status already carries 'refunded'; these columns
-- record WHO initiated the reversal and what the provider called it, so support
-- can reconcile the gateway against the ledger without reading logs.

ALTER TABLE payments
  ADD COLUMN refund_ref   TEXT,
  ADD COLUMN refunded_at  TIMESTAMPTZ,
  ADD COLUMN refund_error TEXT,
  -- 'manual' (ops payout, default) | 'pesapal' (API reversal) | 'auto' (settled on cancel)
  ADD COLUMN refund_mode  TEXT NOT NULL DEFAULT 'manual'
                         CHECK (refund_mode IN ('manual', 'pesapal', 'auto'));

-- A reversal reference must be unique so a provider retry cannot double-refund.
CREATE UNIQUE INDEX idx_payments_refund_ref ON payments(refund_ref) WHERE refund_ref IS NOT NULL;

-- Notification outbox. Booking/payment events are queued here and delivered
-- asynchronously by `npm run notify`, so a mail outage never fails a booking and
-- the same message is never sent twice (unique on (event, booking_id, payment_id)).
CREATE TABLE notifications (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event       TEXT NOT NULL,
  booking_id  UUID REFERENCES bookings(id) ON DELETE CASCADE,
  payment_id  UUID REFERENCES payments(id) ON DELETE CASCADE,
  channel     TEXT NOT NULL DEFAULT 'email' CHECK (channel IN ('email', 'sms')),
  recipient   TEXT NOT NULL,
  subject     TEXT NOT NULL,
  body        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'queued'
              CHECK (status IN ('queued', 'sent', 'failed')),
  attempts    INT NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  last_error  TEXT,
  sent_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (event, booking_id, payment_id)
);
CREATE INDEX idx_notifications_pending ON notifications(status) WHERE status = 'queued';