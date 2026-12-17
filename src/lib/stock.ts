import { prisma } from "@/lib/prisma";

// Bags in stock = produced - sold + manual adjustments (opening balance,
// damaged bags, recounts). Production and sales rows are never altered to make
// this balance; corrections live in stock_adjustments. Bags are counted as
// bags regardless of 40/50 kg size.
export async function getBagsInStock(): Promise<number> {
  const [prod, sold, adj] = await Promise.all([
    prisma.productionDay.aggregate({
      _sum: { dayShiftBags: true, nightShiftBags: true },
    }),
    prisma.pelletSale.aggregate({ _sum: { quantityBags: true } }),
    prisma.stockAdjustment.aggregate({ _sum: { bags: true } }),
  ]);
  const n = (v: { toNumber(): number } | null | undefined) => v?.toNumber() ?? 0;
  return (
    n(prod._sum.dayShiftBags) +
    n(prod._sum.nightShiftBags) -
    n(sold._sum.quantityBags) +
    n(adj._sum.bags)
  );
}
