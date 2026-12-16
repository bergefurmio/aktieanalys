import type { Metadata } from "next";
import { Card } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { NewPasswordForm } from "../../(auth)/forms";

export const metadata: Metadata = { title: "Nytt lösenord" };

export default async function Page() {
  await requireUser();
  return (
    <Card className="mx-auto max-w-sm p-5">
      <NewPasswordForm />
    </Card>
  );
}
