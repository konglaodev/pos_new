"use client";

import { createContext, useContext, useMemo, type ReactNode } from "react";
import {
  DEFAULT_CURRENCY,
  cashSteps,
  currencyOf,
  formatMoney,
  formatNumber,
} from "@/lib/currency";

/**
 * The shop's display currency, supplied once by the layout.
 *
 * A module-level "current currency" would be simpler but is unsafe on the
 * server: two shops' requests share the process, so one could format the
 * other's prices. Passing it through context keeps it per-render.
 */
const CurrencyContext = createContext<string>(DEFAULT_CURRENCY);

export function CurrencyProvider({
  currency,
  children,
}: {
  currency: string | null | undefined;
  children: ReactNode;
}) {
  return (
    <CurrencyContext.Provider value={currency ?? DEFAULT_CURRENCY}>
      {children}
    </CurrencyContext.Provider>
  );
}

export function useMoney() {
  const code = useContext(CurrencyContext);
  return useMemo(
    () => ({
      code,
      def: currencyOf(code),
      /** With the currency mark, e.g. "15,000 ₭" or "$12.50". */
      money: (value: number | null | undefined) => formatMoney(code, value),
      /** Bare number for table columns, e.g. "15,000". */
      num: (value: number | null | undefined) => formatNumber(code, value),
      steps: cashSteps(code),
    }),
    [code],
  );
}
