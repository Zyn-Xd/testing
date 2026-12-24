import type { ModuleIcon } from "@/lib/platform/modules";

// One stroke weight and one 20px grid, so the menu reads as a set.
const paths: Record<ModuleIcon, string> = {
  home: "M3 9l7-6 7 6v8h-5v-5H8v5H3z",
  todo: "M3 5.5l1.500 1.500 2.500-3M3 13.500l1.500 1.500 2.500-3M10 5.500h7M10 13.500h7",
  inbox: "M2.5 5h15v10.500h-15zM3 5.500l7 5.500 7-5.500",
  book: "M10 5.500C8.500 4 6 3.500 2.500 3.500v11.500c3.500 0 6 .500 7.500 2 1.500-1.500 4-2 7.500-2V3.500c-3.500 0-6 .500-7.500 2zM10 5.500V17",
  calendar: "M3 5h14v12H3zM3 9h14M7 2.5V6M13 2.5V6",
  bed: "M2.5 15.5v-11M2.5 12.5h15M17.5 15.5V11a2 2 0 0 0-2-2h-7v3.5M5.5 9h.01",
  search: "M8.5 14a5.5 5.5 0 1 0 0-11 5.5 5.5 0 0 0 0 11M12.5 12.5 17 17",
  camera: "M2.5 6.5h3.5l1.5-2h5l1.5 2h3.5v9h-15zM10 13.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5",
  clock: "M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14M10 6v4l2.5 2",
  casting: "M3 3h6v8H3zM11 3h6v8h-6zM4 15h4M12 15h4",
  model: "M10 9a3 3 0 100-6 3 3 0 000 6zM4 17c0-3.5 2.5-5.5 6-5.5s6 2 6 5.5",
  people: "M3 17V6h7v11M10 9h7v8H3M6 9h1M6 12h1M13 12h1",
  money: "M2.5 5h15v10h-15zM10 12a2 2 0 100-4 2 2 0 000 4zM5 10h.5M14.5 10h.5",
  contract: "M5 2.5h7l3 3v12H5zM8 9h4M8 12h4",
  report: "M3 17h14M5 14v-4M10 14V4M15 14V8",
  site: "M2.5 4h15v12h-15zM2.5 7.5h15M5 5.8h.5",
  team: "M7 9a2.5 2.5 0 100-5 2.5 2.5 0 000 5zM2 16c0-3 2-4.5 5-4.5s5 1.5 5 4.5M13 4.3a2.5 2.5 0 010 4.4M14.500 11.800c2.200.5 3.500 1.900 3.500 4.200",
  help: "M10 17.500a7.500 7.500 0 100-15 7.500 7.500 0 000 15zM7.800 7.800a2.200 2.200 0 114 1.200c-.700.700-1.800 1-1.800 2.300M10 14v.100",
};
export const MenuIcon = ({ name }: { name: ModuleIcon }) => (
  <svg aria-hidden viewBox="0 0 20 20" className="size-[18px] flex-none fill-none stroke-current stroke-[1.5]" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]} /></svg>
);
