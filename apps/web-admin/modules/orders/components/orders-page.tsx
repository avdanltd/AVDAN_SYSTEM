"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";

import {
  Button,
  DateRangeBar,
  FilterBar,
  FilterSelect,
  InlineError,
  ORDER_STATUS,
  OrderStatusPill,
  PageHeader,
  RecordTable,
  SearchInput,
  type RecordColumn,
} from "@avdan/ui";
import { presetRange, type RangePreset } from "@avdan/types";
import { PageWrapper } from "@/components/layout/page-wrapper";
import { ReadOnlyNotice } from "@/components/common/read-only-notice";
import { formatKobo, formatDate } from "@/lib/format";
import { ROUTES } from "@/config/routes";
import { useAdminOrders } from "../hooks/use-admin-orders";
import { useOrderStatusCounts } from "../hooks/use-order-status-counts";
import type { AdminOrder } from "../types";
import { OrderStatsPanel } from "./order-stats-panel";

function Contact({ name, phone }: { name: string; phone?: string | null }) {
  return (
    <div>
      <p className="font-bold">{name}</p>
      {phone && (
        <a href={`tel:${phone}`} className="inline-flex items-center text-xs text-info hover:underline max-lg:min-h-11">
          {phone}
        </a>
      )}
    </div>
  );
}

const none = <span className="text-muted-foreground">—</span>;

const COLUMNS: RecordColumn<AdminOrder>[] = [
  {
    key: "id",
    header: "Order",
    primary: true,
    cell: (row) => (
      <Link
        href={ROUTES.order(row.id)}
        aria-label={`Open order ${row.id}`}
        className="inline-flex min-h-11 items-center font-mono text-xs font-bold text-info hover:underline"
      >
        #{row.id.slice(0, 8).toUpperCase()}
      </Link>
    ),
  },
  {
    key: "customer",
    header: "Customer",
    cell: (row) => <Contact name={row.customer_name ?? `${row.customer_id.slice(0, 8)}…`} phone={row.customer_phone} />,
  },
  {
    key: "vendor",
    header: "Vendor",
    cell: (row) => <Contact name={row.vendor_name ?? `${row.vendor_id.slice(0, 8)}…`} phone={row.vendor_phone} />,
  },
  {
    key: "rider",
    header: "Rider",
    cell: (row) =>
      row.rider_id ? <Contact name={row.rider_name ?? `${row.rider_id.slice(0, 8)}…`} phone={row.rider_phone} /> : none,
  },
  { key: "hub", header: "Hub", cell: (row) => row.hub_name ?? none },
  { key: "status", header: "Status", cell: (row) => <OrderStatusPill status={row.status} /> },
  {
    key: "amount",
    header: "Order value",
    align: "right",
    cell: (row) => (
      <div>
        <span className="font-bold tabular-nums">{formatKobo(row.total_kobo + row.delivery_fee_kobo)}</span>
        {row.delivery_quote?.method === "flat" && <p className="text-xs text-warning">Flat delivery fee</p>}
      </div>
    ),
  },
  {
    key: "created_at",
    header: "Created",
    cell: (row) => <span className="text-muted-foreground">{formatDate(row.created_at)}</span>,
  },
];

export function OrdersPage({ activeOnly = false }: { activeOnly?: boolean }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  // Which stats chip is selected ("" = none); its statuses drive the list filter below.
  const [group, setGroup] = useState("");
  const [preset, setPreset] = useState<RangePreset>("all");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  // Lagos-calendar dates from the preset, or the two pickers when "Pick dates" is chosen.
  const range =
    preset === "custom" ? { from: customFrom, to: customTo } : presetRange(preset);

  const params: Record<string, string> = { page: String(page), page_size: "20" };
  if (activeOnly) params.active = "true";
  if (status) params.status = status;
  if (search) params.search = search;
  if (range.from) params.date_from = range.from;
  if (range.to) params.date_to = range.to;

  const statsParams: Record<string, string> = {};
  if (group) statsParams.group = group;
  if (range.from) statsParams.date_from = range.from;
  if (range.to) statsParams.date_to = range.to;

  const { data: statusCounts } = useOrderStatusCounts({
    ...(range.from ? { date_from: range.from } : {}),
    ...(range.to ? { date_to: range.to } : {}),
  });
  const { data, isLoading, isError, refetch } = useAdminOrders(params);
  const orders = data?.items ?? [];
  const total = data?.total ?? 0;
  const pages = data ? Math.ceil(data.total / (data.page_size || 20)) : 1;

  const statusOptions = [
    { value: "", label: statusLabel("All statuses", "__all__") },
    ...Object.entries(ORDER_STATUS).map(([value, meta]) => ({ value, label: statusLabel(meta.label, value) })),
  ];
  function statusLabel(label: string, key: string) {
    return statusCounts ? `${label} (${statusCounts[key] ?? 0})` : label;
  }

  const filtered = Boolean(status || search || range.from || range.to);

  function clearFilters() {
    setStatus("");
    setGroup("");
    setSearch("");
    setPreset("all");
    setCustomFrom("");
    setCustomTo("");
    setPage(1);
  }

  function refresh() {
    for (const key of ["admin-orders", "admin-order-stats", "admin-order-status-counts"]) {
      void queryClient.invalidateQueries({ queryKey: [key] });
    }
  }

  return (
    <PageWrapper>
      {activeOnly && (
        <Link href={ROUTES.home} className="-mb-2 inline-flex min-h-11 w-fit items-center gap-1 text-sm font-bold text-info hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden /> Dashboard
        </Link>
      )}
      <PageHeader
        title={activeOnly ? "Active orders" : "Orders"}
        description={
          !data
            ? "Track every order from payment to delivery and release."
            : activeOnly
              ? `${total} orders still in progress, newest first`
              : `${total} ${filtered ? "matching" : "total"} orders`
        }
        actions={
          <Button variant="outline" className="min-h-11" onClick={refresh}>
            <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden /> Refresh
          </Button>
        }
      />
      <ReadOnlyNotice permission="orders:status" />

      <DateRangeBar
        preset={preset}
        customFrom={customFrom}
        customTo={customTo}
        onPreset={(p) => {
          setPreset(p);
          setPage(1);
        }}
        onCustomFrom={(v) => {
          setCustomFrom(v);
          setPage(1);
        }}
        onCustomTo={(v) => {
          setCustomTo(v);
          setPage(1);
        }}
      />

      {!activeOnly && (
        <OrderStatsPanel
          params={statsParams}
          group={group}
          onGroupChange={(g, statuses) => {
            setGroup(g);
            setStatus(statuses);
            setPage(1);
          }}
        />
      )}

      <FilterBar>
        <SearchInput
          value={search}
          onChange={(v) => {
            setSearch(v);
            setPage(1);
          }}
          placeholder="Search by order ID"
        />
        <FilterSelect
          label="Order status"
          value={status.includes(",") ? "" : status}
          options={statusOptions}
          onChange={(v) => {
            setStatus(v);
            setGroup("");
            setPage(1);
          }}
        />
      </FilterBar>

      {isError && data && <InlineError message="Couldn't refresh the orders. Showing the last loaded list." onRetry={() => void refetch()} />}

      <RecordTable
        label="Orders"
        columns={COLUMNS}
        rows={orders}
        rowKey={(row) => row.id}
        loading={isLoading}
        error={isError && !data ? "Couldn't load orders." : false}
        onRetry={() => void refetch()}
        empty={{ title: activeOnly ? "No active orders" : "No orders yet" }}
        filtered={filtered}
        onClearFilters={clearFilters}
        onRowClick={(row) => router.push(ROUTES.order(row.id))}
        pagination={pages > 1 ? { page, pages, total, noun: "orders", onPageChange: setPage } : undefined}
      />
    </PageWrapper>
  );
}
