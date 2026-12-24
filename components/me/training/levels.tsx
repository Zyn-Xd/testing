import { Press } from "@/components/studio/save-form";
import { shortDay } from "@/lib/platform/bookings/days";
import { areaNames, levelNames, type LevelRow, levelsOf } from "@/lib/platform/training/rules";

const words = (level: number) => `${levelNames[level - 1]} (${level} of 5)`;
/** How good someone is at each thing now, and before. The marks are for the eye; the words say the same. `remove` is where a mistake is deleted. */
export const Levels = ({ rows, remove }: { rows: LevelRow[]; remove?: string }) => (
  <ul>
    {levelsOf(rows).map(({ key, area, name, now, before }) => {
      const title = name ? `${areaNames[area]}: ${name}` : areaNames[area];
      return (
        <li key={key} className="border-t border-line py-3 first:border-0 first:pt-0">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <b className="min-w-0 flex-1 basis-[150px] font-semibold wrap-anywhere">{title}</b>
            <span aria-hidden className="flex gap-1">{levelNames.map((step, i) => <span key={step} className={`h-2.5 w-6 rounded-md ${i < now.level ? "bg-ink" : "bg-line"}`} />)}</span>
            <span>{words(now.level)}</span>
            <span className="text-soft">{shortDay(now.set_on)}</span>
            {remove && <Press path={`${remove}/${now.id}`} ask="Delete this level? The one before it counts again." about={title}>Delete</Press>}
          </div>
          {before.length > 0 && <p className="text-soft">{`Before: ${before.slice(0, 6).map((row) => `${levelNames[row.level - 1].toLowerCase()} on ${shortDay(row.set_on)}`).join(", ")}`}</p>}
        </li>
      );
    })}
  </ul>
);
