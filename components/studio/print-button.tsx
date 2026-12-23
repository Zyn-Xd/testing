"use client";

import { Button } from "./ui";

/** `quiet` is for pages where printing isn't the main thing to do. */
export const PrintButton = ({ quiet = false, small = false }: { quiet?: boolean; small?: boolean }) => <Button look={quiet ? "quiet" : "red"} small={small} onClick={() => window.print()}>Print or save as PDF</Button>;
