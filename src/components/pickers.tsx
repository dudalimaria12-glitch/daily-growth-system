import type { Option } from "@/lib/data/common";
import { inputCls } from "./ui";

export function PickerSelect({
  name,
  options,
  empty = "—",
  defaultValue,
  label,
}: {
  name: string;
  options: Option[];
  empty?: string;
  defaultValue?: string | null;
  label?: string;
}) {
  return (
    <select name={name} defaultValue={defaultValue ?? ""} className={inputCls} aria-label={label ?? name}>
      <option value="">{empty}</option>
      {options.map((o) => (
        <option key={o.id} value={o.id}>
          {o.title}
        </option>
      ))}
    </select>
  );
}
