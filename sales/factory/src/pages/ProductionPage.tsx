import React from "react";
import { Factory } from "lucide-react";
import { FactoryLayout } from "../components/layout/FactoryLayout";
import { factoryApi } from "../services/factoryApi";
import { downloadProductionReport } from "../services/productionExport";
import { ExportButton } from "../components/common/ExportButton";
import { useToast } from "../context/ToastContext";
import {
  AnyRow,
  Card,
  Heading,
  PageNav,
  Table,
  date,
  titleCase,
  usePage,
} from "../components/factory/portalShared";

export const ProductionContent = () => {
  const page = usePage(factoryApi.production);
  const { showToast } = useToast();

  const update = async (r: AnyRow, status: string) => {
    await factoryApi.updateProduction(r.id, {
      status,
      producedQuantity: r.producedQuantity,
    });
    showToast(
      "Production updated",
      `Status changed to ${titleCase(status)}.`,
      "success",
    );
    void page.refresh();
  };

  const exportRecords = (format: "csv" | "pdf") =>
    downloadProductionReport(page.data.items, format, page.status);

  return (
    <div className="space-y-5">
      <Heading
        icon={Factory}
        title="Production"
        subtitle="Plan work, assign teams and record completed output"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={page.status}
              onChange={(e) => page.setStatus(e.target.value)}
              className="min-h-11 rounded-xl border px-3 py-2 text-sm bg-white"
            >
              <option value="">All statuses</option>
              {[
                "WAITING",
                "IN_PROGRESS",
                "PAUSED",
                "QUALITY_CHECK",
                "COMPLETED",
                "REJECTED",
              ].map((x) => (
                <option key={x} value={x}>
                  {titleCase(x)}
                </option>
              ))}
            </select>
            <ExportButton
              dataset="factory_production"
              pdf
              formats={["csv", "pdf"]}
              disabled={page.loading || page.data.items.length === 0}
              onExport={(format) => exportRecords(format as "csv" | "pdf")}
              busyLabel="Preparing export..."
              successMessage="Production report exported successfully."
              failureMessage="Unable to export report. Please try again."
              emptyMessage="No production records available to export."
              formatLabels={{ csv: "Export CSV", pdf: "Export PDF" }}
            />
          </div>
        }
      />
      <Card>
        <Table
          loading={page.loading}
          rows={page.data.items}
          columns={[
            ["Production ID", (r) => <b>PR-{r.id.slice(-7).toUpperCase()}</b>],
            [
              "Product",
              (r) => (
                <div>
                  <b className="text-slate-900">{r.product?.name}</b>
                  <p className="text-xs">
                    Order {r.salesOrder?.id?.slice(-6) ?? "Internal"}
                  </p>
                </div>
              ),
            ],
            ["Required", (r) => r.requiredQuantity],
            ["Produced", (r) => r.producedQuantity],
            [
              "Remaining",
              (r) => Math.max(0, r.requiredQuantity - r.producedQuantity),
            ],
            [
              "Progress",
              (r) => (
                <div className="w-28">
                  <p className="mb-1 text-xs font-bold">
                    {Math.round(
                      (r.producedQuantity / Math.max(r.requiredQuantity, 1)) *
                        100,
                    )}
                    %
                  </p>
                  <div className="h-1.5 rounded bg-slate-100">
                    <div
                      className="h-full rounded bg-indigo-500"
                      style={{
                        width: `${Math.min(100, (r.producedQuantity / Math.max(r.requiredQuantity, 1)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ),
            ],
            [
              "Members",
              (r) =>
                r.tasks?.map((x: AnyRow) => x.factoryMember.name).join(", ") ||
                "Unassigned",
            ],
            ["Due", (r) => date(r.expectedFinishAt)],
            [
              "Status",
              (r) => (
                <select
                  value={r.status}
                  onChange={(e) => void update(r, e.target.value)}
                  className="rounded-lg border px-2 py-1.5 text-xs bg-white"
                >
                  {[
                    "WAITING",
                    "IN_PROGRESS",
                    "PAUSED",
                    "QUALITY_CHECK",
                    "COMPLETED",
                    "REJECTED",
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

export const ProductionPage = () => {
  return (
    <FactoryLayout>
      <ProductionContent />
    </FactoryLayout>
  );
};

export default ProductionPage;
