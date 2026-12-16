import type { Metadata } from "next";
import { SignUpForm } from "../forms";

export const metadata: Metadata = { title: "Skapa konto" };

export default function Page() {
  return <SignUpForm />;
}
