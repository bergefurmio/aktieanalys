import type { Metadata } from "next";
import { ForgotPasswordForm } from "../forms";

export const metadata: Metadata = { title: "Återställ lösenord" };

export default function Page() {
  return <ForgotPasswordForm />;
}
