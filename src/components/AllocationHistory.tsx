import { useEffect, useState } from "react";
import {
  getAccountAllocationHistory,
  type AllocationHistoryItem,
} from "../db/supabase/allocationRepository";
import { formatCurrency } from "../utils/currency";

type AllocationHistoryProps = {
  accountId: string;
  refreshKey: number;
};

export default function AllocationHistory({
  accountId,
  refreshKey,
}: AllocationHistoryProps) {
  const [history, setHistory] = useState<AllocationHistoryItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isActive = true;

    async function loadHistory() {
      setIsLoading(true);
      setError("");

      try {
        const records = await getAccountAllocationHistory(accountId);

        if (isActive) {
          setHistory(records);
        }
      } catch (error) {
        console.error(error);

        if (isActive) {
          setError("Unable to load allocation history.");
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadHistory();

    return () => {
      isActive = false;
    };
  }, [accountId, refreshKey]);

  return (
    <section className="mt-12">
      <div className="mb-5">
        <h2 className="text-xl font-bold text-slate-900">Recent activity</h2>

        <p className="mt-1 text-sm text-slate-500">
          Your allocation and category transfer history.
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {isLoading ? (
          <p className="p-6 text-sm text-slate-500">Loading activity...</p>
        ) : error ? (
          <p role="alert" className="p-6 text-sm text-red-600">
            {error}
          </p>
        ) : history.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <div className="text-3xl text-slate-300">◷</div>

            <h3 className="mt-3 font-semibold text-slate-800">
              No activity yet
            </h3>

            <p className="mt-1 text-sm text-slate-500">
              Your allocations and transfers will appear here.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {history.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg ${
                      item.type === "transfer"
                        ? "bg-blue-50 text-blue-600"
                        : item.type === "expense"
                          ? "bg-red-50 text-red-600"
                          : "bg-emerald-50 text-emerald-600"
                    }`}
                  >
                    {item.type === "transfer"
                      ? "↔"
                      : item.type === "expense"
                        ? "−"
                        : "+"}
                  </div>

                  <div>
                    <p className="font-medium text-slate-900">{item.title}</p>

                    {item.note && (
                      <p className="mt-1 text-sm text-slate-500">{item.note}</p>
                    )}

                    <p className="mt-1 text-xs text-slate-400">
                      {new Date(item.createdAt).toLocaleString()}
                    </p>
                  </div>
                </div>

                <p className="font-semibold text-slate-900 sm:text-right">
                  {formatCurrency(item.amountKobo)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
