import type { Metadata } from "next";
import { AdminApp } from "@/components/admin/admin-app";

export const metadata: Metadata = { title: "Private page", robots: { index: false } };

export default function Page() {
  return <AdminApp />;
}
