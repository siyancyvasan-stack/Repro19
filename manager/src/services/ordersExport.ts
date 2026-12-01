import type { Order } from '../types';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

export type OrderExportFormat = 'csv' | 'xlsx' | 'pdf';

const fileDate = () => new Date().toISOString().slice(0, 10);

const saveBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = 'none';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2_000);
};

const csvCell = (value: string | number) => {
  const raw = String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
};

const exportCsv = (orders: Order[]) => {
  const headers = ['Order ID', 'Date', 'Time', 'Agent', 'Shop', 'Payment', 'Cases', 'Total LKR', 'Status'];
  const rows = orders.map((order) => [order.id, order.date, order.time, order.agentName, order.shopName, order.paymentTerm, order.casesCount, order.totalAmountLkr, order.status]);
  const content = `\uFEFF${[headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
  saveBlob(new Blob([content], { type: 'text/csv;charset=utf-8' }), `Reproutes_Orders_${fileDate()}.csv`);
};

const exportExcel = (orders: Order[]) => {
  const headers = ['Order ID', 'Date', 'Time', 'Agent', 'Shop', 'Payment', 'Cases', 'Total LKR', 'Status'];
  const rows = orders.map((order) => [order.id, order.date, order.time, order.agentName, order.shopName, order.paymentTerm, order.casesCount, order.totalAmountLkr, order.status]);
  const cell = (value: string | number) => `<td>${String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')}</td>`;
  const html = `<table><thead><tr>${headers.map((header) => `<th>${header}</th>`).join('')}</tr></thead><tbody>${rows.map((row) => `<tr>${row.map(cell).join('')}</tr>`).join('')}</tbody></table>`;
  saveBlob(new Blob([`<html><meta charset="utf-8"><body>${html}</body></html>`], { type: 'application/vnd.ms-excel' }), `Reproutes_Orders_${fileDate()}.xls`);
};

const pdfText = (value: string) => value
  .normalize('NFKD')
  .replace(/[^\x20-\x7E]/g, '?')
  .replaceAll('\\', '\\\\')
  .replaceAll('(', '\\(')
  .replaceAll(')', '\\)');

const buildTextPdf = (lines: string[]) => {
  const perPage = 44;
  const pages = Array.from({ length: Math.max(1, Math.ceil(lines.length / perPage)) }, (_, index) => lines.slice(index * perPage, (index + 1) * perPage));
  const objects: string[] = [];
  const add = (content: string) => { objects.push(content); return objects.length; };
  const catalogId = add('');
  const pagesId = add('');
  const fontId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  const pageIds = pages.map((pageLines, pageIndex) => {
    const commands = [
      'BT', '/F1 11 Tf', '48 550 Td',
      ...pageLines.flatMap((line, lineIndex) => [lineIndex ? '0 -12 Td' : '', `(${pdfText(line)}) Tj`]).filter(Boolean),
      '0 -16 Td', `/F1 9 Tf`, `(Page ${pageIndex + 1} of ${pages.length}) Tj`, 'ET',
    ].join('\n');
    const contentId = add(`<< /Length ${new TextEncoder().encode(commands).length} >>\nstream\n${commands}\nendstream`);
    return add(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 842 595] /Resources << /Font << /F1 ${fontId} 0 R >> >> /Contents ${contentId} 0 R >>`);
  });
  objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => { offsets.push(new TextEncoder().encode(pdf).length); pdf += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = new TextEncoder().encode(pdf).length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n `).join('\n')}\ntrailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
};

export const downloadCsvData = (filename: string, headers: string[], rows: Array<Array<string | number>>) => {
  const content = `\uFEFF${[headers, ...rows].map((row) => row.map(csvCell).join(',')).join('\r\n')}\r\n`;
  saveBlob(new Blob([content], { type: 'text/csv;charset=utf-8' }), filename);
};

export const downloadPdfLines = (filename: string, lines: string[]) => saveBlob(buildTextPdf(lines), filename);

const buildPdf = (orders: Order[]) => buildTextPdf([
    'Reproutes - Orders Report',
    `Generated: ${new Date().toLocaleString()}`,
    `Total orders: ${orders.length}`,
    '',
    ...orders.flatMap((order) => [
      `${order.id} | ${order.date} ${order.time} | ${order.status}`,
      `${order.shopName} | ${order.agentName} | ${order.paymentTerm}`,
      `Cases: ${order.casesCount} | Total: LKR ${order.totalAmountLkr.toLocaleString()}`,
      '',
    ]),
  ]);

export const downloadOrders = (orders: Order[], format: OrderExportFormat) => {
  if (!orders.length) throw new Error('No orders are available for the selected filters.');
  if (format === 'csv') exportCsv(orders);
  else if (format === 'xlsx') exportExcel(orders);
  else saveBlob(buildPdf(orders), `Reproutes_Orders_${fileDate()}.pdf`);
};

export const downloadOrderInvoice = async (order: Order) => {
  const existingArea = document.getElementById('order-invoice-print-area');
  if (existingArea) {
    try {
      const canvas = await html2canvas(existingArea, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        logging: false,
        backgroundColor: '#ffffff',
      });
      const imgWidth = 210;
      const pageHeight = 297;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, imgWidth, Math.min(imgHeight, pageHeight));
      pdf.save(`Reproutes-Invoice-${order.id.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
      return;
    } catch {
      // Fallback below
    }
  }

  try {
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(18);
    pdf.text('RepRoutes (Pvt) Ltd', 15, 20);
    pdf.setFontSize(10);
    pdf.setFont('helvetica', 'normal');
    pdf.text('No. 45, Galle Road, Colombo 03, Sri Lanka', 15, 26);
    pdf.text('Phone: +94 11 234 5678 | Email: billing@reproutes.com', 15, 31);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(14);
    pdf.text('ORDER INVOICE', 140, 20);
    pdf.setFontSize(10);
    pdf.setFont('helvetica', 'normal');
    pdf.text(`Invoice #: ${order.id.slice(-8).toUpperCase()}`, 140, 26);
    pdf.text(`Date: ${order.date} ${order.time}`, 140, 31);
    pdf.text(`Status: ${order.status}`, 140, 36);

    pdf.setDrawColor(200, 200, 200);
    pdf.line(15, 42, 195, 42);

    pdf.setFont('helvetica', 'bold');
    pdf.text('Billed To (Retailer):', 15, 50);
    pdf.setFont('helvetica', 'normal');
    pdf.text(order.shopName, 15, 56);
    pdf.text(order.shopAddress || 'No address specified', 15, 62);
    pdf.text(`Sales Agent: ${order.agentName}`, 15, 68);
    pdf.text(`Payment Term: ${order.paymentTerm}`, 15, 74);

    let y = 85;
    pdf.setFillColor(245, 247, 250);
    pdf.rect(15, y, 180, 8, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.text('#', 18, y + 5.5);
    pdf.text('Product Description', 28, y + 5.5);
    pdf.text('Qty (Cases)', 115, y + 5.5);
    pdf.text('Unit Price', 145, y + 5.5);
    pdf.text('Total (LKR)', 175, y + 5.5);

    y += 10;
    pdf.setFont('helvetica', 'normal');
    order.items.forEach((item, idx) => {
      pdf.text(String(idx + 1), 18, y + 5);
      pdf.text(item.productName.slice(0, 35), 28, y + 5);
      pdf.text(String(item.casesQuantity), 120, y + 5);
      pdf.text(Number(item.pricePerCaseLkr).toLocaleString(), 145, y + 5);
      pdf.text(Number(item.totalLkr).toLocaleString(), 175, y + 5);
      y += 8;
    });

    pdf.line(15, y + 2, 195, y + 2);
    y += 8;
    pdf.setFont('helvetica', 'bold');
    pdf.text(`Total Cases: ${order.casesCount}`, 115, y + 4);
    pdf.text(`Grand Total: LKR ${Number(order.totalAmountLkr).toLocaleString()}`, 145, y + 4);

    y += 16;
    pdf.setFillColor(248, 250, 252);
    pdf.roundedRect(15, y, 180, 24, 2, 2, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.text('Bank Transfer Details:', 20, y + 6);
    pdf.setFont('helvetica', 'normal');
    pdf.text('Commercial Bank of Ceylon • Colombo Fort Branch', 20, y + 12);
    pdf.text('Account Name: RepRoutes (Pvt) Ltd • Account Number: 1000 2489 3920', 20, y + 18);

    pdf.save(`Reproutes-Invoice-${order.id.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
  } catch {
    const lines = [
      'Reproutes - Order Invoice',
      `Order: ${order.id}`,
      `Date: ${order.date} ${order.time}`,
      `Status: ${order.status}`,
      '',
      `Shop: ${order.shopName}`,
      `Address: ${order.shopAddress}`,
      `Booked by: ${order.agentName}`,
      `Payment terms: ${order.paymentTerm}`,
      '',
      'ORDER LINE ITEMS',
      '------------------------------------------------------------',
      ...order.items.flatMap((item) => [
        `${item.productName} (${item.sku || 'No SKU'})`,
        `${item.casesQuantity} cases x LKR ${item.pricePerCaseLkr.toLocaleString()} = LKR ${item.totalLkr.toLocaleString()}`,
      ]),
      '------------------------------------------------------------',
      `Total cases: ${order.casesCount}`,
      `TOTAL: LKR ${order.totalAmountLkr.toLocaleString()}`,
      ...(order.remarks ? ['', `Remarks: ${order.remarks}`] : []),
    ];
    saveBlob(buildTextPdf(lines), `Reproutes_Invoice_${order.id.replace(/[^a-z0-9_-]/gi, '_')}.pdf`);
  }
};
