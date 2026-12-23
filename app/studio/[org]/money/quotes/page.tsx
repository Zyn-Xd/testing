import { DocumentList, type ListArgs } from "@/components/studio/money/document-list";

export const metadata = { title: "Quotes" };

export default (args: ListArgs) => <DocumentList kind="quote" {...args} />;
