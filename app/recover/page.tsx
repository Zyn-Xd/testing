import type { Metadata } from "next";
import { RecoverForm } from "@/components/studio/account-forms";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };
export default function Page() {
  return <RecoverForm />;
}
