import React from "react";
import { Truck } from "lucide-react";
import { FactoryLayout } from "../components/layout/FactoryLayout";
import { factoryApi } from "../services/factoryApi";
import { ProfileAvatar } from "../components/common/ProfileAvatar";
import { useToast } from "../context/ToastContext";
import {
  Card,
  Heading,
  PageNav,
  Table,
  date,
  titleCase,
  usePage,
} from "../components/factory/portalShared";

export const DispatchContent = () => {
  const page = usePage(factoryApi.dispatches);
  const { showToast } = useToast();

  const update = async (id: string, status: string) => {
    await factoryApi.updateDispatch(id, status);
    showToast("Dispatch updated", titleCase(status), "success");
    void page.refresh();
  };

  return (
    <div className="space-y-5">
      <Heading
        icon={Truck}
        title="Dispatch & Handover"
        subtitle="Track product handovers from factory to final delivery"
        action={
          <select
            value={page.status}
            onChange={(e) => page.setStatus(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm"
          >
            <option value="">All statuses</option>
            {[
              "WAITING",
              "DISPATCHED",
              "IN_TRANSIT",
              "ARRIVED",
              "DELIVERED",
              "FAILED",
            ].map((x) => (
              <option key={x} value={x}>
                {titleCase(x)}
              </option>
            ))}
          </select>
        }
      />
      <Card>
        <Table
          loading={page.loading}
          rows={page.data.items}
          columns={[
            ["Dispatch ID", (r) => <b>DS-{r.id.slice(-7).toUpperCase()}</b>],
            [
              "Salesperson",
              (r) => (
                <div className="flex items-center gap-2">
                  <ProfileAvatar
                    src={r.salesperson?.avatarUrl}
                    name={r.salesperson?.name}
                    className="h-8 w-8 rounded-full"
                  />
                  <b>{r.salesperson?.name}</b>
                </div>
              ),
            ],
            ["Order", (r) => `#${r.orderId.slice(-7).toUpperCase()}`],
            ["Product", (r) => r.product?.name],
            ["Quantity", (r) => r.quantity],
            ["Dispatch time", (r) => date(r.dispatchedAt)],
            ["Destination", (r) => r.destination],
            [
              "Status",
              (r) => (
                <select
                  value={r.status}
                  onChange={(e) => void update(r.id, e.target.value)}
                  className="rounded-lg border px-2 py-1.5 text-xs bg-white"
                >
                  {[
                    "WAITING",
                    "DISPATCHED",
                    "IN_TRANSIT",
                    "ARRIVED",
                    "DELIVERED",
                    "FAILED",
                  ].map((x) => (
                    <option key={x} value={x}>
                      {titleCase(x)}
                    </option>
                  ))}
                </select>
              ),
            ],
          ]}
        />
        <PageNav
          page={page.page}
          pages={page.data.pagination.pages}
          onPage={page.setPage}
        />
      </Card>
    </div>
  );
};

export const DispatchPage = () => {
  return (
    <FactoryLayout>
      <DispatchContent />
    </FactoryLayout>
  );
};

export default DispatchPage;
