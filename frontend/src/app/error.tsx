"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/layout/PageHeader";

/** Route-level error boundary. Nav and footer stay mounted from the root layout. */
export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <>
      <PageHeader kicker="Something broke" title="Could not load">
        <p className="label max-w-2xl text-[20px] leading-snug text-paper sm:text-[24px]">
          This page hit an unexpected error. Your funds are not affected; nothing is signed from this screen.
        </p>
      </PageHeader>
      <div className="mx-auto max-w-3xl px-5 pb-24 pt-10 sm:px-8">
        <Card className="p-6">
          <p className="text-[15px] text-muted">
            {error.message || "The page failed to render."}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button type="button" onClick={reset}>
              Try again
            </Button>
            <ButtonLink href="/app" variant="secondary">
              Open the vault
            </ButtonLink>
          </div>
        </Card>
      </div>
    </>
  );
}
