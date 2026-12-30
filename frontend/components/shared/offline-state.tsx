"use client";

import { RefreshCw, ServerOff } from "lucide-react";
import { Button } from "@/components/ui/button";

interface OfflineStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
}

export function OfflineState({
  title = "Backend unavailable",
  message = "Could not connect to the local API or database. Make sure Docker and the API server are running.",
  onRetry,
}: OfflineStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[6px] border border-border bg-card px-6 py-12 text-center">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full border border-destructive/30 bg-destructive/10 text-destructive">
        <ServerOff className="h-5 w-5" />
      </div>
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-muted-foreground">
        {message}
      </p>
      {onRetry ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onRetry}
          className="mt-4 h-8 rounded-[4px] text-xs"
        >
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
          Retry
        </Button>
      ) : null}
    </div>
  );
}
