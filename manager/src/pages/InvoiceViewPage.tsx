import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Landmark,
  Loader2,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Printer,
  Receipt,
  User,
  X,
} from "lucide-react";
import { invoiceApi } from "../services/invoiceApi";
import { BrandLogo } from "../components/common/BrandLogo";
import logoSrc from "../assets/logo.png";
import html2canvas from "html2canvas";
import { jsPDF } from "jspdf";

type InvoiceItem = {
  id: string;
  orderId: string;
  productId: string;
  cases: number;
  unitPrice: number | string;
  totalAmount: number | string;
  product?: {
    id: string;
    name: string;
    sku?: string;
    unitType?: string;
    pricePerCaseLkr?: number | string;
    description?: string | null;
  };
};

type PaymentRecord = {
  id: string;
  amountLkr: number | string;
  method: string;
  reference?: string | null;
  paidAt: string;
};

type InvoiceData = {
  id: string;
  tenantId: string;
  invoiceNumber: string;
  orderId: string;
  shopId: string;
  salespersonId: string;
  subtotalLkr: number | string;
  taxLkr: number | string;
  totalLkr: number | string;
  paidLkr: number | string;
  status: string;
  issuedAt: string;
  dueAt: string;
  order?: {
    id: string;
    shopName?: string;
    shopAddress?: string;
    createdAt?: string;
    paymentTerm?: string;
    remarks?: string | null;
    items?: InvoiceItem[];
  };
  salesperson?: {
    id: string;
    name: string;
    phone?: string;
    email?: string;
  };
  shop?: {
    id: string;
    name: string;
    ownerName?: string;
    address?: string;
    city?: string;
    district?: string;
    phone?: string;
    whatsappNumber?: string;
    email?: string;
  };
  payments?: PaymentRecord[];
  companySettings?: {
    companyName?: string;
    companyAddress?: string;
    companyPhone?: string;
    companyWhatsapp?: string;
    companyEmail?: string;
  };
  bankDetails?: {
    bankName?: string;
    accountName?: string;
    accountNumber?: string;
    branch?: string;
    branchCode?: string;
  };
  company?: {
    id: string;
    name: string;
    slug?: string;
  };
};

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

const statusTone: Record<string, string> = {
  PAID: "border-emerald-300 bg-emerald-50 text-emerald-800",
  PENDING: "border-amber-300 bg-amber-50 text-amber-800",
  PARTIAL: "border-blue-300 bg-blue-50 text-blue-800",
  OVERDUE: "border-rose-300 bg-rose-50 text-rose-800",
};

export const InvoiceViewPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [data, setData] = useState<InvoiceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pdfDownloading, setPdfDownloading] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    setError(null);
    invoiceApi
      .get(id)
      .then((res) => {
        setData(res);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Failed to load invoice");
      })
      .finally(() => setLoading(false));
  }, [id]);

  const handleDownloadPdf = async () => {
    const printArea = document.getElementById("invoice-print-area");
    if (!printArea) return;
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

      pdf.save(`invoice-${formatInvoiceId(data?.id)}.pdf`);
    } catch (err) {
      console.error("PDF generation failed:", err);
      window.print();
    } finally {
      setPdfDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-100 text-slate-700">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
          <p className="text-sm font-bold">Loading invoice document…</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen grid place-items-center bg-slate-100 p-4">
        <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl text-center">
          <FileText className="mx-auto h-12 w-12 text-slate-400" />
          <h2 className="mt-3 text-lg font-black text-slate-900">
            Invoice Not Found
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            {error || "The requested invoice could not be located or may have been deleted."}
          </p>
          <button
            onClick={() => navigate("/invoices")}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to Invoices
          </button>
        </div>
      </div>
    );
  }

  const items = data.order?.items || [];
  const subtotal = Number(data.subtotalLkr || data.totalLkr || 0);
  const tax = Number(data.taxLkr || 0);
  const total = Number(data.totalLkr || 0);
  const paid = Number(data.paidLkr || 0);
  const balance = Math.max(0, total - paid);

  // Retailer details
  const retailerName = data.shop?.name || data.order?.shopName || "Retail Customer";
  const retailerAddress = data.shop?.address
    ? `${data.shop.address}${data.shop.city ? ", " + data.shop.city : ""}${data.shop.district ? ", " + data.shop.district : ""}`
    : data.order?.shopAddress || "No Address Provided";
  const retailerPhone = data.shop?.phone || "—";
  const retailerWhatsapp = data.shop?.whatsappNumber || data.shop?.phone || "—";
  const retailerEmail = data.shop?.email || "—";

  const bankName = data.bankDetails?.bankName || "Commercial Bank of Ceylon";
  const bankAccountName = data.bankDetails?.accountName || "RepRoutes (Pvt) Ltd";
  const bankAccountNumber = data.bankDetails?.accountNumber || "1000 2489 3920";
  const bankBranch = data.bankDetails?.branch || "Colombo Fort Branch";
  const bankBranchCode = data.bankDetails?.branchCode || "";

  return (
    <div className="invoice-page-wrapper min-h-screen bg-slate-200/70 py-6 sm:py-10 px-2 sm:px-4">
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
            width: 100% !important;
            height: auto !important;
          }
          .no-print {
            display: none !important;
          }
          .invoice-page-wrapper {
            background: transparent !important;
            padding: 0 !important;
            margin: 0 !important;
            min-height: auto !important;
          }
          .print-container {
            border: none !important;
            box-shadow: none !important;
            outline: none !important;
            margin: 0 !important;
            padding: 0 !important;
            width: 100% !important;
            max-width: 100% !important;
            min-height: auto !important;
            border-radius: 0 !important;
          }
          .print-grid-2 {
            display: grid !important;
            grid-template-columns: 1fr 1fr !important;
            gap: 1.25rem !important;
          }
          .print-text-right {
            text-align: right !important;
          }
          .print-flex-row {
            display: flex !important;
            flex-direction: row !important;
            justify-content: space-between !important;
          }
          .no-break {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
          table, tr, td, th, tbody, thead {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }
        }
      `}</style>

      {/* Top Action Bar (no-print) */}
      <div className="no-print mx-auto max-w-[210mm] mb-5 flex flex-wrap items-center justify-between gap-3 bg-white px-5 py-3 rounded-2xl border border-slate-200 shadow-sm">
        <button
          type="button"
          onClick={() => {
            if (window.history.length > 1) {
              window.close();
            } else {
              navigate("/invoices");
            }
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-block font-mono text-[11px] font-bold text-slate-400 bg-slate-100 px-2.5 py-1 rounded-lg">
            A4 Standard (210 × 297 mm)
          </span>
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={pdfDownloading}
            className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-1.5 text-xs font-extrabold text-indigo-700 shadow-xs transition hover:bg-indigo-100 disabled:opacity-50"
          >
            {pdfDownloading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>{pdfDownloading ? "Generating PDF…" : "Download PDF"}</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-1.5 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>Print Invoice</span>
          </button>
        </div>
      </div>

      {/* Main A4 Document Sheet */}
      <div
        id="invoice-print-area"
        className="print-container mx-auto w-full max-w-[210mm] rounded-xl border border-slate-200 bg-white p-6 sm:p-10 shadow-2xl ring-1 ring-slate-900/5 flex flex-col justify-between"
      >
        {/* Header Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 print-grid-2 gap-6 border-b border-slate-200 pb-6">
          {/* Header Left (Two Sections: Company info + Retailer info) */}
          <div className="space-y-4">
            {/* Section 1: Company Info */}
            <div>
              <div className="flex items-center gap-3">
                <img
                  src={logoSrc}
                  alt="Reproutes"
                  className="h-16 w-auto object-contain drop-shadow-xs"
                />
              </div>
              <h2 className="mt-2 text-base font-black text-slate-900 tracking-tight">
                {data.companySettings?.companyName || data.company?.name || "RepRoutes (Pvt) Ltd"}
              </h2>
              <div className="mt-1.5 space-y-1 text-xs text-slate-600">
                <div className="flex items-start gap-2">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400 mt-0.5" />
                  <span>{data.companySettings?.companyAddress || "No. 45, Galle Road, Colombo 03, Sri Lanka"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>{data.companySettings?.companyPhone || "+94 11 234 5678"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>{data.companySettings?.companyWhatsapp || "+94 77 123 4567"}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>{data.companySettings?.companyEmail || "billing@reproutes.com"}</span>
                </div>
              </div>
            </div>

            {/* Section 2: Retailer Info */}
            <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 sm:p-4">
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                Billed To (Retailer)
              </p>
              <h3 className="mt-1 text-sm font-black text-slate-950">
                {retailerName}
              </h3>
              <div className="mt-1.5 space-y-1 text-xs text-slate-600">
                <div className="flex items-start gap-2">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400 mt-0.5" />
                  <span>{retailerAddress}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>Phone: {retailerPhone}</span>
                </div>
                <div className="flex items-center gap-2">
                  <MessageSquare className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                  <span>WhatsApp: {retailerWhatsapp}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>Email: {retailerEmail}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Header Right: Document Name & Invoice Meta */}
          <div className="flex flex-col justify-between sm:text-right print-text-right">
            <div>
              <span
                className={`inline-flex rounded-full border px-3 py-1 font-mono text-xs font-black uppercase tracking-wider ${
                  statusTone[data.status] || "border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                {data.status}
              </span>
              <h1 className="mt-1.5 text-base sm:text-lg font-black text-slate-900 tracking-tight">
                Invoice #{formatInvoiceId(data.id)}
              </h1>
              <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                Ref: {data.invoiceNumber} • Order #{formatInvoiceId(data.orderId)}
              </p>
            </div>

            <div className="mt-4 sm:mt-6 space-y-1.5 rounded-xl border border-slate-100 bg-slate-50/50 p-3 sm:p-4 text-xs">
              <div className="flex justify-between sm:justify-end print:justify-end sm:gap-4 print:gap-4">
                <span className="font-extrabold uppercase text-[10px] text-slate-400">
                  Invoice Date:
                </span>
                <span className="font-bold text-slate-800">
                  {data.issuedAt ? new Date(data.issuedAt).toLocaleDateString() : "—"}
                </span>
              </div>
              <div className="flex justify-between sm:justify-end print:justify-end sm:gap-4 print:gap-4">
                <span className="font-extrabold uppercase text-[10px] text-slate-400">
                  Due Date:
                </span>
                <span className="font-bold text-slate-800">
                  {data.dueAt ? new Date(data.dueAt).toLocaleDateString() : "—"}
                </span>
              </div>
              <div className="flex justify-between sm:justify-end print:justify-end sm:gap-4 print:gap-4">
                <span className="font-extrabold uppercase text-[10px] text-slate-400">
                  Sales Person:
                </span>
                <span className="font-bold text-indigo-700">
                  {data.salesperson?.name || "Unassigned"}
                </span>
              </div>
              {data.order?.paymentTerm && (
                <div className="flex justify-between sm:justify-end print:justify-end sm:gap-4 print:gap-4 border-t border-slate-200/60 pt-1.5">
                  <span className="font-extrabold uppercase text-[10px] text-slate-400">
                    Payment Terms:
                  </span>
                  <span className="font-bold text-slate-700">
                    {data.order.paymentTerm}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Body: Order Items Table */}
        <div className="mt-6 no-break">
          <div className="overflow-x-visible">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b-2 border-slate-900 bg-slate-50/80 text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-slate-700">
                  <th className="px-3 py-2 text-center w-10">#</th>
                  <th className="px-3 py-2">Description</th>
                  <th className="px-3 py-2 text-center w-16">Qty</th>
                  <th className="px-3 py-2 text-center w-24">Unit of Measure</th>
                  <th className="px-3 py-2 text-right w-28">Unit Price</th>
                  <th className="px-3 py-2 text-right w-32">Net Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-xs text-slate-500">
                      No line items found for this invoice.
                    </td>
                  </tr>
                ) : (
                  items.map((item, idx) => {
                    const lineTotal = Number(
                      item.totalAmount || Number(item.cases) * Number(item.unitPrice),
                    );
                    const unitLabel = item.product?.unitType || "Cases";
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/50 transition">
                        <td className="px-3 py-2 font-mono text-xs text-slate-400 text-center">
                          {idx + 1}
                        </td>
                        <td className="px-3 py-2">
                          <p className="font-bold text-slate-900">
                            {item.product?.name || "Product Item"}
                          </p>
                          {item.product?.sku && (
                            <p className="font-mono text-[10px] text-slate-400">
                              SKU: {item.product.sku}
                            </p>
                          )}
                        </td>
                        <td className="px-3 py-2 text-center font-mono font-bold text-slate-800">
                          {item.cases}
                        </td>
                        <td className="px-3 py-2 text-center text-xs font-medium text-slate-600">
                          {unitLabel}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-slate-700">
                          {money(item.unitPrice)}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-bold text-slate-900">
                          {money(lineTotal)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Totals Section */}
        <div className="mt-5 border-t border-slate-200 pt-4 no-break">
          <div className="flex flex-col sm:flex-row print-flex-row justify-between gap-6">
            {/* Left Remarks / Note & Bank Details */}
            <div className="flex-1 space-y-2.5">
              {data.order?.remarks && (
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-xs">
                  <p className="font-bold text-slate-700 uppercase tracking-wider text-[10px]">
                    Order Remarks
                  </p>
                  <p className="mt-0.5 text-slate-600">{data.order.remarks}</p>
                </div>
              )}
              <div className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-3 text-xs text-slate-700 space-y-1">
                <div className="flex items-center justify-between border-b border-indigo-100 pb-1 mb-1">
                  <p className="font-black text-indigo-950 uppercase tracking-wider text-[10px] flex items-center gap-1.5">
                    <Landmark className="h-3.5 w-3.5 text-indigo-600" />
                    <span>Bank Transfer Details</span>
                  </p>
                  {bankBranchCode && (
                    <span className="font-mono text-[10px] text-indigo-700 bg-indigo-100/70 px-1.5 py-0.5 rounded font-bold">
                      Code: {bankBranchCode}
                    </span>
                  )}
                </div>
                <p className="font-bold text-slate-900">
                  {bankName} <span className="text-slate-400 font-normal">•</span> <span className="font-medium text-slate-600">{bankBranch}</span>
                </p>
                <p className="text-[11px] text-slate-600">
                  Account Name: <b className="text-slate-900 font-semibold">{bankAccountName}</b>
                </p>
                <p className="text-[11px] text-slate-600">
                  Account Number: <b className="font-mono text-indigo-700 text-xs font-black tracking-wider">{bankAccountNumber}</b>
                </p>
              </div>
            </div>

            {/* Right Totals Breakdown */}
            <div className="w-full sm:w-72 space-y-1 text-xs">
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Grand Total (Subtotal)</span>
                <span className="font-mono font-bold text-slate-900">{money(subtotal)}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Discount</span>
                <span className="font-mono font-bold text-slate-700">LKR 0.00</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Adjustment</span>
                <span className="font-mono font-bold text-slate-700">LKR 0.00</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100">
                <span className="text-slate-500 font-medium">Tax</span>
                <span className="font-mono font-bold text-slate-700">{money(tax)}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b-2 border-slate-900 text-sm">
                <span className="font-black text-slate-900">Net Total</span>
                <span className="font-mono font-black text-indigo-700">{money(total)}</span>
              </div>
              <div className="flex justify-between py-1 text-xs">
                <span className="text-emerald-700 font-bold">Total Paid</span>
                <span className="font-mono font-bold text-emerald-700">{money(paid)}</span>
              </div>
              <div className="flex justify-between py-1.5 bg-slate-50 px-3 rounded-lg border border-slate-200 text-xs">
                <span className="font-black text-rose-700">Balance Due</span>
                <span className="font-mono font-black text-rose-700">{money(balance)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Related Payments Section */}
        <div className="mt-5 border-t border-slate-200 pt-4 no-break">
          <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 flex items-center gap-2">
            <Receipt className="h-3.5 w-3.5 text-emerald-600" />
            <span>Related Payments</span>
          </h4>

          {data.payments && data.payments.length > 0 ? (
            <div className="mt-2.5 overflow-x-visible">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[10px] font-black uppercase tracking-wider text-slate-500">
                    <th className="px-3 py-1.5 text-left">Date & Time</th>
                    <th className="px-3 py-1.5 text-left">Method</th>
                    <th className="px-3 py-1.5 text-left">Reference</th>
                    <th className="px-3 py-1.5 text-right">Amount Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.payments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/50">
                      <td className="px-3 py-1.5 font-medium text-slate-700">
                        {new Date(p.paidAt).toLocaleString()}
                      </td>
                      <td className="px-3 py-1.5 font-bold text-slate-900">
                        {p.method.replaceAll("_", " ")}
                      </td>
                      <td className="px-3 py-1.5 font-mono text-slate-500">
                        {p.reference || p.id.slice(-8).toUpperCase()}
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono font-bold text-emerald-700">
                        {money(p.amountLkr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="mt-1 text-xs text-slate-400 italic">
              No payments recorded yet for this invoice. Balance is pending.
            </p>
          )}
        </div>

        {/* Footer: Legal, computer-generated notice & copyright */}
        <div className="mt-6 border-t-2 border-slate-100 pt-4 text-center text-xs text-slate-500 space-y-0.5 no-break">
          <p className="font-semibold text-slate-700">
            This is a computer-generated invoice and does not require a physical signature.
          </p>
          <p className="text-[11px] text-slate-400">
            {data.companySettings?.companyName || data.company?.name || "RepRoutes (Pvt) Ltd"} • All Rights Reserved © {new Date().getFullYear()}
          </p>
        </div>
      </div>
    </div>
  );
};

export default InvoiceViewPage;
