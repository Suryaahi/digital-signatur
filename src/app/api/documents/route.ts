import crypto from "crypto";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { computeSha256 } from "@/lib/crypto";
import { prisma } from "@/lib/prisma";
import { saveOriginalPdf } from "@/lib/storage";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const documents = await prisma.document.findMany({
    where: { ownerId: user.id },
    orderBy: { updatedAt: "desc" },
    include: {
      audits: {
        orderBy: { signedAt: "desc" },
        take: 1,
        select: {
          id: true,
          signerName: true,
          ipAddress: true,
          documentHash: true,
          signedAt: true,
          pageNumber: true,
        },
      },
    },
  });

  return NextResponse.json({ documents });
}

export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file");
    const customTitle = formData.get("title");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "File PDF wajib dipilih." },
        { status: 400 }
      );
    }

    if (file.size === 0) {
      return NextResponse.json(
        { error: "File PDF tidak boleh kosong." },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { error: "Ukuran file melebihi batas maksimal 10MB." },
        { status: 400 }
      );
    }

    const isPdfName = file.name.toLowerCase().endsWith(".pdf");
    const isPdfMime = file.type === "application/pdf" || file.type === "";
    if (!isPdfName && !isPdfMime) {
      return NextResponse.json(
        { error: "Hanya file berformat PDF yang diperbolehkan." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Check PDF magic header %PDF-
    if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return NextResponse.json(
        { error: "File bukan dokumen PDF yang valid." },
        { status: 400 }
      );
    }

    const originalHash = computeSha256(buffer);
    const documentId = crypto.randomUUID();
    const originalPath = await saveOriginalPdf(documentId, buffer);

    const safeTitle =
      typeof customTitle === "string" && customTitle.trim().length > 0
        ? customTitle.trim()
        : file.name.replace(/\.pdf$/i, "");

    const document = await prisma.document.create({
      data: {
        id: documentId,
        title: safeTitle,
        fileName: file.name,
        fileSize: file.size,
        originalPath,
        originalHash,
        status: "DRAFT",
        ownerId: user.id,
      },
    });

    return NextResponse.json({ document }, { status: 201 });
  } catch (error) {
    console.error("Upload document error:", error);
    return NextResponse.json(
      { error: "Gagal mengunggah dokumen." },
      { status: 500 }
    );
  }
}
