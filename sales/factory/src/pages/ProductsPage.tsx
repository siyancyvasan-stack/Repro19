import React, { FormEvent, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Eye, Package, Pencil, Plus, Trash2, X } from "lucide-react";
import { FactoryLayout } from "../components/layout/FactoryLayout";
import { factoryApi } from "../services/factoryApi";
import { ImageUploadField } from "../components/common/ImageUploadField";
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
  finiteNumber,
  getProductImageUrl,
  titleCase,
  usePage,
} from "../components/factory/portalShared";

export const ProductDetails = ({
  product,
  onClose,
}: {
  product?: AnyRow;
  onClose: () => void;
}) => {
  useEffect(() => {
    if (!product) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [product, onClose]);

  if (!product) return null;

  const available = Math.max(
    0,
    finiteNumber(product.stockCases) - finiteNumber(product.reservedStock),
  );

  const details = [
    [
      "Price per case",
      `LKR ${finiteNumber(product.pricePerCaseLkr).toLocaleString()}`,
    ],
    ["Units per case", finiteNumber(product.unitsPerCase).toLocaleString()],
    [
      "Available stock",
      `${available.toLocaleString()} ${titleCase(product.unitType).toLowerCase()}`,
    ],
    ["Reserved stock", finiteNumber(product.reservedStock).toLocaleString()],
    [
      "Pending production",
      finiteNumber(product.pendingProductionQuantity).toLocaleString(),
    ],
    [
      "Production capacity",
      finiteNumber(product.productionCapacity).toLocaleString(),
    ],
    [
      "Minimum stock level",
      finiteNumber(product.minimumStockLevel).toLocaleString(),
    ],
    ["Damaged stock", finiteNumber(product.damagedStock).toLocaleString()],
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] grid place-items-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-sm"
      onMouseDown={onClose}
      role="presentation"
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-details-title"
        onMouseDown={(event) => event.stopPropagation()}
        className="my-6 w-full max-w-2xl overflow-hidden rounded-3xl border border-slate-200 !bg-white bg-white text-slate-900 shadow-2xl"
      >
        <header className="flex items-start justify-between bg-gradient-to-r from-indigo-600 to-violet-600 px-6 py-5 text-white">
          <div className="flex items-center gap-4">
            <div className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-white/15">
              {product.imageUrl ? (
                <img
                  src={getProductImageUrl(product.imageUrl)}
                  alt={product.name || ""}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Package className="h-7 w-7" />
              )}
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-100">
                {product.category || "Product"}
              </p>
              <h3 id="product-details-title" className="mt-1 text-xl font-black">
                {product.name}
              </h3>
              <p className="mt-0.5 text-sm text-indigo-100">SKU: {product.sku}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close product details"
            className="rounded-xl bg-white/15 p-2 transition hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="space-y-5 p-6">
          <div className="flex items-center justify-between rounded-2xl bg-slate-50 p-4">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Product status
              </p>
              <p className="mt-1 text-sm font-bold text-slate-900">
                {product.active
                  ? "Available for operations"
                  : "Not currently available"}
              </p>
            </div>
            <Status value={product.active ? "ACTIVE" : "INACTIVE"} />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {details.map(([label, value]) => (
              <div
                key={label}
                className="rounded-2xl border border-slate-200 p-4"
              >
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  {label}
                </p>
                <p className="mt-1.5 text-base font-black text-slate-900">
                  {value}
                </p>
              </div>
            ))}
          </div>

          {product.description && (
            <div className="rounded-2xl bg-indigo-50 p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-500">
                Description
              </p>
              <p className="mt-1.5 text-sm leading-6 text-indigo-950">
                {product.description}
              </p>
            </div>
          )}

          <div className="flex justify-end">
            <button
              onClick={onClose}
              className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white transition hover:bg-slate-800"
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

export const FactoryProductEditor = ({
  product,
  onClose,
  onSaved,
  showToast,
}: {
  product?: AnyRow;
  onClose: () => void;
  onSaved: () => void;
  showToast: (
    title: string,
    message: string,
    type: "success" | "error",
  ) => void;
}) => {
  const [form, setForm] = useState({
    name: product?.name ?? "",
    sku: product?.sku ?? "",
    category: product?.category ?? "",
    pricePerCaseLkr: String(product?.pricePerCaseLkr ?? ""),
    unitsPerCase: String(product?.unitsPerCase ?? ""),
    stockCases: String(product?.stockCases ?? ""),
    minimumStockLevel: String(product?.minimumStockLevel ?? 20),
    productionCapacity: String(product?.productionCapacity ?? 0),
  });
  const [image, setImage] = useState<File>();
  const [removeImage, setRemoveImage] = useState(false);
  const [busy, setBusy] = useState(false);

  const field = (key: string) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setForm((current) => ({ ...current, [key]: event.target.value }));

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const payload = {
        ...form,
        pricePerCaseLkr: Number(form.pricePerCaseLkr),
        unitsPerCase: Number(form.unitsPerCase),
        stockCases: Number(form.stockCases),
        minimumStockLevel: Number(form.minimumStockLevel),
        productionCapacity: Number(form.productionCapacity),
        unitType: "CASE",
        active: true,
      };
      const row: any = product
        ? await factoryApi.updateProduct(product.id, payload)
        : await factoryApi.createProduct(payload);
      if (image) await factoryApi.uploadProductImage(row.id, image);
      else if (product?.imageUrl && removeImage)
        await factoryApi.deleteProductImage(row.id);
      showToast("Product saved", `${form.name} is now available.`, "success");
      onSaved();
    } catch (error) {
      showToast(
        "Product not saved",
        error instanceof Error ? error.message : "Please check the details.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] grid place-items-center bg-slate-950/60 p-4 backdrop-blur-sm"
      onMouseDown={onClose}
    >
      <form
        onSubmit={save}
        onMouseDown={(event) => event.stopPropagation()}
        className="w-full max-w-xl space-y-4 rounded-3xl border border-slate-200 !bg-white bg-white p-6 text-slate-900 shadow-2xl"
      >
        <div className="flex justify-between items-center border-b border-slate-100 pb-3">
          <div>
            <p className="text-xs font-bold uppercase text-indigo-500">
              Product catalog
            </p>
            <h3 className="text-xl font-black text-slate-950">
              {product ? "Edit Product" : "Add Product"}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              ["name", "Product Name"],
              ["sku", "SKU"],
              ["category", "Category"],
              ["pricePerCaseLkr", "Price / Case"],
              ["unitsPerCase", "Units / Case"],
              ["stockCases", "Opening Stock"],
              ["minimumStockLevel", "Minimum Stock"],
              ["productionCapacity", "Production Capacity"],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className={key === "category" ? "sm:col-span-2" : ""}
            >
              <span className="text-xs font-bold text-slate-600">{label}</span>
              <input
                required
                value={form[key]}
                onChange={field(key)}
                type={
                  [
                    "pricePerCaseLkr",
                    "unitsPerCase",
                    "stockCases",
                    "minimumStockLevel",
                    "productionCapacity",
                  ].includes(key)
                    ? "number"
                    : "text"
                }
                className="mt-1 w-full rounded-xl border border-slate-300 !bg-white bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </label>
          ))}
        </div>

        <div className="[&_span]:!text-slate-600">
          <ImageUploadField
            file={image}
            currentUrl={removeImage ? undefined : product?.imageUrl}
            disabled={busy}
            onChange={(file) => {
              setImage(file);
              setRemoveImage(!file);
            }}
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 transition hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            disabled={busy}
            className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-bold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700 disabled:opacity-50"
          >
            {busy ? "Saving…" : "Save Product"}
          </button>
        </div>
      </form>
    </div>,
    document.body,
  );
};

export const ProductsContent = () => {
  const page = usePage(factoryApi.products);
  const { showToast } = useToast();
  const [selectedProduct, setSelectedProduct] = useState<AnyRow>();
  const [editing, setEditing] = useState<AnyRow | null>();
  const [productToDelete, setProductToDelete] = useState<AnyRow>();
  const [deleting, setDeleting] = useState(false);
  const deleteInFlight = useRef(false);

  const confirmDelete = async () => {
    if (!productToDelete || deleteInFlight.current) return;
    deleteInFlight.current = true;
    setDeleting(true);
    const product = productToDelete;
    try {
      await factoryApi.deleteProduct(product.id);
      page.removeItem(product.id);
      if (selectedProduct?.id === product.id) setSelectedProduct(undefined);
      if (page.data.items.length === 1 && page.page > 1)
        page.setPage(page.page - 1);
      setProductToDelete(undefined);
      showToast(
        "Product deleted",
        product.name + " was deleted successfully.",
        "success",
      );
    } catch {
      showToast(
        "Delete failed",
        "Unable to delete product. Please try again.",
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
        icon={Package}
        title="Products"
        subtitle="Finished goods, capacity and stock controls"
        action={
          <div className="flex gap-2">
            <SearchBox value={page.search} onChange={page.setSearch} />
            <button
              onClick={() => setEditing({})}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white shadow-sm shadow-indigo-200 hover:bg-indigo-700 active:scale-95 transition-all"
            >
              <Plus className="h-4 w-4" />
              Create product
            </button>
          </div>
        }
      />
      <Card>
        <Table
          loading={page.loading}
          rows={page.data.items}
          columns={[
            [
              "Product",
              (r) => (
                <div className="flex items-center gap-3">
                  <div className="grid h-10 w-10 place-items-center overflow-hidden rounded-xl bg-indigo-50">
                    {r.imageUrl ? (
                      <img
                        src={getProductImageUrl(r.imageUrl)}
                        alt={r.name || ""}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Package className="h-5 w-5 text-indigo-500" />
                    )}
                  </div>
                  <div>
                    <b className="text-slate-900">{r.name}</b>
                    <p className="text-xs text-slate-500">{r.sku}</p>
                  </div>
                </div>
              ),
            ],
            ["Category", (r) => r.category],
            [
              "Price",
              (r) => `LKR ${Number(r.pricePerCaseLkr).toLocaleString()}`,
            ],
            [
              "Available",
              (r) => <b>{Math.max(0, r.stockCases - r.reservedStock)}</b>,
            ],
            ["Reserved", (r) => r.reservedStock],
            ["Pending Production", (r) => r.pendingProductionQuantity],
            ["Capacity", (r) => r.productionCapacity],
            [
              "Status",
              (r) => <Status value={r.active ? "ACTIVE" : "INACTIVE"} />,
            ],
            [
              "Action",
              (r) => (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedProduct(r)}
                    title="View Product Details"
                    aria-label={`View ${r.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-400/80 bg-white/90 text-cyan-700 shadow-sm transition-all hover:border-cyan-500 hover:bg-cyan-50 hover:text-cyan-900 focus-visible:ring-2 focus-visible:ring-cyan-500"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditing(r)}
                    title="Edit Product"
                    aria-label={`Edit ${r.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-indigo-400/80 bg-white/90 text-indigo-700 shadow-sm transition-all hover:border-indigo-500 hover:bg-indigo-50 hover:text-indigo-900 focus-visible:ring-2 focus-visible:ring-indigo-500"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setProductToDelete(r)}
                    title="Delete Product"
                    aria-label={`Delete ${r.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-300 bg-rose-50/90 text-rose-600 shadow-sm transition-all hover:border-rose-400 hover:bg-rose-100 hover:text-rose-800 focus-visible:ring-2 focus-visible:ring-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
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
        isOpen={Boolean(productToDelete)}
        onClose={() => {
          if (!deleteInFlight.current) setProductToDelete(undefined);
        }}
        title="Delete Product?"
        maxWidth="sm"
      >
        <div className="space-y-5">
          <p className="rounded-xl border border-rose-200 bg-rose-50/80 p-4 text-sm font-medium leading-6 text-slate-700">
            Are you sure you want to delete{" "}
            <strong>{productToDelete?.name}</strong>? This action cannot be
            undone.
          </p>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setProductToDelete(undefined)}
              className="min-h-11 rounded-xl border border-slate-300 bg-white/80 px-5 text-sm font-extrabold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void confirmDelete()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 text-sm font-extrabold text-white shadow-sm hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? "Deleting..." : "Delete Product"}
            </button>
          </div>
        </div>
      </Modal>

      <ProductDetails
        product={selectedProduct}
        onClose={() => setSelectedProduct(undefined)}
      />

      {editing && (
        <FactoryProductEditor
          product={editing.id ? editing : undefined}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void page.refresh();
          }}
          showToast={showToast}
        />
      )}
    </div>
  );
};

export const ProductsPage = () => {
  return (
    <FactoryLayout>
      <ProductsContent />
    </FactoryLayout>
  );
};

export default ProductsPage;
