import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import QRCode from "qrcode";

export interface EmbedSignatureInput {
  pdfBytes: Uint8Array;
  signaturePngDataUrl: string;
  documentId: string;
  signerName: string;
  signedAt: Date;
  verifyUrl: string;
  pageNumber: number; // 1-based
  xRatio: number; // 0..1 from left
  yRatio: number; // 0..1 from top
  widthRatio: number; // 0..1 of page width
  heightRatio: number; // 0..1 of page height
}

export interface EmbedSignatureResult {
  signedPdfBytes: Uint8Array;
  posX: number;
  posY: number;
  sigWidth: number;
  sigHeight: number;
}

function parsePngDataUrl(dataUrl: string): Buffer {
  const prefix = "data:image/png;base64,";
  const base64Data = dataUrl.startsWith(prefix)
    ? dataUrl.slice(prefix.length)
    : dataUrl.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
  return Buffer.from(base64Data, "base64");
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/**
 * Embeds visual signature image, verification QR code, signer metadata text,
 * and document ID metadata into the PDF.
 */
export async function embedSignatureIntoPdf(
  input: EmbedSignatureInput
): Promise<EmbedSignatureResult> {
  const pdfDoc = await PDFDocument.load(input.pdfBytes);
  const pages = pdfDoc.getPages();

  if (input.pageNumber < 1 || input.pageNumber > pages.length) {
    throw new Error(
      `Page number ${input.pageNumber} out of bounds (total pages: ${pages.length}).`
    );
  }

  const page = pages[input.pageNumber - 1];
  const { width: pageWidth, height: pageHeight } = page.getSize();

  const sigWidth = clamp(input.widthRatio * pageWidth, 155, pageWidth * 0.85);
  const sigHeight = clamp(input.heightRatio * pageHeight, 72, pageHeight * 0.5);

  const posX = clamp(input.xRatio * pageWidth, 0, Math.max(0, pageWidth - sigWidth));
  // Convert top-left normalized Y to PDF bottom-left coordinate
  const posY = clamp(
    pageHeight - input.yRatio * pageHeight - sigHeight,
    0,
    Math.max(0, pageHeight - sigHeight)
  );

  // Subtle stamp border & white card background
  page.drawRectangle({
    x: posX,
    y: posY,
    width: sigWidth,
    height: sigHeight,
    color: rgb(1, 1, 1),
    borderColor: rgb(0.75, 0.82, 0.92),
    borderWidth: 0.75,
    opacity: 0.98,
  });

  // Embed signature PNG
  const sigPngBuffer = parsePngDataUrl(input.signaturePngDataUrl);
  const sigImage = await pdfDoc.embedPng(sigPngBuffer);

  const padding = 5;
  const footerHeight = Math.max(13, sigHeight * 0.2);
  const contentHeight = Math.max(24, sigHeight - padding * 2 - footerHeight);
  const qrSize = Math.min(contentHeight, Math.max(54, sigWidth * 0.34));
  const sigAreaWidth = Math.max(40, sigWidth - qrSize - padding * 3);

  // Fit signature image preserving aspect ratio inside sigAreaWidth x contentHeight
  const sigDims = sigImage.scale(1);
  const scaleFactor = Math.min(
    sigAreaWidth / sigDims.width,
    contentHeight / sigDims.height
  );
  const drawnSigW = sigDims.width * scaleFactor;
  const drawnSigH = sigDims.height * scaleFactor;

  page.drawImage(sigImage, {
    x: posX + padding + (sigAreaWidth - drawnSigW) / 2,
    y: posY + footerHeight + padding + (contentHeight - drawnSigH) / 2,
    width: drawnSigW,
    height: drawnSigH,
  });

  // Draw QR code on the right side as crisp vector modules for reliable scanning
  const qrX = posX + sigWidth - qrSize - padding;
  const qrY = posY + footerHeight + padding + (contentHeight - qrSize) / 2;

  page.drawRectangle({
    x: qrX,
    y: qrY,
    width: qrSize,
    height: qrSize,
    color: rgb(1, 1, 1),
  });

  const qrData = QRCode.create(input.verifyUrl, { errorCorrectionLevel: "M" });
  const moduleCount = qrData.modules.size;
  const quietZone = 3;
  const moduleSize = qrSize / (moduleCount + quietZone * 2);

  for (let row = 0; row < moduleCount; row++) {
    for (let col = 0; col < moduleCount; col++) {
      if (qrData.modules.get(row, col)) {
        const mx = qrX + (col + quietZone) * moduleSize;
        const my = qrY + qrSize - (row + quietZone + 1) * moduleSize;
        page.drawRectangle({
          x: mx,
          y: my,
          width: moduleSize + 0.06,
          height: moduleSize + 0.06,
          color: rgb(0, 0, 0),
        });
      }
    }
  }

  // Metadata footer text
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontSize = clamp(sigHeight * 0.095, 5.2, 7.2);
  const isoTimestamp = input.signedAt.toISOString().replace("T", " ").slice(0, 19) + " UTC";

  page.drawLine({
    start: { x: posX + padding, y: posY + footerHeight + 1 },
    end: { x: posX + sigWidth - padding, y: posY + footerHeight + 1 },
    thickness: 0.4,
    color: rgb(0.82, 0.86, 0.92),
  });

  const maxChars = Math.floor((sigWidth - padding * 2) / (fontSize * 0.52));
  const line1 = `Signed by ${input.signerName}`.slice(0, maxChars);
  const line2 = `${isoTimestamp} • ID:${input.documentId.slice(0, 10)}`.slice(0, maxChars);

  page.drawText(line1, {
    x: posX + padding,
    y: posY + footerHeight - fontSize - 0.5,
    size: fontSize,
    font: fontBold,
    color: rgb(0.06, 0.09, 0.16),
  });

  page.drawText(line2, {
    x: posX + padding,
    y: posY + 2.5,
    size: Math.max(4.8, fontSize - 0.5),
    font,
    color: rgb(0.35, 0.41, 0.51),
  });

  // Store document ID inside PDF metadata for manual verification lookup
  const existingKeywords = pdfDoc.getKeywords();
  const keywordList = existingKeywords
    ? existingKeywords.split(",").map((k) => k.trim()).filter(Boolean)
    : [];
  if (!keywordList.some((k) => k.startsWith("dss-doc-id:"))) {
    keywordList.push(`dss-doc-id:${input.documentId}`);
  }
  pdfDoc.setKeywords(keywordList);
  pdfDoc.setSubject(`Digitally Signed Document (${input.documentId})`);

  const signedPdfBytes = await pdfDoc.save();
  return {
    signedPdfBytes,
    posX,
    posY,
    sigWidth,
    sigHeight,
  };
}

/**
 * Attempts to extract the embedded dss-doc-id from an uploaded PDF's metadata.
 */
export async function extractDocumentIdFromPdf(
  pdfBytes: Uint8Array
): Promise<string | null> {
  try {
    const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
    const keywords = pdfDoc.getKeywords() ?? "";
    const match = keywords.match(/dss-doc-id:([a-zA-Z0-9_-]+)/);
    if (match?.[1]) return match[1];

    const subject = pdfDoc.getSubject() ?? "";
    const subjectMatch = subject.match(/Digitally Signed Document \(([a-zA-Z0-9_-]+)\)/);
    if (subjectMatch?.[1]) return subjectMatch[1];

    return null;
  } catch {
    return null;
  }
}
