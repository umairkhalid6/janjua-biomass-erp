// Bags currently on hand (all time, not the selected month). Turns red when
// negative: that means sales were recorded for bags not yet in production.
export function StockBadge({ bags }: { bags: number }) {
  const negative = bags < 0;
  return (
    <div
      className={`rounded-xl border px-4 py-3 ${
        negative
          ? "border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950"
          : "border-green-200 bg-green-50 dark:border-green-800 dark:bg-green-950"
      }`}
    >
      <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500">
        Bags in stock
      </p>
      <p
        className={`mt-1 text-2xl font-bold ${
          negative
            ? "text-red-700 dark:text-red-400"
            : "text-green-800 dark:text-green-400"
        }`}
      >
        {bags.toLocaleString()}
      </p>
      <p className="mt-0.5 text-xs text-neutral-500">
        {negative
          ? "Sales exceed production — check entries"
          : "produced − sold, ready for sale"}
      </p>
    </div>
  );
}
