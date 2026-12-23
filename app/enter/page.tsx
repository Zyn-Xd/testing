import type { Metadata } from "next";
import { EnterForm } from "@/components/studio/account-forms";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };
export default function Page() {
  return <EnterForm />;
}
