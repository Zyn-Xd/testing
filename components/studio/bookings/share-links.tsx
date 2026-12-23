import type { MadeLink } from "@/lib/platform/links";
import { LinkMaker } from "../link-maker";

export const ShareLinks = ({ path, ...rest }: { path: string; links: MadeLink[]; today: string; suggested: string }) => (
  <LinkMaker path={`${path}/share`} warning="Anyone who has it can’t open the call sheet any more." {...rest}>
    <p>Anyone with the link can see the call sheet. It has no fees or private notes.</p>
  </LinkMaker>
);
