"use client";

import { Button } from "../ui";

export const PrintButton = () => <Button look="quiet" small onClick={() => print()}>Print or save as PDF</Button>;

/**
 * The site's own print rules keep only the comp card. On pages with a #paper, these keep only that instead:
 * they hide everything that isn't the paper or something holding it.
 */
export const PrintStyle = () => (
  <style>{`@media print {
    @page { size: A4 portrait; margin: 15mm; }
    html body :has(#paper), html body #paper#paper { display: block !important; margin: 0; padding: 0; max-width: none; }
    html body:has(#paper) > :not(#paper, :has(#paper)), html body :has(#paper) > :not(#paper, :has(#paper)) { display: none !important; }
    html body #paper#paper, html body #paper#paper * { visibility: visible !important; }
    html body #paper#paper { border: 0; border-radius: 0; font-size: 14px; }
    #paper tr, #paper [data-keep] { break-inside: avoid; }
  }`}</style>
);
