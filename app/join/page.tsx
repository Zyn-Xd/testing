import type { Metadata } from "next";
import { JoinForm } from "@/components/studio/account-forms";

export const metadata: Metadata = { title: "Create an account" };
export default function Page() {
  return <JoinForm />;
}
