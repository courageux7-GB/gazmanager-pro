"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { formatCurrency, formatDateTime } from "./format";

export function downloadCsv(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number>>
) {
  const escapeCell = (value: string | number) => {
    const str = String(value ?? "");
    if (str.includes(";") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCell).join(";"),
    ...rows.map((row) => row.map(escapeCell).join(";")),
  ];

  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

interface PdfExportOptions {
  title: string;
  subtitle?: string;
  filename: string;
  headers: string[];
  rows: Array<Array<string | number>>;
  footerRow?: Array<string | number>;
  orientation?: "portrait" | "landscape";
  accentColor?: [number, number, number];
}

export function downloadPdf({
  title,
  subtitle,
  filename,
  headers,
  rows,
  footerRow,
  orientation = "portrait",
  accentColor = [29, 78, 216],
}: PdfExportOptions) {
  const doc = new jsPDF({ orientation, unit: "pt", format: "a4" });
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.setTextColor(accentColor[0], accentColor[1], accentColor[2]);
  doc.text(title, 40, 44);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(100, 116, 139);
  const generatedLabel = `GazManager Pro  |  Généré le ${formatDateTime(new Date())}`;
  doc.text(subtitle ? `${subtitle}  —  ${generatedLabel}` : generatedLabel, 40, 62);

  doc.setDrawColor(accentColor[0], accentColor[1], accentColor[2]);
  doc.setLineWidth(1.2);
  doc.line(40, 72, pageWidth - 40, 72);

  autoTable(doc, {
    startY: 86,
    head: [headers],
    body: rows,
    foot: footerRow ? [footerRow] : undefined,
    theme: "striped",
    styles: { fontSize: 9, cellPadding: 6, textColor: [30, 41, 59] },
    headStyles: { fillColor: accentColor, textColor: [255, 255, 255], fontStyle: "bold" },
    footStyles: { fillColor: [226, 232, 240], textColor: [15, 23, 42], fontStyle: "bold" },
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(8.5);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `GazManager Pro - Page ${data.pageNumber} / ${pageCount}`,
        pageWidth / 2,
        doc.internal.pageSize.getHeight() - 22,
        { align: "center" }
      );
    },
  });

  doc.save(filename);
}

/**
 * Reçu client imprimable / PDF (format ticket A5 portrait)
 */
export function downloadReceiptPdf(receipt: {
  receiptNumber: string;
  date: string;
  shopName: string;
  sellerName: string;
  customerName?: string | null;
  itemLabel: string;
  typeLabel: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}) {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a5" });
  const w = doc.internal.pageSize.getWidth();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, w, 72, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(255, 255, 255);
  doc.text("GAZMANAGER PRO", 30, 34);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`Reçu de vente officiel — ${receipt.shopName}`, 30, 52);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont("helvetica", "bold");
  doc.text(`N° Reçu : ${receipt.receiptNumber}`, 30, 100);
  doc.setFont("helvetica", "normal");
  doc.text(`Date : ${formatDateTime(receipt.date)}`, 30, 118);
  doc.text(`Client : ${receipt.customerName || "Client comptoir"}`, 30, 136);
  doc.text(`Vendeur : ${receipt.sellerName}`, 30, 154);

  autoTable(doc, {
    startY: 174,
    margin: { left: 30, right: 30 },
    head: [["Désignation", "Type", "Qté", "P.U.", "Total"]],
    body: [
      [
        receipt.itemLabel,
        receipt.typeLabel,
        receipt.quantity,
        formatCurrency(receipt.unitPrice),
        formatCurrency(receipt.totalPrice),
      ],
    ],
    foot: [["", "", "", "NET À PAYER", formatCurrency(receipt.totalPrice)]],
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 6 },
    headStyles: { fillColor: [29, 78, 216], textColor: [255, 255, 255] },
    footStyles: { fillColor: [241, 245, 249], textColor: [15, 23, 42], fontStyle: "bold" },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 280;
  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("Merci pour votre confiance ! Conservez ce reçu comme justificatif.", w / 2, finalY + 34, {
    align: "center",
  });

  doc.save(`recu_${receipt.receiptNumber}.pdf`);
}

/**
 * Rapport Journalier complet PDF depuis le Tableau de bord
 */
export function downloadDailyReportPdf(report: {
  shopLabel: string;
  dateLabel: string;
  gasSalesTotal: number;
  accessorySalesTotal: number;
  expensesTotal: number;
  netBalance: number;
  gasSalesRows: Array<Array<string | number>>;
  accessorySalesRows: Array<Array<string | number>>;
  expenseRows: Array<Array<string | number>>;
  stockRows: Array<Array<string | number>>;
}) {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const w = doc.internal.pageSize.getWidth();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(29, 78, 216);
  doc.text("Rapport Journalier Financier & Stocks", 40, 44);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(`Périmètre : ${report.shopLabel}  |  Date : ${report.dateLabel}`, 40, 62);

  // Synthèse financière
  autoTable(doc, {
    startY: 78,
    head: [["CA Gaz", "CA Accessoires", "CA Total", "Dépenses", "Résultat Net (CA - Dép.)"]],
    body: [
      [
        formatCurrency(report.gasSalesTotal),
        formatCurrency(report.accessorySalesTotal),
        formatCurrency(report.gasSalesTotal + report.accessorySalesTotal),
        formatCurrency(report.expensesTotal),
        formatCurrency(report.netBalance),
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontSize: 9 },
    styles: { fontSize: 9.5, fontStyle: "bold", halign: "center", cellPadding: 8 },
  });

  const getY = () =>
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150) + 22;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text("1. Ventes de Gaz du jour", 40, getY());
  autoTable(doc, {
    startY: getY() + 8,
    head: [["Reçu", "Boutique", "Produit", "Type", "Qté", "Montant"]],
    body: report.gasSalesRows.length > 0 ? report.gasSalesRows : [["-", "-", "Aucune vente de gaz aujourd'hui", "-", "-", "-"]],
    theme: "striped",
    styles: { fontSize: 8.5, cellPadding: 5 },
    headStyles: { fillColor: [29, 78, 216] },
  });

  doc.text("2. Ventes d'Accessoires du jour", 40, getY());
  autoTable(doc, {
    startY: getY() + 8,
    head: [["Reçu", "Boutique", "Accessoire", "Qté", "Montant"]],
    body: report.accessorySalesRows.length > 0 ? report.accessorySalesRows : [["-", "-", "Aucune vente d'accessoire aujourd'hui", "-", "-"]],
    theme: "striped",
    styles: { fontSize: 8.5, cellPadding: 5 },
    headStyles: { fillColor: [5, 150, 105] },
  });

  doc.text("3. Dépenses du jour", 40, getY());
  autoTable(doc, {
    startY: getY() + 8,
    head: [["Boutique", "Catégorie", "Description", "Montant"]],
    body: report.expenseRows.length > 0 ? report.expenseRows : [["-", "-", "Aucune dépense aujourd'hui", "-"]],
    theme: "striped",
    styles: { fontSize: 8.5, cellPadding: 5 },
    headStyles: { fillColor: [220, 38, 38] },
  });

  doc.text("4. État actuel des Stocks de Gaz", 40, getY());
  autoTable(doc, {
    startY: getY() + 8,
    head: [["Boutique", "Marque & Format", "Pleines", "Vides", "Seuil", "État"]],
    body: report.stockRows.length > 0 ? report.stockRows : [["-", "-", "-", "-", "-", "-"]],
    theme: "striped",
    styles: { fontSize: 8.5, cellPadding: 5 },
    headStyles: { fillColor: [3, 105, 161] },
    didDrawPage: (data) => {
      doc.setFontSize(8.5);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `GazManager Pro — Page ${data.pageNumber} / ${doc.getNumberOfPages()}`,
        w / 2,
        doc.internal.pageSize.getHeight() - 20,
        { align: "center" }
      );
    },
  });

  doc.save(`rapport_journalier_${new Date().toISOString().slice(0, 10)}.pdf`);
}

/**
 * Fiche d'Audit Physique Individuelle (Portrait)
 */
export function downloadSingleAuditPdf(audit: {
  id: number;
  date: string;
  shopName: string;
  brandName: string;
  formatLabel: string;
  auditorName: string;
  theoreticalFull: number;
  physicalFull: number;
  fullDiscrepancy: number;
  theoreticalEmpty: number;
  physicalEmpty: number;
  emptyDiscrepancy: number;
  notes?: string | null;
}) {
  const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
  const w = doc.internal.pageSize.getWidth();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(29, 78, 216);
  doc.text(`Fiche d'Audit Physique #${audit.id}`, 40, 48);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Date : ${formatDateTime(audit.date)}`, 40, 72);
  doc.text(`Boutique : ${audit.shopName}`, 40, 88);
  doc.text(`Produit contrôlé : ${audit.brandName} — ${audit.formatLabel}`, 40, 104);
  doc.text(`Superviseur : ${audit.auditorName}`, 40, 120);

  autoTable(doc, {
    startY: 142,
    head: [["Type de bouteille", "Stock Théorique", "Comptage Physique", "Écart Constaté", "Statut"]],
    body: [
      [
        "Bouteilles Pleines",
        audit.theoreticalFull,
        audit.physicalFull,
        audit.fullDiscrepancy > 0 ? `+${audit.fullDiscrepancy}` : audit.fullDiscrepancy,
        audit.fullDiscrepancy === 0 ? "Conforme" : "Écart détecté",
      ],
      [
        "Bouteilles Vides",
        audit.theoreticalEmpty,
        audit.physicalEmpty,
        audit.emptyDiscrepancy > 0 ? `+${audit.emptyDiscrepancy}` : audit.emptyDiscrepancy,
        audit.emptyDiscrepancy === 0 ? "Conforme" : "Écart détecté",
      ],
    ],
    theme: "grid",
    headStyles: { fillColor: [29, 78, 216], textColor: [255, 255, 255] },
    styles: { fontSize: 10, cellPadding: 8, halign: "center" },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 260;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10.5);
  doc.setTextColor(15, 23, 42);
  doc.text("Observations terrain :", 40, finalY + 28);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text(audit.notes || "Aucune observation particulière.", 40, finalY + 46, { maxWidth: w - 80 });

  doc.setFontSize(9);
  doc.setTextColor(100, 116, 139);
  doc.text("Signature Superviseur : ________________________", 40, finalY + 120);
  doc.text("Visa Direction : ________________________", w - 240, finalY + 120);

  doc.save(`audit_physique_${audit.id}_${new Date().toISOString().slice(0, 10)}.pdf`);
}
