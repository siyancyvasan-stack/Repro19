import React, { FormEvent, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { ManagerLayout } from "../components/layout/ManagerLayout";
import { GlassCard } from "../components/common/GlassCard";
import { Badge } from "../components/common/Badge";
import { Modal } from "../components/common/Modal";
import { Order, OrderStatus } from "../types";
import { useToast } from "../context/ToastContext";
import {
  ensureAccessToken,
  getAccessToken,
  isBackendConfigured,
} from "../services/apiClient";
import {
  createShop,
  deleteOrder,
  loadOrders,
  loadShops,
  updateOrderStatus,
  uploadShopImage,
} from "../services/domainApi";
import {
  ShoppingBag,
  Search,
  Eye,
  Download,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Store,
  Printer,
  Clock,
  MapPin,
  Phone,
  Mail,
  MessageSquare,
  Landmark,
  CreditCard,
  User,
  CheckCircle2,
  Loader2,
  Package,
} from "lucide-react";
import { ExportButton } from "../components/common/ExportButton";
import { ImageUploadField } from "../components/common/ImageUploadField";
import { downloadOrderInvoice, downloadOrders } from "../services/ordersExport";
import logoSrc from "../assets/logo.png";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";
import {
  loadCompanySettings,
  loadBankDetails,
  CompanySettings,
  BankDetails,
} from "../services/settingsApi";

const money = (val: unknown) =>
  `LKR ${Number(val || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatInvoiceId = (id?: string) => {
  if (!id) return "0000000";
  const digits = id.replace(/\D/g, "");
  if (digits.length >= 7) return digits.slice(-7);
  return id.slice(-7).padStart(7, "0");
};

const displayOrderNumber = (id: string) => `#${id.slice(-8).toUpperCase()}`;
const fieldClass = "w-full px-4 py-2.5 text-xs rounded-xl glass-input";
const emptyShop = {
  name: "",
  ownerName: "",
  phone: "",
  address: "",
  city: "",
  routeGroup: "",
  outstandingBalanceLkr: "",
  paymentMethod: "CASH",
  paymentTerms: "Due on delivery",
  creditLimitLkr: "",
};

export const ManagerOrdersPage: React.FC = () => {
  const { showToast } = useToast();
  const [orders, setOrders] = useState<Order[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderToDelete, setOrderToDelete] = useState<Order | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [shopModalOpen, setShopModalOpen] = useState(false);
  const [shopForm, setShopForm] = useState(emptyShop);
  const [shopImage, setShopImage] = useState<File>();
  const [savingShop, setSavingShop] = useState(false);
  const [pdfDownloading, setPdfDownloading] = useState(false);

  const [companySettings, setCompanySettings] = useState<CompanySettings>({
    companyName: "RepRoutes (Pvt) Ltd",
    companyAddress: "No. 45, Galle Road, Colombo 03, Sri Lanka",
    companyPhone: "+94 11 234 5678",
    companyWhatsapp: "+94 77 123 4567",
    companyEmail: "billing@reproutes.com",
  });
  const [bankDetails, setBankDetails] = useState<BankDetails>({
    bankName: "Commercial Bank of Ceylon",
    accountName: "RepRoutes (Pvt) Ltd",
    accountNumber: "1000 2489 3920",
    branch: "Colombo Fort Branch",
    branchCode: "7010",
  });

  useEffect(() => {
    loadCompanySettings()
      .then((res) => {
        if (res && res.companyName) setCompanySettings(res);
      })
      .catch(() => undefined);
    loadBankDetails()
      .then((res) => {
        if (res && res.bankName) setBankDetails(res);
      })
      .catch(() => undefined);
  }, []);

  const handleDownloadOrderPdf = async (order: Order) => {
    const printArea = document.getElementById("order-invoice-print-area");
    if (!printArea) {
      downloadOrderInvoice(order);
      return;
    }
    setPdfDownloading(true);
    try {
      const canvas = await html2canvas(printArea, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        logging: false,
        backgroundColor: "#ffffff",
      });

      const imgWidth = 210; // A4 width in mm
      const pageHeight = 297; // A4 height in mm
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      if (imgHeight <= pageHeight) {
        pdf.addImage(
          canvas.toDataURL("image/png"),
          "PNG",
          0,
          0,
          imgWidth,
          imgHeight,
        );
      } else {
        let heightLeft = imgHeight;
        let position = 0;
        pdf.addImage(
          canvas.toDataURL("image/png"),
          "PNG",
          0,
          position,
          imgWidth,
          imgHeight,
        );
        heightLeft -= pageHeight;

        while (heightLeft > 0) {
          position -= pageHeight;
          pdf.addPage();
          pdf.addImage(
            canvas.toDataURL("image/png"),
            "PNG",
            0,
            position,
            imgWidth,
            imgHeight,
          );
          heightLeft -= pageHeight;
        }
      }

      pdf.save(`Reproutes-Invoice-${order.id.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`);
      showToast(
        "Download Complete",
        `Invoice for ${displayOrderNumber(order.id)} saved as PDF.`,
        "success",
      );
    } catch (err) {
      console.error("PDF generation failed:", err);
      // Fallback
      downloadOrderInvoice(order);
      showToast(
        "Downloaded",
        `Invoice for ${displayOrderNumber(order.id)} downloaded.`,
        "success",
      );
    } finally {
      setPdfDownloading(false);
    }
  };

  const handlePrintOrderInvoice = () => {
    window.print();
  };

  useEffect(() => {
    const refresh = () =>
      loadOrders([])
        .then(setOrders)
        .catch(() => undefined);
    void refresh();
    if (!isBackendConfigured) return;
    let socket: ReturnType<typeof io> | undefined;
    void ensureAccessToken()
      .then(() => {
        socket = io(undefined, {
          transports: ["websocket", "polling"],
          withCredentials: true,
          auth: (callback) =>
            callback({ token: getAccessToken() ?? undefined }),
        });
        socket.on("factory:new-order", () => void refresh());
        socket.on("factory:order-updated", () => void refresh());
      })
      .catch(() => undefined);
    return () => socket?.disconnect();
  }, []);

  const filteredOrders = orders.filter((ord) => {
    const matchesSearch =
      ord.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ord.agentName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ord.shopName.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesStatus = statusFilter === "All" || ord.status === statusFilter;
    return matchesSearch && matchesStatus;
  });
  const totalPages = Math.max(
    1,
    Math.ceil(filteredOrders.length / rowsPerPage),
  );
  const currentPage = Math.min(page, totalPages);
  const paginatedOrders = filteredOrders.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage,
  );

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter, rowsPerPage]);

  const handleDelete = async () => {
    if (!orderToDelete) return;
    setDeleting(true);
    try {
      if (isBackendConfigured) await deleteOrder(orderToDelete.id);
      setOrders((current) =>
        current.filter((order) => order.id !== orderToDelete.id),
      );
      if (selectedOrder?.id === orderToDelete.id) setSelectedOrder(null);
      showToast(
        "Order deleted",
        `${displayOrderNumber(orderToDelete.id)} was deleted successfully.`,
        "success",
      );
      setOrderToDelete(null);
    } catch (error) {
      showToast(
        "Delete failed",
        error instanceof Error
          ? error.message
          : "The order could not be deleted.",
        "error",
      );
    } finally {
      setDeleting(false);
    }
  };

  const handleUpdateStatus = async (
    orderId: string,
    newStatus: OrderStatus,
  ) => {
    if (isBackendConfigured) {
      try {
        await updateOrderStatus(orderId, newStatus);
      } catch {
        showToast(
          "Update Failed",
          "The order status could not be saved. Please try again.",
          "error",
        );
        return;
      }
    }

    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: newStatus } : o)),
    );
    if (selectedOrder && selectedOrder.id === orderId) {
      setSelectedOrder({ ...selectedOrder, status: newStatus });
    }
    showToast(
      "Order Status Updated",
      `Order ${displayOrderNumber(orderId)} changed to ${newStatus}.`,
      "success",
    );
  };

  const closeShopModal = () => {
    if (savingShop) return;
    setShopModalOpen(false);
    setShopImage(undefined);
  };

  const handleCreateShop = async (event: FormEvent) => {
    event.preventDefault();
    if (!shopImage) {
      showToast(
        "Shop Image Required",
        "Please add a shop image before saving.",
        "error",
      );
      return;
    }
    setSavingShop(true);
    try {
      const created = await createShop({
        name: shopForm.name.trim(),
        ownerName: shopForm.ownerName.trim(),
        phone: shopForm.phone.trim(),
        address: shopForm.address.trim(),
        city: shopForm.city.trim(),
        routeGroup: shopForm.routeGroup.trim(),
        outstandingBalanceLkr: Number(shopForm.outstandingBalanceLkr || 0),
        paymentMethod: shopForm.paymentMethod as "CASH" | "CARD" | "BANK_TRANSFER" | "CREDIT",
        paymentTerms: shopForm.paymentTerms.trim() || undefined,
        creditLimitLkr: Number(shopForm.creditLimitLkr || 0),
      });
      await uploadShopImage(created.id, shopImage, "FRONT", true);
      const [, refreshedOrders] = await Promise.allSettled([
        loadShops([]),
        loadOrders([]),
      ]);
      if (refreshedOrders.status === "fulfilled")
        setOrders(refreshedOrders.value);
      setShopForm(emptyShop);
      setShopImage(undefined);
      setShopModalOpen(false);
      showToast(
        "Shop Added",
        `${created.name} has been added to the territory.`,
        "success",
      );
    } catch (error) {
      showToast(
        "Shop Not Added",
        error instanceof Error ? error.message : "Please check the details.",
        "error",
      );
    } finally {
      setSavingShop(false);
    }
  };

  return (
    <ManagerLayout>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight flex items-center gap-2.5">
            <ShoppingBag className="w-7 h-7 text-cyan-400" />
            <span>Daily Orders Directory</span>
          </h2>
          <p className="mt-1 text-sm font-semibold text-slate-300">
            Review, approve, and track order fulfillment across field sales
            territories
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExportButton
            dataset="orders"
            pdf
            formats={["csv", "xlsx", "pdf"]}
            disabled={filteredOrders.length === 0}
            onExport={(format) =>
              downloadOrders(filteredOrders, format as "csv" | "xlsx" | "pdf")
            }
          />
          <button
            type="button"
            onClick={() => setShopModalOpen(true)}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-cyan-400 bg-cyan-50 px-4 py-2.5 text-sm font-black text-cyan-500 shadow-lg shadow-cyan-500/10 transition hover:bg-cyan-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 focus-visible:ring-offset-2"
          >
            <Store className="h-4 w-4" />
            Add Shop
          </button>
        </div>
      </div>

      <GlassCard className="p-4 sm:p-5 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
        <div className="relative w-full lg:w-96">
          <Search className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search Order ID, Agent or Shop..."
            className="w-full min-h-11 pl-11 pr-4 py-2.5 text-sm font-semibold rounded-xl glass-input"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
          {["All", "Approved", "Pending", "In Production", "Delivered"].map(
            (st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`min-h-10 whitespace-nowrap px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                  statusFilter === st
                    ? "bg-cyan-500 text-slate-950 font-bold shadow-md shadow-cyan-500/20"
                    : "text-slate-400 hover:text-white bg-slate-900/60"
                }`}
              >
                {st}
              </button>
            ),
          )}
        </div>
      </GlassCard>

      <GlassCard className="p-4 sm:p-6">
        <div className="hidden md:block overflow-hidden rounded-2xl border border-slate-300/80 !bg-slate-100/45 backdrop-blur-xl shadow-lg shadow-slate-300/30 font-sans">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1020px] text-left text-base">
              <thead className="bg-slate-200/70 backdrop-blur-xl">
                <tr className="text-slate-950 text-sm font-black uppercase tracking-wide">
                  <th scope="col" className="py-3.5 px-4">
                    Order
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Agent & Shop
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Payment
                  </th>
                  <th scope="col" className="py-3.5 px-4 text-center">
                    Cases
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Total
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Time
                  </th>
                  <th scope="col" className="py-3.5 px-4">
                    Status
                  </th>
                  <th scope="col" className="py-3.5 px-4 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300/70">
                {paginatedOrders.map((ord, index) => (
                  <tr
                    key={ord.id}
                    className={`group ${index % 2 === 0 ? "bg-white/35" : "bg-slate-200/35"} hover:bg-white/75 backdrop-blur-md transition-colors duration-200`}
                  >
                    <td className="py-4 px-4">
                      <span
                        className="inline-flex whitespace-nowrap rounded-lg bg-cyan-100/80 border border-cyan-300 px-2.5 py-1 font-mono text-sm font-extrabold tracking-wide text-cyan-950"
                        title={`Full order ID: ${ord.id}`}
                      >
                        {displayOrderNumber(ord.id)}
                      </span>
                    </td>
                    <td className="py-4 px-4">
                      <p className="font-extrabold text-slate-950">
                        {ord.shopName}
                      </p>
                      <p className="text-sm font-semibold text-slate-600 mt-0.5">
                        {ord.agentName}
                      </p>
                    </td>
                    <td className="py-4 px-4 text-amber-700 font-bold">
                      {ord.paymentTerm}
                    </td>
                    <td className="py-4 px-4 text-center font-bold text-slate-950">
                      {ord.casesCount}
                    </td>
                    <td className="py-4 px-4 font-extrabold text-emerald-700">
                      LKR {ord.totalAmountLkr.toLocaleString()}
                    </td>
                    <td className="py-4 px-4 font-medium text-slate-700">
                      {ord.time}
                    </td>
                    <td className="py-4 px-4">
                      <Badge status={ord.status} />
                    </td>
                    <td className="py-4 px-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(ord)}
                          className="inline-flex min-h-10 items-center gap-2 px-3 py-2 rounded-lg bg-white/80 border border-cyan-400 hover:bg-cyan-100 text-cyan-900 text-sm font-extrabold transition-all focus-visible:ring-2 focus-visible:ring-cyan-500"
                          aria-label={`View order ${ord.id}`}
                        >
                          <Eye className="w-4 h-4" />
                          View
                        </button>
                        <button
                          type="button"
                          onClick={() => setOrderToDelete(ord)}
                          className="inline-flex min-h-10 items-center gap-2 px-3 py-2 rounded-lg bg-rose-50 border border-rose-300 hover:bg-rose-100 text-rose-700 text-sm font-extrabold transition-all focus-visible:ring-2 focus-visible:ring-rose-500"
                          aria-label={`Delete order ${ord.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:hidden">
          {paginatedOrders.map((ord) => (
            <article
              key={ord.id}
              className="rounded-2xl p-4 sm:p-5 flex flex-col gap-4 !bg-slate-100/50 backdrop-blur-xl border border-slate-300/80 shadow-lg shadow-slate-300/25 font-sans"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p
                    className="font-mono font-extrabold tracking-wide text-cyan-900 text-base"
                    title={`Full order ID: ${ord.id}`}
                  >
                    {displayOrderNumber(ord.id)}
                  </p>
                  <h3 className="font-extrabold text-slate-950 text-base mt-1">
                    {ord.shopName}
                  </h3>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Booked by {ord.agentName}
                  </p>
                </div>
                <Badge status={ord.status} />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="rounded-xl bg-white/45 border border-slate-300/80 p-3 backdrop-blur-md">
                  <span className="block text-xs uppercase font-bold text-slate-600">
                    Cases
                  </span>
                  <span className="text-sm font-bold text-slate-950">
                    {ord.casesCount} cases
                  </span>
                </div>
                <div className="rounded-xl bg-white/45 border border-slate-300/80 p-3 backdrop-blur-md">
                  <span className="block text-xs uppercase font-bold text-slate-600">
                    Payment
                  </span>
                  <span className="text-sm font-semibold text-amber-700">
                    {ord.paymentTerm}
                  </span>
                </div>
                <div className="rounded-xl bg-white/45 border border-slate-300/80 p-3 backdrop-blur-md">
                  <span className="block text-xs uppercase font-bold text-slate-600">
                    Time
                  </span>
                  <span className="text-sm font-semibold text-slate-950">
                    {ord.time}
                  </span>
                </div>
                <div className="rounded-xl bg-white/45 border border-slate-300/80 p-3 backdrop-blur-md">
                  <span className="block text-xs uppercase font-bold text-slate-600">
                    Total
                  </span>
                  <span className="text-sm font-extrabold text-emerald-700">
                    LKR {ord.totalAmountLkr.toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setSelectedOrder(ord)}
                  className="min-h-11 px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 hover:text-white text-sm font-extrabold transition-all flex items-center justify-center gap-2"
                >
                  <Eye className="w-4 h-4" />
                  View Details
                </button>
                <button
                  onClick={() => setOrderToDelete(ord)}
                  className="min-h-11 px-3 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-300 text-rose-700 text-sm font-extrabold transition-all flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete
                </button>
              </div>
            </article>
          ))}
        </div>

        {filteredOrders.length === 0 && (
          <div className="py-14 text-center">
            <ShoppingBag className="w-9 h-9 text-slate-500 mx-auto mb-3" />
            <p className="text-sm font-bold text-slate-300">No orders found</p>
            <p className="text-xs text-slate-500 mt-1">
              Try changing your search or status filter.
            </p>
          </div>
        )}

        {filteredOrders.length > 0 && (
          <div className="mt-6 flex flex-col gap-4 border-t border-slate-300/70 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-300">
              <label htmlFor="orders-page-size">Rows per page</label>
              <select
                id="orders-page-size"
                value={rowsPerPage}
                onChange={(event) => setRowsPerPage(Number(event.target.value))}
                className="min-h-10 rounded-lg border border-slate-600 bg-slate-900 px-3 text-sm font-bold text-white"
              >
                {[5, 10, 20, 50].map((size) => (
                  <option key={size} value={size}>
                    {size}
                  </option>
                ))}
              </select>
              <span className="ml-2 text-slate-400">
                {(currentPage - 1) * rowsPerPage + 1}–
                {Math.min(currentPage * rowsPerPage, filteredOrders.length)} of{" "}
                {filteredOrders.length}
              </span>
            </div>
            <nav
              aria-label="Orders pagination"
              className="flex items-center gap-1.5 overflow-x-auto"
            >
              <button
                type="button"
                disabled={currentPage === 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-slate-600 bg-slate-900 px-3 text-sm font-bold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>
              {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                (number) => (
                  <button
                    type="button"
                    key={number}
                    aria-current={number === currentPage ? "page" : undefined}
                    onClick={() => setPage(number)}
                    className={`min-h-10 min-w-10 rounded-lg border px-3 text-sm font-black ${number === currentPage ? "border-cyan-400 bg-cyan-500 text-slate-950" : "border-slate-600 bg-slate-900 text-white hover:bg-slate-800"}`}
                  >
                    {number}
                  </button>
                ),
              )}
              <button
                type="button"
                disabled={currentPage === totalPages}
                onClick={() =>
                  setPage((value) => Math.min(totalPages, value + 1))
                }
                className="inline-flex min-h-10 items-center gap-1 rounded-lg border border-slate-600 bg-slate-900 px-3 text-sm font-bold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </nav>
          </div>
        )}
      </GlassCard>

      <Modal
        isOpen={Boolean(orderToDelete)}
        onClose={() => !deleting && setOrderToDelete(null)}
        title="Delete order?"
        maxWidth="sm"
      >
        <div className="space-y-5">
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4">
            <p className="text-base font-bold text-white">
              This action cannot be undone.
            </p>
            <p className="mt-2 text-sm font-medium leading-6 text-slate-300">
              Delete{" "}
              {orderToDelete
                ? displayOrderNumber(orderToDelete.id)
                : "this order"}{" "}
              for{" "}
              <strong className="text-white">{orderToDelete?.shopName}</strong>?
              Orders linked to production, dispatch, or payments are protected
              and cannot be deleted.
            </p>
          </div>
          <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setOrderToDelete(null)}
              className="min-h-11 rounded-xl border border-slate-600 px-5 text-sm font-extrabold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={() => void handleDelete()}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-rose-600 px-5 text-sm font-extrabold text-white hover:bg-rose-500 disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" />
              {deleting ? "Deleting..." : "Delete order"}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={shopModalOpen}
        onClose={closeShopModal}
        title="Add New Customer Shop"
        maxWidth="xl"
        stickyActions
        scrollControls
      >
        <form
          onSubmit={handleCreateShop}
          className="agent-form-contrast space-y-4"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Shop Name">
              <input
                required
                minLength={2}
                value={shopForm.name}
                onChange={(event) =>
                  setShopForm({ ...shopForm, name: event.target.value })
                }
                placeholder="e.g. City Mart"
                className={fieldClass}
              />
            </Field>
            <Field label="Owner Name *">
              <input
                required
                minLength={2}
                value={shopForm.ownerName}
                onChange={(event) =>
                  setShopForm({ ...shopForm, ownerName: event.target.value })
                }
                className={fieldClass}
              />
            </Field>
          </div>
          <ImageUploadField
            label="Shop Image *"
            file={shopImage}
            disabled={savingShop}
            onChange={setShopImage}
          />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Contact Number *">
              <input
                required
                type="tel"
                minLength={7}
                value={shopForm.phone}
                onChange={(event) =>
                  setShopForm({ ...shopForm, phone: event.target.value })
                }
                placeholder="+94 77 123 4567"
                className={fieldClass}
              />
            </Field>
            <Field label="City">
              <input
                required
                minLength={2}
                value={shopForm.city}
                onChange={(event) =>
                  setShopForm({ ...shopForm, city: event.target.value })
                }
                placeholder="e.g. Colombo"
                className={fieldClass}
              />
            </Field>
          </div>
          <Field label="Full Address">
            <textarea
              required
              minLength={5}
              rows={3}
              value={shopForm.address}
              onChange={(event) =>
                setShopForm({ ...shopForm, address: event.target.value })
              }
              className={fieldClass}
            />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Route / Territory (Optional)">
              <input
                value={shopForm.routeGroup}
                onChange={(event) =>
                  setShopForm({ ...shopForm, routeGroup: event.target.value })
                }
                placeholder="e.g. Route A"
                className={fieldClass}
              />
            </Field>
            <Field label="Opening Balance (LKR)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={shopForm.outstandingBalanceLkr}
                onChange={(event) =>
                  setShopForm({
                    ...shopForm,
                    outstandingBalanceLkr: event.target.value,
                  })
                }
                className={fieldClass}
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label="Preferred Payment Method">
              <select
                value={shopForm.paymentMethod}
                onChange={(event) => setShopForm({ ...shopForm, paymentMethod: event.target.value })}
                className={fieldClass}
              >
                <option value="CASH">Cash</option>
                <option value="CREDIT">Credit</option>
                <option value="CARD">Card</option>
                <option value="BANK_TRANSFER">Bank Transfer</option>
              </select>
            </Field>
            <Field label="Payment Terms">
              <input
                value={shopForm.paymentTerms}
                onChange={(event) => setShopForm({ ...shopForm, paymentTerms: event.target.value })}
                placeholder="e.g. 30 days"
                className={fieldClass}
              />
            </Field>
            <Field label="Credit Limit (LKR)">
              <input
                type="number"
                min="0"
                step="0.01"
                value={shopForm.creditLimitLkr}
                onChange={(event) => setShopForm({ ...shopForm, creditLimitLkr: event.target.value })}
                className={fieldClass}
              />
            </Field>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={savingShop}
              onClick={closeShopModal}
              className="px-4 py-2 text-xs font-semibold text-slate-400 hover:text-white disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingShop}
              className="glass-button-primary rounded-xl px-5 py-2.5 text-xs font-bold text-white disabled:opacity-60"
            >
              {savingShop ? "Saving…" : "Add Shop"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Print media styling for direct invoice printing */}
      <style>{`
        @page {
          size: A4 portrait;
          margin: 8mm 10mm;
        }
        @media print {
          *, *::before, *::after {
            box-sizing: border-box !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          html, body {
            background: #ffffff !important;
            color: #0f172a !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .manager-layout-wrapper > *:not(#print-mount),
          .modal-backdrop,
          nav,
          aside,
          header,
          button,
          .glass-panel,
          .no-print {
            display: none !important;
          }
          #order-invoice-print-area {
            position: static !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            max-width: 210mm !important;
            margin: 0 auto !important;
            padding: 8mm 10mm !important;
            border: none !important;
            box-shadow: none !important;
            display: flex !important;
            visibility: visible !important;
          }
        }
      `}</style>

      {/* Redesigned Order Details Modal with clear view and crisp typography */}
      <Modal
        isOpen={!!selectedOrder}
        onClose={() => setSelectedOrder(null)}
        title={`Invoice & Order Review — ${selectedOrder ? displayOrderNumber(selectedOrder.id) : ""}`}
        maxWidth="2xl"
        tone="light"
      >
        {selectedOrder && (
          <div className="space-y-4 font-sans text-slate-900">
            {/* Top Shop & Order Overview Card */}
            <div className="rounded-2xl border border-slate-200/90 bg-white p-4 sm:p-5 shadow-xs space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="inline-flex items-center rounded-lg bg-cyan-100 border border-cyan-300 px-2.5 py-1 font-mono text-xs font-black text-cyan-950">
                      {displayOrderNumber(selectedOrder.id)}
                    </span>
                    <Badge status={selectedOrder.status} />
                  </div>
                  <h4 className="mt-2 text-xl font-black text-slate-950 tracking-tight">
                    {selectedOrder.shopName}
                  </h4>
                  <p className="mt-1 flex items-start gap-1.5 text-xs sm:text-sm font-semibold text-slate-600">
                    <MapPin className="h-4 w-4 shrink-0 text-slate-400 mt-0.5" />
                    <span>{selectedOrder.shopAddress || "No address specified"}</span>
                  </p>
                </div>

                <div className="text-left sm:text-right shrink-0 bg-slate-50/80 sm:bg-transparent p-3 sm:p-0 rounded-xl border border-slate-200/60 sm:border-0">
                  <span className="block text-[11px] font-black uppercase tracking-wider text-slate-400">
                    Order Net Total
                  </span>
                  <span className="font-mono text-xl sm:text-2xl font-black text-emerald-700">
                    {money(selectedOrder.totalAmountLkr)}
                  </span>
                </div>
              </div>

              {/* Order Meta Pills */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-slate-100">
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-2.5">
                  <span className="block text-[10px] font-black uppercase text-slate-400">Booked By Agent</span>
                  <span className="font-extrabold text-xs sm:text-sm text-indigo-700 truncate block mt-0.5" title={selectedOrder.agentName}>
                    {selectedOrder.agentName}
                  </span>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-2.5">
                  <span className="block text-[10px] font-black uppercase text-slate-400">Booking Time</span>
                  <span className="font-bold text-xs sm:text-sm text-slate-800 block mt-0.5">
                    {selectedOrder.date} {selectedOrder.time}
                  </span>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-2.5">
                  <span className="block text-[10px] font-black uppercase text-slate-400">Payment Terms</span>
                  <span className="font-extrabold text-xs sm:text-sm text-amber-700 block mt-0.5">
                    {selectedOrder.paymentTerm}
                  </span>
                </div>
                <div className="rounded-xl bg-slate-50 border border-slate-200/70 p-2.5">
                  <span className="block text-[10px] font-black uppercase text-slate-400">Total Cases</span>
                  <span className="font-extrabold text-xs sm:text-sm text-slate-900 block mt-0.5">
                    {selectedOrder.casesCount} Cases
                  </span>
                </div>
              </div>

              {selectedOrder.remarks && (
                <div className="rounded-xl border border-amber-200/80 bg-amber-50/70 p-3 text-xs text-amber-900 flex items-start gap-2">
                  <span className="font-black shrink-0 uppercase tracking-wide text-[10px] bg-amber-200/70 px-1.5 py-0.5 rounded text-amber-950">
                    Remark
                  </span>
                  <span className="font-semibold">{selectedOrder.remarks}</span>
                </div>
              )}
            </div>

            {/* Clear Order Line Items Table */}
            <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs">
              <div className="bg-slate-100/80 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-slate-800 flex items-center gap-2">
                  <Package className="w-4 h-4 text-cyan-600" />
                  <span>Line Items Breakdown ({selectedOrder.items.length})</span>
                </span>
                <span className="text-xs font-bold text-slate-600">
                  Total Cases: <strong className="text-slate-900">{selectedOrder.casesCount}</strong>
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-black uppercase tracking-wider text-slate-600">
                      <th className="py-2.5 px-3 text-center w-10">#</th>
                      <th className="py-2.5 px-4">Product Description</th>
                      <th className="py-2.5 px-4 text-center w-28">Quantity</th>
                      <th className="py-2.5 px-4 text-right w-36">Unit Price</th>
                      <th className="py-2.5 px-4 text-right w-40">Net Price</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedOrder.items.map((it, idx) => (
                      <tr key={it.id || idx} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3 px-3 text-center font-mono text-xs text-slate-400 font-bold">
                          {idx + 1}
                        </td>
                        <td className="py-3 px-4">
                          <p className="font-extrabold text-slate-950 text-sm">
                            {it.productName}
                          </p>
                          {it.sku && (
                            <p className="font-mono text-xs text-slate-500 font-medium">
                              SKU: {it.sku}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-4 text-center">
                          <span className="inline-block px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-xs font-mono font-bold text-slate-900">
                            {it.casesQuantity} Cases
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-semibold text-slate-700 text-sm">
                          {money(it.pricePerCaseLkr)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-black text-emerald-700 text-sm">
                          {money(it.totalLkr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-slate-900 bg-slate-50/90 font-black">
                      <td colSpan={2} className="py-3 px-4 text-slate-900 uppercase text-xs">
                        Grand Total
                      </td>
                      <td className="py-3 px-4 text-center font-mono text-sm text-slate-950">
                        {selectedOrder.casesCount} Cases
                      </td>
                      <td className="py-3 px-4 text-right text-xs text-slate-500 uppercase">
                        Net Amount
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-base font-black text-indigo-700">
                        {money(selectedOrder.totalAmountLkr)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Bank Transfer Details & Totals Summary Card */}
            <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4 text-xs text-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <p className="font-black text-indigo-950 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <Landmark className="h-4 w-4 text-indigo-600" />
                  <span>Company Bank Transfer Details</span>
                </p>
                <p className="font-bold text-slate-900 text-xs">
                  {bankDetails.bankName} • <span className="font-medium text-slate-600">{bankDetails.branch}</span>
                </p>
                <p className="text-[11px] text-slate-600">
                  Account Name: <b className="text-slate-900 font-semibold">{bankDetails.accountName}</b>
                </p>
              </div>
              <div className="text-left sm:text-right bg-white sm:bg-transparent p-2.5 sm:p-0 rounded-lg border sm:border-0 border-indigo-100">
                <span className="block text-[10px] font-black uppercase text-indigo-950">Account Number</span>
                <span className="font-mono text-sm sm:text-base font-black text-indigo-700 tracking-wider">
                  {bankDetails.accountNumber}
                </span>
                {bankDetails.branchCode && (
                  <span className="block text-[10px] font-mono font-bold text-slate-500 mt-0.5">
                    Branch Code: {bankDetails.branchCode}
                  </span>
                )}
              </div>
            </div>

            {/* Action Buttons Toolbar */}
            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-wrap">
                {selectedOrder.status !== "Approved" && (
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus(selectedOrder.id, "Approved")}
                    className="inline-flex min-h-10 items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-sm transition-all focus-visible:ring-2 focus-visible:ring-emerald-400"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Approve</span>
                  </button>
                )}
                {selectedOrder.status !== "In Production" && (
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus(selectedOrder.id, "In Production")}
                    className="inline-flex min-h-10 items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-extrabold shadow-sm transition-all focus-visible:ring-2 focus-visible:ring-cyan-400"
                  >
                    <span>Set In Production</span>
                  </button>
                )}
                {selectedOrder.status !== "Delivered" && (
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus(selectedOrder.id, "Delivered")}
                    className="inline-flex min-h-10 items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-extrabold shadow-sm transition-all focus-visible:ring-2 focus-visible:ring-indigo-400"
                  >
                    <span>Mark Delivered</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  onClick={handlePrintOrderInvoice}
                  className="inline-flex min-h-10 items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-800 text-xs font-bold transition-all"
                  title="Print official invoice"
                >
                  <Printer className="w-4 h-4" />
                  <span>Print</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadOrderPdf(selectedOrder)}
                  disabled={pdfDownloading}
                  className="inline-flex min-h-10 items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black shadow-md shadow-indigo-600/20 transition-all disabled:opacity-50"
                  title="Download A4 invoice PDF matching Invoice View format"
                >
                  {pdfDownloading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  <span>{pdfDownloading ? "Generating PDF…" : "PDF Invoice"}</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Standalone Offscreen A4 Document formatted identically to InvoiceViewPage for high-fidelity PDF capture */}
      {selectedOrder && (
        <div
          style={{
            position: "fixed",
            left: "-9999px",
            top: 0,
            zIndex: -100,
            pointerEvents: "none",
          }}
          aria-hidden="true"
        >
          <div
            id="order-invoice-print-area"
            className="w-[210mm] min-h-[297mm] bg-white p-10 font-sans text-slate-900 border border-slate-200 flex flex-col justify-between"
            style={{ boxSizing: "border-box" }}
          >
            {/* Top Invoice Section */}
            <div>
              {/* Header Grid */}
              <div className="grid grid-cols-2 gap-6 border-b border-slate-200 pb-6">
                {/* Header Left: Company info & Retailer Billed-to info */}
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center gap-3">
                      <img
                        src={logoSrc}
                        alt="Reproutes"
                        className="h-16 w-auto object-contain"
                      />
                    </div>
                    <h2 className="mt-2 text-base font-black text-slate-900 tracking-tight">
                      {companySettings.companyName || "RepRoutes (Pvt) Ltd"}
                    </h2>
                    <div className="mt-1.5 space-y-1 text-xs text-slate-600">
                      <div className="flex items-start gap-2">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400 mt-0.5" />
                        <span>{companySettings.companyAddress || "No. 45, Galle Road, Colombo 03, Sri Lanka"}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>{companySettings.companyPhone || "+94 11 234 5678"}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <MessageSquare className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                        <span>{companySettings.companyWhatsapp || "+94 77 123 4567"}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span>{companySettings.companyEmail || "billing@reproutes.com"}</span>
                      </div>
                    </div>
                  </div>

                  {/* Section 2: Billed To (Retailer) Info */}
                  <div className="rounded-xl border border-slate-100 bg-slate-50/80 p-4">
                    <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                      Billed To (Retailer)
                    </p>
                    <h3 className="mt-1 text-sm font-black text-slate-950">
                      {selectedOrder.shopName}
                    </h3>
                    <div className="mt-1.5 space-y-1 text-xs text-slate-600">
                      <div className="flex items-start gap-2">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400 mt-0.5" />
                        <span>{selectedOrder.shopAddress || "No Address Provided"}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Header Right: Document Title, Status, and Order Meta */}
                <div className="flex flex-col justify-between text-right">
                  <div>
                    <span className="inline-flex rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 font-mono text-xs font-black uppercase tracking-wider text-indigo-800">
                      {selectedOrder.status}
                    </span>
                    <h1 className="mt-1.5 text-lg font-black text-slate-900 tracking-tight">
                      Invoice #{formatInvoiceId(selectedOrder.id)}
                    </h1>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                      Ref: {selectedOrder.id} • Order {displayOrderNumber(selectedOrder.id)}
                    </p>
                  </div>

                  <div className="mt-4 space-y-1.5 rounded-xl border border-slate-100 bg-slate-50/60 p-4 text-xs">
                    <div className="flex justify-between text-right gap-4">
                      <span className="font-extrabold uppercase text-[10px] text-slate-400">
                        Invoice Date:
                      </span>
                      <span className="font-bold text-slate-800">
                        {selectedOrder.date}
                      </span>
                    </div>
                    <div className="flex justify-between text-right gap-4">
                      <span className="font-extrabold uppercase text-[10px] text-slate-400">
                        Booking Time:
                      </span>
                      <span className="font-bold text-slate-800">
                        {selectedOrder.time}
                      </span>
                    </div>
                    <div className="flex justify-between text-right gap-4">
                      <span className="font-extrabold uppercase text-[10px] text-slate-400">
                        Sales Person:
                      </span>
                      <span className="font-bold text-indigo-700">
                        {selectedOrder.agentName}
                      </span>
                    </div>
                    <div className="flex justify-between text-right gap-4 border-t border-slate-200/60 pt-1.5">
                      <span className="font-extrabold uppercase text-[10px] text-slate-400">
                        Payment Terms:
                      </span>
                      <span className="font-bold text-slate-700">
                        {selectedOrder.paymentTerm}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Items Table matching InvoiceViewPage */}
              <div className="mt-6">
                <table className="w-full border-collapse text-left text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b-2 border-slate-900 bg-slate-50/80 text-[11px] font-black uppercase tracking-wider text-slate-700">
                      <th className="px-3 py-2 text-center w-10">#</th>
                      <th className="px-3 py-2">Description</th>
                      <th className="px-3 py-2 text-center w-16">Qty</th>
                      <th className="px-3 py-2 text-center w-24">Unit of Measure</th>
                      <th className="px-3 py-2 text-right w-28">Unit Price</th>
                      <th className="px-3 py-2 text-right w-32">Net Price</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedOrder.items.map((it, idx) => (
                      <tr key={it.id || idx}>
                        <td className="px-3 py-2.5 font-mono text-xs text-slate-400 text-center">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2.5">
                          <p className="font-bold text-slate-900 text-xs">
                            {it.productName}
                          </p>
                          {it.sku && (
                            <p className="font-mono text-[10px] text-slate-400">
                              SKU: {it.sku}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono font-bold text-slate-800 text-xs">
                          {it.casesQuantity}
                        </td>
                        <td className="px-3 py-2.5 text-center text-xs font-medium text-slate-600">
                          Cases
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-slate-700 text-xs">
                          {money(it.pricePerCaseLkr)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-bold text-slate-900 text-xs">
                          {money(it.totalLkr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Totals Section */}
              <div className="mt-5 border-t border-slate-200 pt-4">
                <div className="flex justify-between gap-6">
                  {/* Left Remarks / Bank Details */}
                  <div className="flex-1 space-y-2.5">
                    {selectedOrder.remarks && (
                      <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-xs">
                        <p className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">
                          Order Remarks
                        </p>
                        <p className="mt-0.5 text-slate-600">{selectedOrder.remarks}</p>
                      </div>
                    )}
                    <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3 text-xs text-slate-700 space-y-1">
                      <div className="flex items-center justify-between border-b border-indigo-100 pb-1 mb-1">
                        <p className="font-black text-indigo-950 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                          <Landmark className="h-3.5 w-3.5 text-indigo-600" />
                          <span>Bank Transfer Details</span>
                        </p>
                        {bankDetails.branchCode && (
                          <span className="font-mono text-[10px] text-indigo-700 bg-indigo-100/70 px-1.5 py-0.5 rounded font-bold">
                            Code: {bankDetails.branchCode}
                          </span>
                        )}
                      </div>
                      <p className="font-bold text-slate-900">
                        {bankDetails.bankName} <span className="text-slate-400 font-normal">•</span> <span className="font-medium text-slate-600">{bankDetails.branch}</span>
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Account Name: <b className="text-slate-900 font-semibold">{bankDetails.accountName}</b>
                      </p>
                      <p className="text-[11px] text-slate-600">
                        Account Number: <b className="font-mono text-indigo-700 text-xs font-black tracking-wider">{bankDetails.accountNumber}</b>
                      </p>
                    </div>
                  </div>

                  {/* Right Totals Breakdown */}
                  <div className="w-72 space-y-1 text-xs">
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500 font-medium">Grand Total (Subtotal)</span>
                      <span className="font-mono font-bold text-slate-900">{money(selectedOrder.totalAmountLkr)}</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500 font-medium">Discount</span>
                      <span className="font-mono font-bold text-slate-700">LKR 0.00</span>
                    </div>
                    <div className="flex justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500 font-medium">Tax</span>
                      <span className="font-mono font-bold text-slate-700">LKR 0.00</span>
                    </div>
                    <div className="flex justify-between py-1.5 border-b-2 border-slate-900 text-sm">
                      <span className="font-black text-slate-900">Net Total</span>
                      <span className="font-mono font-black text-indigo-700">{money(selectedOrder.totalAmountLkr)}</span>
                    </div>
                    <div className="flex justify-between py-1.5 bg-slate-50 px-3 rounded-lg border border-slate-200 text-xs mt-1">
                      <span className="font-black text-slate-800">Total Cases</span>
                      <span className="font-mono font-bold text-slate-900">{selectedOrder.casesCount} Cases</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="mt-8 border-t border-slate-200 pt-4 text-center">
              <p className="text-xs font-bold text-slate-700">
                Thank you for your business!
              </p>
              <p className="mt-0.5 text-[10px] text-slate-400">
                This is an official computer-generated invoice from RepRoutes Operations • Issued on {selectedOrder.date}
              </p>
            </div>
          </div>
        </div>
      )}
    </ManagerLayout>
  );
};

const Field: React.FC<{ label: string; children: React.ReactNode }> = ({
  label,
  children,
}) => (
  <label className="block">
    <span className="mb-1 block text-xs font-bold uppercase text-slate-300">
      {label}
    </span>
    {children}
  </label>
);
