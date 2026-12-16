import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { readStorageFile } from "@/lib/storage";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await context.params;
  const document = await prisma.document.findFirst({
    where: { id, ownerId: user.id },
  });

  if (!document) {
    return NextResponse.json(
      { error: "Dokumen tidak ditemukan." },
      { status: 404 }
    );
  }

  const url = new URL(request.url);
  const version = url.searchParams.get("version");
  const download = url.searchParams.get("download") === "1";

  const useSigned =
    (version === "signed" || (version !== "original" && document.status === "SIGNED")) &&
    Boolean(document.signedPath);

  const filePath = useSigned ? document.signedPath! : document.originalPath;

  try {
    const fileBuffer = await readStorageFile(filePath);
    const baseName = document.fileName.replace(/\.pdf$/i, "");
    const outputName = useSigned ? `${baseName}-signed.pdf` : `${baseName}.pdf`;

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${encodeURIComponent(outputName)}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "File PDF tidak ditemukan di penyimpanan." },
      { status: 404 }
    );
  }
}
