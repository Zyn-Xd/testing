import { DocumentList, type ListArgs } from "@/components/studio/money/document-list";

export const metadata = { title: "Invoices" };

export default (args: ListArgs) => <DocumentList kind="invoice" {...args} />;
