import { Menu } from "@base-ui/react/menu";
import { CaretDownIcon, CheckIcon } from "@phosphor-icons/react";
import listbox from "@/styles/listbox.module.css";
import styles from "./SortSelect.module.css";

type Direction = "asc" | "desc";

export interface SortOption<Value extends string> {
  label: string;
  /** What the closed button says when the order is reversed, such as "Oldest" for Newest */
  reversedLabel: string;
  value: Value;
  /** The order the sort starts in. Reverse gives the other one. */
  direction: Direction;
}

interface SortSelectProps<Value extends string> {
  options: SortOption<Value>[];
  value: Value;
  direction: Direction;
  onSortChange: (value: Value, direction: Direction) => void;
  /** Whether the list shows its groups. Leave it out for a sort that has none. */
  groups?: boolean;
  onGroupsChange?: (shown: boolean) => void;
}

/** The sort of a list: a button that names it, and a menu to pick another, reverse it or turn its groups off. */
export function SortSelect<Value extends string>({ options, value, direction, onSortChange, groups, onGroupsChange }: SortSelectProps<Value>) {
  const current = options.find(option => option.value === value) ?? options[0];
  const isReversed = direction !== current.direction;
  const currentLabel = isReversed ? current.reversedLabel : current.label;

  const pick = (picked: Value) => {
    const option = options.find(({ value }) => value === picked);
    if (option) onSortChange(option.value, option.direction);
  };

  return (
    <Menu.Root modal={false}>
      <Menu.Trigger className={listbox.trigger} aria-label={`Sort, ${currentLabel}`}>
        {currentLabel}
        <CaretDownIcon weight="bold" aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner className={listbox.positioner} align="start" sideOffset={8} collisionPadding={16}>
          <Menu.Popup className={`${listbox.popup} ${styles.menu}`}>
            <Menu.RadioGroup value={value} onValueChange={pick} aria-label="Sort by">
              {options.map(option => (
                <Menu.RadioItem key={option.value} value={option.value} closeOnClick className={`${listbox.row} ${styles.item}`}>
                  {option.label}
                  <Menu.RadioItemIndicator className={styles.check}>
                    <CheckIcon weight="bold" aria-hidden="true" />
                  </Menu.RadioItemIndicator>
                </Menu.RadioItem>
              ))}
            </Menu.RadioGroup>
            <Menu.Separator className={styles.separator} />
            <TickItem label="Reverse" checked={isReversed} onChange={() => onSortChange(value, direction === "asc" ? "desc" : "asc")} />
            {groups !== undefined && <TickItem label="Groups" checked={groups} onChange={shown => onGroupsChange?.(shown)} />}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  );
}

interface TickItemProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function TickItem({ label, checked, onChange }: TickItemProps) {
  return (
    <Menu.CheckboxItem className={`${listbox.row} ${styles.item}`} checked={checked} onCheckedChange={onChange}>
      <span className={listbox.tick}>
        <CheckIcon weight="bold" aria-hidden="true" />
      </span>
      {label}
    </Menu.CheckboxItem>
  );
}
