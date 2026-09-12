declare module "pdfmake" {
  interface PdfPrinterInstance {
    createPdfKitDocument(docDefinition: unknown): {
      on(event: string, cb: (chunk: Buffer) => void): void;
      end(): void;
    };
  }
  interface PdfPrinterConstructor {
    new (fonts: Record<string, { normal?: string; bold?: string }>): PdfPrinterInstance;
  }
  const PdfPrinter: PdfPrinterConstructor;
  export default PdfPrinter;
}
