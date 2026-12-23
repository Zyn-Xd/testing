"use client";

import { Button } from "../ui";

export const PrintButton = () => <Button look="red" onClick={() => window.print()}>Print or save as PDF</Button>;
