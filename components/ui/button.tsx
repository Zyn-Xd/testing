import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";
import { Icon, type IconName } from "./icon";

const looks = {
  dark: "border-plum bg-plum text-white hover:bg-[#4a1f3c]",
  red: "border-red bg-red text-plum hover:border-plum hover:bg-plum hover:text-white",
  onDark: "border-red bg-red text-plum hover:border-white hover:bg-white",
  line: "border-plum text-plum hover:bg-plum hover:text-white",
  quiet: "border-line text-ink hover:border-ink",
  light: "border-plum bg-white text-plum hover:bg-plum hover:text-white",
};
type Look = { look?: keyof typeof looks; icon?: IconName; iconAfter?: IconName; small?: boolean };

const style = ({ look = "dark", small }: Look, className?: string) =>
  cn(
    "group/btn inline-flex cursor-pointer items-center gap-2.5 rounded-full border-2 leading-tight font-semibold no-underline transition-[background-color,color,border-color,scale] duration-200 active:scale-[.97] disabled:pointer-events-none disabled:opacity-40",
    small ? "min-h-11 px-[18px] py-1.5 text-base" : "min-h-12 px-[22px] py-2.5",
    looks[look],
    className,
  );
const spin = "transition-transform duration-350 ease-spring group-hover/btn:scale-120 group-hover/btn:-rotate-12";

export function Button({ look, icon, iconAfter, small, className, children, type = "button", ...rest }: ComponentProps<"button"> & Look) {
  return (
    <button type={type} className={style({ look, small }, className)} {...rest}>
      {icon && <Icon name={icon} className={spin} />}
      {children}
      {iconAfter && <Icon name={iconAfter} className={spin} />}
    </button>
  );
}

export function ButtonLink({ look, icon, iconAfter, small, className, children, ...rest }: ComponentProps<"a"> & Look) {
  return (
    <a className={style({ look, small }, className)} {...rest}>
      {icon && <Icon name={icon} className={spin} />}
      {children}
      {iconAfter && <Icon name={iconAfter} className={spin} />}
    </a>
  );
}

export function ArrowButton({ to, className, ...rest }: ComponentProps<"button"> & { to: "left" | "right" }) {
  return (
    <button type="button" className={cn("grid size-14 place-items-center rounded-full border-2 border-ink text-ink transition hover:bg-ink hover:text-page disabled:pointer-events-none disabled:opacity-30", className)} {...rest}>
      <Icon name={to} />
    </button>
  );
}
