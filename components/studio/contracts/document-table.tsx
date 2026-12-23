import Link from "next/link";
import { Badge, Table } from "@/components/studio/ui";
import { dayText } from "@/lib/platform/contracts/dates";
import type { DocumentLine } from "@/lib/platform/contracts/types";
import { StatusBadge } from "./parts";

export const DocumentTable = ({ label, base, today, documents }: { label: string; base: string; today: string; documents: DocumentLine[] }) => (
  <Table label={label} head={["Contract", "Client", "Model", "Status", "Signed", "Sign by", "Ends"]}>
    {documents.map((doc) => (
      <tr key={doc.id}>
        <td><Link href={`${base}/${doc.id}`} className="inline-flex min-h-11 min-w-44 items-center font-semibold underline underline-offset-4 [overflow-wrap:anywhere]">{doc.title}</Link>{doc.fees && <span className="ml-2"><Badge>Fees</Badge></span>}</td>
        <td>{doc.client ?? "–"}</td>
        <td>{doc.model ?? "–"}</td>
        <td><StatusBadge status={doc.status} late={doc.signBy !== null && doc.signBy < today} /></td>
        <td className="whitespace-nowrap">{doc.signed} of {doc.signers}</td>
        <td className="whitespace-nowrap">{doc.signBy ? dayText(doc.signBy) : "–"}</td>
        <td className="whitespace-nowrap">{doc.endsOn ? dayText(doc.endsOn) : "–"}</td>
      </tr>
    ))}
  </Table>
);
