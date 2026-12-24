import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BugDetailClient } from "@/components/bugs/bug-detail-client";

async function BugDetailLoader({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const numericId = Number(id);

  if (!Number.isInteger(numericId) || numericId <= 0) {
    notFound();
  }

  return <BugDetailClient id={numericId} />;
}

export default function BugDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-40 animate-pulse rounded bg-muted/40" />
          <div className="h-64 animate-pulse rounded-xl border border-border bg-muted/40" />
        </div>
      }
    >
      <BugDetailLoader params={params} />
    </Suspense>
  );
}
