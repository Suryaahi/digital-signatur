import { NextResponse } from "next/server";
import { getClientIp, getCurrentUser } from "@/lib/auth";
import { computeSha256, decryptPrivateKey, signPdfBytes } from "@/lib/crypto";
import { embedSignatureIntoPdf } from "@/lib/pdf";
import { prisma } from "@/lib/prisma";
import { readStorageFile, saveSignedPdf } from "@/lib/storage";

function resolveAppOrigin(request: Request): string {
  const originHeader = request.headers.get("origin");
  if (originHeader) return originHeader.replace(/\/$/, "");

  const host = request.headers.get("host");
  if (host) {
    const proto = request.headers.get("x-forwarded-proto") ?? "http";
    return `${proto}://${host}`;
  }

  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const sessionUser = await getCurrentUser();
    if (!sessionUser) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await request.json();

    const signatureDataUrl =
      typeof body.signatureDataUrl === "string" ? body.signatureDataUrl : "";
    const pageNumber = Number(body.pageNumber);
    const xRatio = Number(body.xRatio);
    const yRatio = Number(body.yRatio);
    const widthRatio = Number(body.widthRatio ?? 0.28);
    const heightRatio = Number(body.heightRatio ?? 0.11);

    if (!signatureDataUrl.startsWith("data:image/png;base64,")) {
      return NextResponse.json(
        { error: "Format gambar tanda tangan harus PNG base64." },
        { status: 400 }
      );
    }

    if (
      !Number.isInteger(pageNumber) ||
      pageNumber < 1 ||
      Number.isNaN(xRatio) ||
      Number.isNaN(yRatio) ||
      Number.isNaN(widthRatio) ||
      Number.isNaN(heightRatio)
    ) {
      return NextResponse.json(
        { error: "Koordinat dan halaman penandatanganan tidak valid." },
        { status: 400 }
      );
    }

    const document = await prisma.document.findFirst({
      where: { id, ownerId: sessionUser.id },
    });

    if (!document) {
      return NextResponse.json(
        { error: "Dokumen tidak ditemukan." },
        { status: 404 }
      );
    }

    if (document.status === "SIGNED") {
      return NextResponse.json(
        { error: "Dokumen ini sudah ditandatangani." },
        { status: 400 }
      );
    }

    const signer = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: {
        id: true,
        name: true,
        encryptedPrivateKey: true,
      },
    });

    if (!signer) {
      return NextResponse.json(
        { error: "Data penanda tangan tidak ditemukan." },
        { status: 404 }
      );
    }

    const privateKeyPem = decryptPrivateKey(signer.encryptedPrivateKey);
    const originalBytes = await readStorageFile(document.originalPath);
    const signedAt = new Date();
    const verifyUrl = `${resolveAppOrigin(request)}/verify/${document.id}`;

    const embedded = await embedSignatureIntoPdf({
      pdfBytes: new Uint8Array(originalBytes),
      signaturePngDataUrl: signatureDataUrl,
      documentId: document.id,
      signerName: signer.name,
      signedAt,
      verifyUrl,
      pageNumber,
      xRatio,
      yRatio,
      widthRatio,
      heightRatio,
    });

    const documentHash = computeSha256(embedded.signedPdfBytes);
    const signatureString = signPdfBytes(embedded.signedPdfBytes, privateKeyPem);
    const signedPath = await saveSignedPdf(document.id, embedded.signedPdfBytes);
    const ipAddress = getClientIp(request);

    const result = await prisma.$transaction(async (tx) => {
      const updatedDoc = await tx.document.update({
        where: { id: document.id },
        data: {
          status: "SIGNED",
          signedPath,
        },
      });

      const audit = await tx.signatureAudit.create({
        data: {
          documentId: document.id,
          signerId: signer.id,
          signerName: signer.name,
          ipAddress,
          documentHash,
          signature: signatureString,
          pageNumber,
          posX: embedded.posX,
          posY: embedded.posY,
          sigWidth: embedded.sigWidth,
          sigHeight: embedded.sigHeight,
          signedAt,
        },
      });

      return { document: updatedDoc, audit };
    });

    return NextResponse.json(result, { status: 200 });
  } catch (error) {
    console.error("Sign document error:", error);
    return NextResponse.json(
      { error: "Gagal menandatangani dokumen secara kriptografis." },
      { status: 500 }
    );
  }
}
