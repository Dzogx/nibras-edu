import * as mupdf from "mupdf";

/** استخراج نص كل صفحات PDF (محرك MuPDF — أدق محرك عربي مفتوح) */
export function extractPdfPages(buffer: Buffer): string[] {
  const doc = mupdf.Document.openDocument(new Uint8Array(buffer), "application/pdf");
  const pages: string[] = [];
  const count = doc.countPages();
  for (let i = 0; i < count; i++) {
    const page = doc.loadPage(i);
    try {
      pages.push(page.toStructuredText("").asText());
    } finally {
      page.destroy();
    }
  }
  doc.destroy();
  return pages;
}
