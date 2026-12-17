"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import { useFormStatus } from "react-dom";
import { createSale, updateSale, type ActionState } from "./actions";
import { createCustomer } from "@/app/(app)/customers/actions";
import { SearchableSelect } from "@/components/searchable-select";
import { DateInput } from "@/components/date-input";
import { LOADING_CHARGE_PER_BAG } from "@/lib/constants";
import { BagSizeToggle, KgHint } from "@/app/(app)/production/production-forms";

const input =
  "w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-green-600 focus:outline-none focus:ring-1 focus:ring-green-600 dark:border-neutral-700 dark:bg-neutral-950 dark:text-neutral-50";

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-800 disabled:opacity-60"
    >
      {pending ? "Saving…" : label}
    </button>
  );
}

type CustomerOption = { id: string; name: string; company: string | null };

type SaleRow = {
  id: string;
  date: string;
  customerId: string;
  quantityBags: number;
  bagKg: number;
  // Customer-facing rate (net ratePerBag + loading charge) — what the user
  // originally typed; the server re-splits it on save.
  ratePerBag: number;
  notes: string | null;
};

function RateHint() {
  return (
    <p className="mt-1 text-[11px] text-neutral-400">
      Includes Rs {LOADING_CHARGE_PER_BAG}/bag loading charge (counted as a
      loading cost in reports).
    </p>
  );
}

function customerLabel(c: CustomerOption) {
  return `${c.name}${c.company ? ` — ${c.company}` : ""}`;
}

// Enter moves focus through the form's visible inputs in DOM order instead
// of submitting; Enter on the last input submits. Inputs that already
// consumed the keypress (combobox picking an option, quick-add panel) are
// left alone, and quick-add inputs are excluded from the tab order via
// data-enter-nav-skip.
function handleEnterNav(e: React.KeyboardEvent<HTMLFormElement>) {
  if (e.key !== "Enter" || e.defaultPrevented) return;
  const target = e.target as HTMLElement;
  if (!(target instanceof HTMLInputElement)) return;
  e.preventDefault();
  const fields = Array.from(
    e.currentTarget.querySelectorAll<HTMLInputElement>(
      'input:not([type="hidden"])'
    )
  ).filter((el) => !el.closest("[data-enter-nav-skip]") && !el.disabled);
  const next = fields[fields.indexOf(target) + 1];
  if (next) {
    next.focus();
    next.select();
  } else {
    e.currentTarget.requestSubmit();
  }
}

// Calls the server action directly instead of rendering a nested <form>.
// Nested forms are invalid HTML — the browser strips the inner tag, so the
// old Add button silently tried to submit the outer sale form and did nothing.
function QuickAddCustomer({
  onAdded,
}: {
  onAdded: (id: string, name: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-xs text-green-700 underline dark:text-green-400"
      >
        + Quick add customer
      </button>
    );
  }

  const submit = () => {
    if (!name.trim()) {
      setError("Customer name is required.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const fd = new FormData();
      fd.set("name", name);
      fd.set("company", company);
      fd.set("phone", phone);
      const res = await createCustomer({}, fd);
      if (res.error) {
        setError(res.error);
      } else if (res.id) {
        onAdded(res.id, name.trim());
        setName("");
        setCompany("");
        setPhone("");
        setOpen(false);
      }
    });
  };

  const onEnter = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="rounded-lg border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-700 dark:bg-neutral-800">
      <p className="mb-2 text-xs font-medium text-neutral-600 dark:text-neutral-400">
        Quick add customer
      </p>
      <div className="grid gap-2 sm:grid-cols-3">
        <input
          placeholder="Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={onEnter}
          className={input}
        />
        <input
          placeholder="Company"
          value={company}
          onChange={(e) => setCompany(e.target.value)}
          onKeyDown={onEnter}
          className={input}
        />
        <input
          placeholder="Phone"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          onKeyDown={onEnter}
          className={input}
        />
        <div className="sm:col-span-3 flex items-center gap-2">
          <button
            type="button"
            onClick={submit}
            disabled={pending}
            className="rounded-lg bg-green-700 px-4 py-2 text-sm font-semibold text-white transition hover:bg-green-800 disabled:opacity-60"
          >
            {pending ? "Adding…" : "Add Customer"}
          </button>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="text-xs text-neutral-500 underline"
          >
            Cancel
          </button>
          {error && <span className="text-xs text-red-600">{error}</span>}
        </div>
      </div>
    </div>
  );
}

export function CreateSaleForm({
  customers,
  bagsInStock,
}: {
  customers: CustomerOption[];
  bagsInStock: number;
}) {
  const [state, action] = useActionState<ActionState, FormData>(createSale, {});
  const [localCustomers, setLocalCustomers] = useState(customers);
  const [customerId, setCustomerId] = useState("");
  const [bagKg, setBagKg] = useState("");
  const [bags, setBags] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  // After a successful save, clear the form for the next entry but keep the
  // date at today, and put focus back on the date field.
  useEffect(() => {
    if (!state.ok) return;
    setCustomerId("");
    setBagKg("");
    setBags("");
    const form = formRef.current;
    if (!form) return;
    form.reset();
    const date = form.elements.namedItem("date") as HTMLInputElement | null;
    if (date) {
      date.value = new Date().toLocaleDateString("en-CA");
      date.focus();
    }
  }, [state]);

  return (
    <form
      ref={formRef}
      action={action}
      onKeyDown={handleEnterNav}
      className="grid gap-3 sm:grid-cols-2"
    >
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
          Date
        </label>
        <DateInput name="date" required className={input} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
          Customer
        </label>
        <SearchableSelect
          name="customerId"
          required
          placeholder="Search customer…"
          value={customerId}
          onChange={setCustomerId}
          options={localCustomers.map((c) => ({
            value: c.id,
            label: customerLabel(c),
          }))}
        />
      </div>
      <div className="sm:col-span-2" data-enter-nav-skip>
        <QuickAddCustomer
          onAdded={(id, name) => {
            setLocalCustomers((prev) => [...prev, { id, name, company: null }]);
            setCustomerId(id);
          }}
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
          Bag size
        </label>
        <BagSizeToggle value={bagKg} onChange={setBagKg} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
          Quantity (bags)
        </label>
        <input
          name="quantityBags"
          type="number"
          step="0.5"
          min="0.5"
          placeholder="0"
          required
          value={bags}
          onChange={(e) => setBags(e.target.value)}
          className={input}
        />
        <KgHint bags={bags} bagKg={bagKg} />
        {Number(bags) > bagsInStock && (
          <p className="mt-1 text-[11px] font-medium text-amber-600 dark:text-amber-400">
            ⚠ Only {bagsInStock.toLocaleString()} bags in stock — this sale
            exceeds it. You can still save.
          </p>
        )}
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
          Rate per bag (PKR)
        </label>
        <input
          name="ratePerBag"
          type="number"
          step="0.01"
          min={LOADING_CHARGE_PER_BAG + 0.01}
          placeholder="0.00"
          required
          className={input}
        />
        <RateHint />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
          Amount received now (PKR, optional)
        </label>
        <input
          name="amountReceived"
          type="number"
          step="0.01"
          min="0"
          placeholder="0.00"
          className={input}
        />
        <p className="mt-1 text-[11px] text-neutral-400">
          Cash taken with this sale — may also cover previous balance. Shown
          on the invoice as “Amount Received”.
        </p>
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
          Payment method
        </label>
        <select name="paymentMethod" defaultValue="Cash" className={input}>
          <option>Cash</option>
          <option>Bank</option>
          <option>Cheque</option>
          <option>Online</option>
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
          Notes (optional)
        </label>
        <input
          name="notes"
          type="text"
          placeholder="Any notes…"
          className={input}
        />
      </div>
      <div className="sm:col-span-2 flex items-center gap-3">
        <Submit label="Record Sale" />
        {state.error && (
          <span className="text-sm text-red-600">{state.error}</span>
        )}
        {state.ok && (
          <span className="text-sm text-green-700">{state.ok}</span>
        )}
      </div>
    </form>
  );
}

export function EditSaleForm({
  existing,
  customers,
}: {
  existing: SaleRow;
  customers: CustomerOption[];
}) {
  const [state, action] = useActionState<ActionState, FormData>(updateSale, {});
  const [bagKg, setBagKg] = useState(String(existing.bagKg));
  const [bags, setBags] = useState(String(existing.quantityBags));

  return (
    <form
      action={action}
      onKeyDown={handleEnterNav}
      className="grid gap-3 sm:grid-cols-2"
    >
      <input type="hidden" name="id" value={existing.id} />
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
          Date
        </label>
        <input
          name="date"
          type="date"
          required
          defaultValue={existing.date}
          className={input}
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
          Customer
        </label>
        <SearchableSelect
          name="customerId"
          required
          placeholder="Search customer…"
          defaultValue={existing.customerId}
          options={customers.map((c) => ({
            value: c.id,
            label: customerLabel(c),
          }))}
        />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
          Bag size
        </label>
        <BagSizeToggle value={bagKg} onChange={setBagKg} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
          Quantity (bags)
        </label>
        <input
          name="quantityBags"
          type="number"
          step="0.5"
          min="0.5"
          required
          value={bags}
          onChange={(e) => setBags(e.target.value)}
          className={input}
        />
        <KgHint bags={bags} bagKg={bagKg} />
      </div>
      <div>
        <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
          Rate per bag (PKR)
        </label>
        <input
          name="ratePerBag"
          type="number"
          step="0.01"
          min={LOADING_CHARGE_PER_BAG + 0.01}
          required
          defaultValue={existing.ratePerBag}
          className={input}
        />
        <RateHint />
      </div>
      <div className="sm:col-span-2">
        <label className="mb-1 block text-xs font-medium text-neutral-600 dark:text-neutral-400">
          Notes (optional)
        </label>
        <input
          name="notes"
          type="text"
          placeholder="Any notes…"
          defaultValue={existing.notes ?? ""}
          className={input}
        />
      </div>
      <div className="sm:col-span-2 flex items-center gap-3">
        <Submit label="Update Sale" />
        {state.error && (
          <span className="text-sm text-red-600">{state.error}</span>
        )}
        {state.ok && (
          <span className="text-sm text-green-700">{state.ok}</span>
        )}
      </div>
    </form>
  );
}
