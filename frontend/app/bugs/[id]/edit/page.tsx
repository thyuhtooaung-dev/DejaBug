import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BugEditForm } from "@/components/bugs/bug-edit-form";

async function BugEditLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const numericId = Number(id);

  if (!Number.isInteger(numericId) || numericId <= 0) {
    notFound();
  }

  return <BugEditForm id={numericId} />;
}

export default function EditBugPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-8 w-40 animate-pulse rounded bg-secondary/40" />
          <div className="h-80 animate-pulse rounded-[6px] border border-border bg-secondary/20" />
        </div>
      }
    >
      <BugEditLoader params={params} />
    </Suspense>
  );
}
