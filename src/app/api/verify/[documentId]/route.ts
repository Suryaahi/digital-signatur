import { NextResponse } from "next/server";
import { computeSha256, verifyPdfBytesSignature } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  const { documentId } = await context.params;

  const document = await prisma.document.findUnique({
    where: { id: documentId },
    select: {
      id: true,
      title: true,
      fileName: true,
      fileSize: true,
      status: true,
      originalHash: true,
      createdAt: true,
      audits: {
        orderBy: { signedAt: "desc" },
        select: {
          id: true,
          signerName: true,
          ipAddress: true,
          documentHash: true,
          signature: true,
          pageNumber: true,
          signedAt: true,
          signer: {
            select: {
              email: true,
              publicKey: true,
            },
          },
        },
      },
    },
  });

  if (!document) {
    return NextResponse.json(
      { error: "Dokumen tidak ditemukan." },
      { status: 404 }
    );
  }

  return NextResponse.json({ document });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ documentId: string }> }
) {
  try {
    const { documentId } = await context.params;
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Silakan unggah file PDF untuk diverifikasi." },
        { status: 400 }
      );
    }

    const document = await prisma.document.findUnique({
      where: { id: documentId },
      select: {
        id: true,
        title: true,
        fileName: true,
        fileSize: true,
        status: true,
        originalHash: true,
        createdAt: true,
        audits: {
          orderBy: { signedAt: "desc" },
          take: 1,
          include: {
            signer: {
              select: {
                email: true,
                publicKey: true,
              },
            },
          },
        },
      },
    });

    if (!document || document.audits.length === 0) {
      return NextResponse.json(
        { error: "Dokumen belum memiliki catatan tanda tangan digital." },
        { status: 404 }
      );
    }

    const latestAudit = document.audits[0];
    const buffer = Buffer.from(await file.arrayBuffer());
    const uploadedHash = computeSha256(buffer);

    const hashMatches = uploadedHash === latestAudit.documentHash;
    const signatureValid = verifyPdfBytesSignature(
      buffer,
      latestAudit.signature,
      latestAudit.signer.publicKey
    );
    const isValid = hashMatches && signatureValid;

    return NextResponse.json({
      status: isValid ? "VALID" : "TAMPERED",
      isValid,
      hashMatches,
      signatureValid,
      uploadedHash,
      expectedHash: latestAudit.documentHash,
      document: {
        id: document.id,
        title: document.title,
        fileName: document.fileName,
        fileSize: document.fileSize,
        status: document.status,
        originalHash: document.originalHash,
        createdAt: document.createdAt,
      },
      audit: {
        id: latestAudit.id,
        signerName: latestAudit.signerName,
        signerEmail: latestAudit.signer.email,
        publicKey: latestAudit.signer.publicKey,
        ipAddress: latestAudit.ipAddress,
        documentHash: latestAudit.documentHash,
        signature: latestAudit.signature,
        pageNumber: latestAudit.pageNumber,
        signedAt: latestAudit.signedAt,
      },
    });
  } catch (error) {
    console.error("Verify by documentId error:", error);
    return NextResponse.json(
      { error: "Gagal memverifikasi dokumen." },
      { status: 500 }
    );
  }
}
