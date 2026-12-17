-- Bags in stock = produced - sold + manual adjustments.
--
-- Production and sales rows are left exactly as entered. This ledger holds
-- corrections only; the first row is the opening balance.
CREATE TABLE "stock_adjustments" (
  "id"          TEXT         NOT NULL,
  "date"        DATE         NOT NULL,
  "bags"        DECIMAL(12,2) NOT NULL,
  "reason"      TEXT         NOT NULL,
  "createdById" TEXT,
  "createdAt"   TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "stock_adjustments_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "stock_adjustments_date_idx" ON "stock_adjustments"("date");
ALTER TABLE "stock_adjustments"
  ADD CONSTRAINT "stock_adjustments_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Opening stock: reconcile to the physical count of 24 bags (40 kg) as of the
-- day this ships. Sized so that produced - sold + opening = 24, and dated at
-- the earliest record so the ledger starts at the beginning of the books.
INSERT INTO "stock_adjustments" ("id", "date", "bags", "reason")
SELECT
  'opening_stock',
  LEAST(
    COALESCE((SELECT MIN(date) FROM production_days), CURRENT_DATE),
    COALESCE((SELECT MIN(date) FROM pellet_sales), CURRENT_DATE)
  ),
  24
    - (SELECT COALESCE(SUM("dayShiftBags" + "nightShiftBags"), 0) FROM production_days)
    + (SELECT COALESCE(SUM("quantityBags"), 0) FROM pellet_sales),
  'Opening stock — reconciled to physical count of 24 bags';
