import { redirect } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { PdfInteractiveSigner } from "@/components/PdfInteractiveSigner";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function SignDocumentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  const { id } = await params;
  const document = await prisma.document.findFirst({
    where: { id, ownerId: user.id },
  });

  if (!document) {
    redirect("/dashboard");
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <Navbar initialUser={user} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <PdfInteractiveSigner
          documentId={document.id}
          documentTitle={document.title}
          fileName={document.fileName}
          signerName={user.name}
          initialStatus={document.status}
        />
      </main>
    </div>
  );
}
