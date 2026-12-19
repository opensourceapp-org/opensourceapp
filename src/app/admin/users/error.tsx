"use client";

import { ErrorState } from "@/components/states/error-state";
import { Button } from "@/components/ui/button";

export default function AdminUsersError({
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  return (
    <ErrorState
      title="Could not load users"
      description="Refresh the page or try again in a moment."
      action={
        <Button type="button" onClick={reset}>
          Try again
        </Button>
      }
    />
  );
}
