import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, FileText, Store, Trash2, X } from "lucide-react";
import { FactoryLayout } from "../components/layout/FactoryLayout";
import { factoryApi } from "../services/factoryApi";
import { apiBlob } from "../services/apiClient";
import { Modal } from "../components/common/Modal";
import { useToast } from "../context/ToastContext";
import {
  AnyRow,
  Card,
  Heading,
  PageNav,
  SearchBox,
  Status,
  Table,
  date,
  finiteNumber,
  titleCase,
  usePage,
} from "../components/factory/portalShared";

export const RetailerDetails = ({
  retailer,
  onClose,
}: {
  retailer?: AnyRow;
  onClose: () => void;
}) => {
  useEffect(() => {
    if (!retailer) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [retailer, onClose]);

  if (!retailer) return null;

  const openDocument = async (type: string) => {
    const blob = await apiBlob(
      `/api/v1/shops/${retailer.id}/documents/${type}`,
    );
    const url = URL.createObjectURL(blob);
    window.open(url, "_blank", "noopener,noreferrer");
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] grid place-items-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
      onMouseDown={onClose}
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        onMouseDown={(event) => event.stopPropagation()}
        className="my-6 w-full max-w-4xl overflow-hidden rounded-3xl border border-slate-200 !bg-white bg-white text-slate-900 shadow-2xl"
      >
        <header className="flex justify-between bg-gradient-to-r from-indigo-600 to-violet-600 p-6 text-white">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-indigo-100">
              Sales customer
            </p>
            <h3 className="mt-1 text-xl font-black">{retailer.name}</h3>
            <p className="text-sm text-indigo-100">
              {retailer.retailerCode || "Pending retailer ID"} ·{" "}
              {retailer.assignedSalesperson?.name || "Unassigned"}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close retailer details"
            className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white/20 transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="space-y-5 p-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Status", titleCase(retailer.status)],
              ["Owner", retailer.ownerName],
              ["Phone", retailer.phone || "—"],
              ["Location", `${retailer.address || ""}, ${retailer.city || ""}`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl bg-slate-50 p-4">
                <p className="text-[10px] font-bold uppercase text-slate-400">
                  {label}
                </p>
                <b className="mt-1 block text-sm text-slate-900">{value}</b>
              </div>
            ))}
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            <Card>
              <h4 className="border-b p-4 font-extrabold text-slate-900">
                Orders
              </h4>
              <Table
                rows={retailer.orders ?? []}
                columns={[
                  ["Date", (r) => date(r.createdAt)],
                  [
                    "Amount",
                    (r) =>
                      `LKR ${finiteNumber(r.totalAmountLkr).toLocaleString()}`,
                  ],
                  ["Status", (r) => <Status value={r.status} />],
                ]}
              />
            </Card>
            <Card>
              <h4 className="border-b p-4 font-extrabold text-slate-900">
                Visits
              </h4>
              <Table
                rows={retailer.visits ?? []}
                columns={[
                  ["Salesperson", (r) => r.agent?.name],
                  ["Visited", (r) => date(r.visitedAt)],
                  [
                    "Duration",
                    (r) =>
                      r.durationMinutes ? `${r.durationMinutes} min` : "Active",
                  ],
                ]}
              />
            </Card>
          </div>

          <Card>
            <h4 className="border-b p-4 font-extrabold text-slate-900">
              Supporting documents
            </h4>
            <div className="flex flex-wrap gap-3 p-4">
              {!retailer.documents?.length ? (
                <span className="text-sm text-slate-400">
                  No documents uploaded.
                </span>
              ) : (
                retailer.documents.map((document: AnyRow) => (
                  <button
                    key={document.id}
                    onClick={() => void openDocument(document.type)}
                    className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-sm font-bold text-indigo-700 hover:bg-indigo-100 transition-colors"
                  >
                    <FileText className="h-4 w-4" />
                    {titleCase(document.type)}
                  </button>
                ))
              )}
            </div>
          </Card>

          {(retailer.salesNotes || retailer.notes) && (
            <Card className="p-4">
              <h4 className="font-extrabold text-slate-900">Sales notes</h4>
              <p className="mt-2 text-sm text-slate-600">
                {retailer.salesNotes || retailer.notes}
              </p>
            </Card>
          )}

          <div className="flex justify-end">
            <button
              onClick={onClose}
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white hover:bg-slate-800 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </section>
    </div>,
    document.body,
  );
};

export const RetailersContent = () => {
  const page = usePage(factoryApi.retailers);
  const { showToast } = useToast();
  const [selected, setSelected] = useState<AnyRow>();
  const [retailerToDelete, setRetailerToDelete] = useState<AnyRow>();
  const [deleting, setDeleting] = useState(false);
  const deleteInFlight = useRef(false);

  useEffect(() => {
    const refresh = () => void page.refresh();
    window.addEventListener("reproutes:sales-data-updated", refresh);
    return () =>
      window.removeEventListener("reproutes:sales-data-updated", refresh);
  }, [page.refresh]);

  const open = async (id: string) => setSelected(await factoryApi.retailer(id));

  const confirmDelete = async () => {
    if (!retailerToDelete || deleteInFlight.current) return;
    deleteInFlight.current = true;
    setDeleting(true);
    const retailer = retailerToDelete;
    try {
      await factoryApi.deleteRetailer(retailer.id);
      page.removeItem(retailer.id);
      if (selected?.id === retailer.id) setSelected(undefined);
      if (page.data.items.length === 1 && page.page > 1)
        page.setPage(page.page - 1);
      setRetailerToDelete(undefined);
      showToast(
        "Retailer deleted",
        retailer.name + " was deleted successfully.",
        "success",
      );
    } catch {
      showToast(
        "Delete failed",
        "Unable to delete retailer. Please try again.",
        "error",
      );
    } finally {
      deleteInFlight.current = false;
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5">
      <Heading
        icon={Store}
        title="Retailers"
        subtitle="Customer directory, order and visit history, and retailer performance"
        action={
          <div className="flex gap-2">
            <SearchBox
              value={page.search}
              onChange={page.setSearch}
              placeholder="Search customer, owner or phone…"
            />
            <select
              value={page.status}
              onChange={(event) => page.setStatus(event.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 text-sm shadow-sm"
            >
              <option value="">All statuses</option>
              {[
                "DRAFT",
                "SUBMITTED",
                "UNDER_REVIEW",
                "APPROVED",
                "REJECTED",
                "SUSPENDED",
                "INACTIVE",
              ].map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </div>
        }
      />
      <Card>
        <Table
          loading={page.loading}
          rows={page.data.items}
          columns={[
            [
              "Retailer",
              (r) => (
                <div>
                  <b className="text-slate-900">{r.name}</b>
                  <p className="text-xs text-slate-500">
                    {r.retailerCode || "Pending ID"}
                  </p>
                </div>
              ),
            ],
            ["Owner", (r) => r.ownerName],
            ["Area", (r) => r.city],
            ["Salesperson", (r) => r.assignedSalesperson?.name || "Unassigned"],
            ["Orders", (r) => r._count?.orders ?? 0],
            ["Visits", (r) => r._count?.visits ?? 0],
            ["Status", (r) => <Status value={r.status} />],
            [
              "Action",
              (r) => (
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => void open(r.id)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-300 bg-white px-2.5 py-1.5 text-xs font-bold text-cyan-800 hover:bg-cyan-50"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => setRetailerToDelete(r)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-2.5 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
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

      <Modal
        isOpen={Boolean(retailerToDelete)}
        onClose={() => {
          if (!deleteInFlight.current) setRetailerToDelete(undefined);
        }}
        title="Delete Retailer?"
        maxWidth="sm"
      >
        <div className="space-y-5">
          <p className="rounded-xl border border-rose-200 bg-rose-50/80 p-4 text-sm font-medium leading-6 text-slate-700">
            Are you sure you want to delete{" "}
            <strong>{retailerToDelete?.name}</strong>? This action cannot be
            undone.
          </p>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setRetailerToDelete(undefined)}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-5 text-sm font-extrabold text-slate-700 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void confirmDelete()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 text-sm font-extrabold text-white hover:bg-rose-500 disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? "Deleting..." : "Delete Retailer"}
            </button>
          </div>
        </div>
      </Modal>

      <RetailerDetails
        retailer={selected}
        onClose={() => setSelected(undefined)}
      />
    </div>
  );
};

export const RetailersPage = () => {
  return (
    <FactoryLayout>
      <RetailersContent />
    </FactoryLayout>
  );
};

export default RetailersPage;
