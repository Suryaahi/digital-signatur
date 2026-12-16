import { NextResponse } from "next/server";
import { computeSha256, verifyPdfBytesSignature } from "@/lib/crypto";
import { extractDocumentIdFromPdf } from "@/lib/pdf";
import { prisma } from "@/lib/prisma";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Silakan unggah file PDF untuk diverifikasi." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const uploadedHash = computeSha256(buffer);

    // 1. Try exact hash match first
    let audit = await prisma.signatureAudit.findFirst({
      where: { documentHash: uploadedHash },
      orderBy: { signedAt: "desc" },
      include: {
        document: {
          select: {
            id: true,
            title: true,
            fileName: true,
            fileSize: true,
            status: true,
            originalHash: true,
            createdAt: true,
          },
        },
        signer: {
          select: {
            id: true,
            name: true,
            email: true,
            publicKey: true,
          },
        },
      },
    });

    // 2. If hash didn't match (e.g. tampered PDF), try extracting embedded documentId metadata
    if (!audit) {
      const embeddedDocId = await extractDocumentIdFromPdf(new Uint8Array(buffer));
      if (embeddedDocId) {
        audit = await prisma.signatureAudit.findFirst({
          where: { documentId: embeddedDocId },
          orderBy: { signedAt: "desc" },
          include: {
            document: {
              select: {
                id: true,
                title: true,
                fileName: true,
                fileSize: true,
                status: true,
                originalHash: true,
                createdAt: true,
              },
            },
            signer: {
              select: {
                id: true,
                name: true,
                email: true,
                publicKey: true,
              },
            },
          },
        });
      }
    }

    if (!audit) {
      return NextResponse.json({
        status: "NOT_FOUND",
        isValid: false,
        hashMatches: false,
        signatureValid: false,
        uploadedHash,
        message:
          "Dokumen tidak ditemukan dalam registri atau bukan PDF bertanda tangan yang dikeluarkan sistem ini.",
      });
    }

    const hashMatches = uploadedHash === audit.documentHash;
    const signatureValid = verifyPdfBytesSignature(
      buffer,
      audit.signature,
      audit.signer.publicKey
    );
    const isValid = hashMatches && signatureValid;

    return NextResponse.json({
      status: isValid ? "VALID" : "TAMPERED",
      isValid,
      hashMatches,
      signatureValid,
      uploadedHash,
      expectedHash: audit.documentHash,
      document: audit.document,
      audit: {
        id: audit.id,
        signerName: audit.signerName,
        signerEmail: audit.signer.email,
        publicKey: audit.signer.publicKey,
        ipAddress: audit.ipAddress,
        documentHash: audit.documentHash,
        signature: audit.signature,
        pageNumber: audit.pageNumber,
        signedAt: audit.signedAt,
      },
    });
  } catch (error) {
    console.error("Verify PDF error:", error);
    return NextResponse.json(
      { error: "Gagal memproses verifikasi PDF." },
      { status: 500 }
    );
  }
}
