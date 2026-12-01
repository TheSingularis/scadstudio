import { Select as BaseSelect } from '@base-ui/react/select';
import { Combobox } from '@base-ui/react/combobox';
import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { cx } from './Button';
import { CheckIcon, ChevronDownIcon, SearchIcon } from './icons';

// M19a Select: a themed dropdown (Base UI) in place of the native <select>,
// whose popup is drawn by the OS and can't follow the theme. Type-ahead,
// arrow keys and Esc work as in a native one. Options can be grouped.
//
// SearchSelect is the same with a filter box at the top of the popup, for
// long lists (the font picker).

export interface SelectOption<T extends string | number> {
  value: T;
  label: string;
  // Drawn in the popup instead of the label (a font preview).
  render?: ReactNode;
  disabled?: boolean;
}

export interface SelectGroup<T extends string | number> {
  label: string;
  options: SelectOption<T>[];
}

export interface SelectProps<T extends string | number> {
  value: T;
  onChange: (value: T) => void;
  options?: SelectOption<T>[];
  groups?: SelectGroup<T>[];
  'aria-label': string;
  title?: string;
  disabled?: boolean;
  size?: 'sm' | 'md';
  width?: number | string;
  // Shown on the trigger for a value that isn't one of the options.
  fallbackLabel?: string;
  triggerStyle?: CSSProperties;
  className?: string;
}

function allOptions<T extends string | number>(props: { options?: SelectOption<T>[]; groups?: SelectGroup<T>[] }): SelectOption<T>[] {
  return [...(props.options ?? []), ...(props.groups ?? []).flatMap((g) => g.options)];
}

function Item<T extends string | number>({ option }: { option: SelectOption<T> }) {
  return (
    <BaseSelect.Item value={option.value} disabled={option.disabled} className="ui-option" label={option.label}>
      <span className="ui-option__check">
        <BaseSelect.ItemIndicator>
          <CheckIcon />
        </BaseSelect.ItemIndicator>
      </span>
      <BaseSelect.ItemText className="ui-option__text">{option.render ?? option.label}</BaseSelect.ItemText>
    </BaseSelect.Item>
  );
}

export function Select<T extends string | number>(props: SelectProps<T>) {
  const options = allOptions(props);
  const current = options.find((o) => o.value === props.value);
  const label = current?.label ?? props.fallbackLabel ?? String(props.value);
  return (
    <BaseSelect.Root<T>
      value={props.value}
      onValueChange={(v) => {
        if (v !== null) props.onChange(v as T);
      }}
      disabled={props.disabled}
      itemToStringLabel={(v) => options.find((o) => o.value === v)?.label ?? String(v)}
    >
      <BaseSelect.Trigger
        className={cx('ui-select', props.size === 'sm' && 'ui-select--sm', props.className)}
        aria-label={props['aria-label']}
        title={props.title}
        // The chosen value as written (tests and tools read it; the trigger shows its label).
        data-value={String(props.value)}
        style={{ width: props.width, ...props.triggerStyle }}
      >
        <BaseSelect.Value className="ui-select__value">{() => label}</BaseSelect.Value>
        <BaseSelect.Icon className="ui-select__icon">
          <ChevronDownIcon />
        </BaseSelect.Icon>
      </BaseSelect.Trigger>
      <BaseSelect.Portal>
        <BaseSelect.Positioner className="ui-positioner" sideOffset={4} alignItemWithTrigger={false} align="start">
          <BaseSelect.Popup className="ui-popup ui-listbox">
            <BaseSelect.List className="ui-listbox__list">
              {!current && props.fallbackLabel !== undefined && <Item option={{ value: props.value, label: props.fallbackLabel }} />}
              {(props.options ?? []).map((o) => (
                <Item key={String(o.value)} option={o} />
              ))}
              {(props.groups ?? []).map((g) => (
                <BaseSelect.Group key={g.label} className="ui-listbox__group">
                  <BaseSelect.GroupLabel className="ui-listbox__group-label">{g.label}</BaseSelect.GroupLabel>
                  {g.options.map((o) => (
                    <Item key={String(o.value)} option={o} />
                  ))}
                </BaseSelect.Group>
              ))}
            </BaseSelect.List>
          </BaseSelect.Popup>
        </BaseSelect.Positioner>
      </BaseSelect.Portal>
    </BaseSelect.Root>
  );
}

interface SearchItem {
  value: string;
  label: string;
  render?: ReactNode;
}
interface SearchGroup {
  value: string;
  items: SearchItem[];
}

export interface SearchSelectProps {
  value: string;
  onChange: (value: string) => void;
  groups: SelectGroup<string>[];
  'aria-label': string;
  title?: string;
  disabled?: boolean;
  width?: number | string;
  fallbackLabel?: string;
  placeholder?: string;
  triggerStyle?: CSSProperties;
}

export function SearchSelect(props: SearchSelectProps) {
  const groups: SearchGroup[] = useMemo(
    () => props.groups.map((g) => ({ value: g.label, items: g.options.map((o) => ({ value: o.value, label: o.label, render: o.render })) })),
    [props.groups],
  );
  const all = useMemo(() => groups.flatMap((g) => g.items), [groups]);
  const current = all.find((i) => i.value === props.value) ?? null;
  const label = current?.label ?? props.fallbackLabel ?? props.value;
  return (
    <Combobox.Root<SearchItem>
      items={groups}
      value={current}
      onValueChange={(v) => {
        if (v) props.onChange(v.value);
      }}
      itemToStringLabel={(i) => i.label}
      isItemEqualToValue={(a, b) => a.value === b.value}
      disabled={props.disabled}
    >
      <Combobox.Trigger className="ui-select" aria-label={props['aria-label']} title={props.title} data-value={props.value} style={{ width: props.width, ...props.triggerStyle }}>
        <span className="ui-select__value">{label}</span>
        <span className="ui-select__icon">
          <ChevronDownIcon />
        </span>
      </Combobox.Trigger>
      <Combobox.Portal>
        <Combobox.Positioner className="ui-positioner" sideOffset={4} align="start">
          <Combobox.Popup className="ui-popup ui-listbox ui-listbox--search" aria-label={props['aria-label']}>
            <span className="ui-listbox__search">
              <SearchIcon />
              <Combobox.Input className="ui-listbox__search-input" placeholder={props.placeholder ?? 'Filter'} aria-label={`Filter ${props['aria-label']}`} />
            </span>
            <Combobox.Empty className="ui-listbox__empty">Nothing matches.</Combobox.Empty>
            <Combobox.List className="ui-listbox__list">
              {(group: SearchGroup) => (
                <Combobox.Group key={group.value} items={group.items} className="ui-listbox__group">
                  <Combobox.GroupLabel className="ui-listbox__group-label">{group.value}</Combobox.GroupLabel>
                  <Combobox.Collection>
                    {(item: SearchItem) => (
                      <Combobox.Item key={item.value} value={item} className="ui-option" data-value={item.value}>
                        <span className="ui-option__check">
                          <Combobox.ItemIndicator>
                            <CheckIcon />
                          </Combobox.ItemIndicator>
                        </span>
                        <span className="ui-option__text">{item.render ?? item.label}</span>
                      </Combobox.Item>
                    )}
                  </Combobox.Collection>
                </Combobox.Group>
              )}
            </Combobox.List>
          </Combobox.Popup>
        </Combobox.Positioner>
      </Combobox.Portal>
    </Combobox.Root>
  );
}
