import React, { useEffect, useState } from "react";
import { BarChart3, Loader2 } from "lucide-react";
import { FactoryLayout } from "../components/layout/FactoryLayout";
import { factoryApi } from "../services/factoryApi";
import { ExportButton } from "../components/common/ExportButton";
import {
  AnyRow,
  Card,
  Heading,
  Status,
  Table,
} from "../components/factory/portalShared";

export const ReportsContent = () => {
  const [data, setData] = useState<AnyRow>();

  useEffect(() => {
    void factoryApi.reports().then(setData);
  }, []);

  if (!data) {
    return (
      <div className="grid min-h-64 place-items-center">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  const metrics = [
    ["Produced", data.production.totalProduced],
    ["Target", data.production.totalTarget],
    ["Rejected", data.production.rejected],
    ["Completion", `${data.production.completionPercentage}%`],
    ["Available stock", data.inventory.availableStock],
    ["Damaged stock", data.inventory.damagedStock],
    ["Low stock", data.inventory.lowStock],
    ["Dispatched", data.dispatch.total],
    ["Delivered", data.dispatch.delivered],
    ["Failed", data.dispatch.failed],
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <Heading
          icon={BarChart3}
          title="Factory Reports"
          subtitle="Production, inventory and dispatch performance"
        />
        <ExportButton
          dataset="factory_performance"
          pdf
          busyLabel="Preparing report..."
          successMessage="Report exported successfully."
          failureMessage="Unable to export report."
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {metrics.map(([label, value]) => (
          <Card key={label} className="p-5">
            <p className="text-xs font-bold text-slate-500">{label}</p>
            <p className="mt-2 text-2xl font-black text-slate-900">{value}</p>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <div className="border-b p-5 font-extrabold text-slate-900">
            Production Report
          </div>
          <Table
            rows={data.production.rows}
            columns={[
              ["Product", (r) => r.product?.name],
              ["Target", (r) => r.targetQuantity],
              ["Produced", (r) => r.producedQuantity],
              ["Rejected", (r) => r.rejectedQuantity],
              ["Status", (r) => <Status value={r.status} />],
            ]}
          />
        </Card>
        <Card>
          <div className="border-b p-5 font-extrabold text-slate-900">
            Dispatch Report
          </div>
          <Table
            rows={data.dispatch.rows}
            columns={[
              ["Salesperson", (r) => r.salesperson?.name],
              ["Product", (r) => r.product?.name],
              ["Quantity", (r) => r.quantity],
              ["Status", (r) => <Status value={r.status} />],
            ]}
          />
        </Card>
      </div>
    </div>
  );
};

export const ReportsPage = () => {
  return (
    <FactoryLayout>
      <ReportsContent />
    </FactoryLayout>
  );
};

export default ReportsPage;
