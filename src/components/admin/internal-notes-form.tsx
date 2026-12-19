"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { saveInternalNotesAction } from "@/server/actions/admin";

export function InternalNotesForm({
  submissionId,
  initialNotes,
}: {
  submissionId: string;
  initialNotes: string | null;
}) {
  const router = useRouter();
  const [notes, setNotes] = useState(initialNotes ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        setError(null);
        setSaved(false);
        startTransition(async () => {
          const result = await saveInternalNotesAction(submissionId, notes);
          if (result.error) {
            setError(result.error);
            return;
          }
          setSaved(true);
          router.refresh();
        });
      }}
    >
      <div>
        <Label htmlFor={`internal-notes-${submissionId}`}>
          Internal moderation notes
        </Label>
        <p className="mt-1 text-xs text-muted-foreground">
          Visible to moderators only. Submitters never see these notes.
        </p>
      </div>
      <Textarea
        id={`internal-notes-${submissionId}`}
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        rows={4}
        disabled={pending}
      />
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
      {saved && (
        <p className="text-sm text-muted-foreground">Notes saved.</p>
      )}
      <Button type="submit" size="sm" disabled={pending}>
        Save notes
      </Button>
    </form>
  );
}
