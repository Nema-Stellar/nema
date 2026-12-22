import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/layout/PageHeader";

export default function NotFound() {
  return (
    <>
      <PageHeader kicker="No such page" title="Not found">
        <p className="label max-w-2xl text-[20px] leading-snug text-paper sm:text-[24px]">
          That address is not part of Nema. The vault, the landing page, and transparency are still here.
        </p>
      </PageHeader>
      <div className="mx-auto max-w-3xl px-5 pb-24 pt-10 sm:px-8">
        <Card className="p-6">
          <p className="text-[15px] text-muted">Check the link, or go back to a page that exists.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <ButtonLink href="/">Home</ButtonLink>
            <ButtonLink href="/app" variant="secondary">
              Open the vault
            </ButtonLink>
          </div>
        </Card>
      </div>
    </>
  );
}
