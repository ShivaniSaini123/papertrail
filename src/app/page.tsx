import Link from "next/link";
import { REFERENCE_DATE } from "@/lib/config";
import { buildPriorityQueue } from "@/lib/priorityQueue";
import { loadDashboardOrders } from "@/lib/operationsData";
import OperationsShell from "./OperationsShell";
import OrdersDashboard from "./OrdersDashboard";
import { Icon } from "./ui";

// Read the database on every request instead of freezing the data at build time.
export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  // Due date and priority are calculated in loadDashboardOrders, never stored.
  const orders = await loadDashboardOrders();

  // Open orders to work on first, with a reason for each (the dashboard previews the top few).
  const priorityQueue = buildPriorityQueue(orders, REFERENCE_DATE);

  return (
    <OperationsShell
      active="orders"
      title="Operations overview"
      description="Monitor document orders against working-day SLAs, unblock holds, and move work forward."
      headerAction={
        <Link
          href="/queue"
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-slate-800"
        >
          <Icon name="queue" className="h-3.5 w-3.5 text-indigo-300" />
          Open priority queue ({priorityQueue.length})
          <Icon name="arrowRight" className="h-3.5 w-3.5 text-slate-400" />
        </Link>
      }
    >
      <OrdersDashboard orders={orders} priorityQueue={priorityQueue} />
    </OperationsShell>
  );
}
