/**
 * md-to-docx — محوّل محدود (عناوين/جداول/نقاط/فقرات + **غامق**) لعرض تقارير عربية RTL.
 * التشغيل: npx tsx scripts/md-to-docx.ts <in.md> <out.docx> [عنوان]
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell,
  WidthType, BorderStyle, AlignmentType, HeadingLevel,
} from "docx";

const [inPath, outPath, docTitle] = process.argv.slice(2);
if (!inPath || !outPath) throw new Error("الاستعمال: md-to-docx <in.md> <out.docx>");
const OUT_PATH: string = outPath;
const md = readFileSync(resolve(process.cwd(), inPath), "utf-8");

function runs(line: string): TextRun[] {
  const parts = line.split(/\*\*(.+?)\*\*/g);
  return parts
    .filter((p) => p.length > 0)
    .map((p, i) => new TextRun({ text: p, rightToLeft: true, bold: i % 2 === 1 }));
}
const BORD = {
  top: { style: BorderStyle.SINGLE, size: 4, color: "888888" },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: "888888" },
  left: { style: BorderStyle.SINGLE, size: 4, color: "888888" },
  right: { style: BorderStyle.SINGLE, size: 4, color: "888888" },
  insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: "CCCCCC" },
  insideVertical: { style: BorderStyle.SINGLE, size: 2, color: "CCCCCC" },
};

const children: (Paragraph | Table)[] = [];
if (docTitle) {
  children.push(
    new Paragraph({ bidirectional: true, alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [new TextRun({ text: docTitle, rightToLeft: true, bold: true, size: 30, color: "14532D" })] }),
  );
}
const lines = md.split("\n");
let i = 0;
while (i < lines.length) {
  const line = lines[i]!;
  if (line.startsWith("|")) {
    const rows: string[][] = [];
    while (i < lines.length && lines[i]!.startsWith("|")) {
      const cells = lines[i]!.split("|").slice(1, -1).map((c) => c.trim());
      if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells);
      i++;
    }
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: BORD,
        rows: rows.map(
          (r, ri) =>
            new TableRow({
              children: r.map(
                (c) =>
                  new TableCell({
                    width: { size: Math.floor(100 / r.length), type: WidthType.PERCENTAGE },
                    children: [new Paragraph({ bidirectional: true, children: (() => { const rr = runs(c ?? ""); return rr.length ? rr : [new TextRun({ text: "", rightToLeft: true })]; })() })],
                  }),
              ),
              tableHeader: ri === 0,
            }),
        ),
      }),
    );
    continue;
  }
  if (line.startsWith("### ")) children.push(new Paragraph({ bidirectional: true, heading: HeadingLevel.HEADING_3, children: runs(line.slice(4)) }));
  else if (line.startsWith("## ")) children.push(new Paragraph({ bidirectional: true, heading: HeadingLevel.HEADING_2, spacing: { before: 200 }, children: runs(line.slice(3)) }));
  else if (line.startsWith("# ")) children.push(new Paragraph({ bidirectional: true, heading: HeadingLevel.HEADING_1, spacing: { before: 240 }, children: runs(line.slice(2)) }));
  else if (line.startsWith("- ")) children.push(new Paragraph({ bidirectional: true, bullet: { level: 0 }, children: runs(line.slice(2)) }));
  else if (line.trim().length > 0) children.push(new Paragraph({ bidirectional: true, spacing: { after: 100 }, children: runs(line) }));
  i++;
}

const doc = new Document({
  styles: { default: { document: { run: { font: "Segoe UI", size: 21 } } } },
  sections: [{ children }],
});
async function main(): Promise<void> {
  const buf = await Packer.toBuffer(doc);
  writeFileSync(resolve(process.cwd(), OUT_PATH), buf);
  console.log("✓", OUT_PATH, buf.length + "B");
}
void main();
