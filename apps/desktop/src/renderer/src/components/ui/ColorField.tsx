import { Popover } from '@base-ui/react/popover';
import { useState } from 'react';
import { NAMED_COLORS } from '../../namedColors';
import { ChevronDownIcon } from './icons';

// M19a ColorField: a swatch button that opens a popover with OpenSCAD's
// common named colors, a hex field and the system picker. Replaces the bare
// <input type="color">, which can't show (or choose) named colors.

// A palette of names OpenSCAD's color() takes, roughly by hue.
export const PALETTE_NAMES = [
  'red', 'crimson', 'orangered', 'orange', 'goldenrod', 'gold', 'yellow', 'yellowgreen',
  'green', 'seagreen', 'teal', 'turquoise', 'steelblue', 'royalblue', 'blue', 'navy',
  'purple', 'magenta', 'hotpink', 'pink', 'saddlebrown', 'tan', 'white', 'silver',
  'gray', 'dimgray', 'black', 'wheat',
] as const;

export function namedHex(name: string): string | null {
  const v = NAMED_COLORS[name.toLowerCase()];
  return v === undefined ? null : `#${v.toString(16).padStart(6, '0')}`;
}

export interface ColorFieldProps {
  // The current color as #rrggbb, or null for none (the default color).
  hex: string | null;
  // How the code writes it now ("steelblue", [1, 0, 0]), for the button.
  text: string | null;
  onPickHex: (hex: string) => void;
  onPickName: (name: string) => void;
  onClear?: () => void;
  'aria-label': string;
  disabled?: boolean;
}

export function ColorField(props: ColorFieldProps) {
  const [open, setOpen] = useState(false);
  const [hexDraft, setHexDraft] = useState('');
  return (
    <Popover.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setHexDraft(props.hex ?? '');
      }}
    >
      <Popover.Trigger className="ui-color" aria-label={props['aria-label']} disabled={props.disabled}>
        <span className="ui-color__swatch" data-empty={props.hex ? undefined : 'true'} style={props.hex ? { background: props.hex } : undefined} />
        <span className="ui-color__text">{props.text ?? 'default'}</span>
        <ChevronDownIcon />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner className="ui-positioner" sideOffset={4} align="start">
          <Popover.Popup className="ui-popup ui-color-popup" aria-label="Choose a color">
            <div className="ui-color-popup__grid" role="group" aria-label="Named colors">
              {PALETTE_NAMES.map((name) => {
                const hex = namedHex(name)!;
                return (
                  <button
                    key={name}
                    type="button"
                    className="ui-color-popup__swatch"
                    style={{ background: hex }}
                    aria-label={name}
                    title={`color("${name}")`}
                    aria-pressed={props.text === `"${name}"`}
                    onClick={() => {
                      props.onPickName(name);
                      setOpen(false);
                    }}
                  />
                );
              })}
            </div>
            <form
              className="ui-color-popup__row"
              onSubmit={(e) => {
                e.preventDefault();
                const t = hexDraft.trim();
                const m = /^#?([0-9a-f]{6})$/i.exec(t);
                if (m) {
                  props.onPickHex(`#${m[1].toLowerCase()}`);
                  setOpen(false);
                } else if (namedHex(t.replace(/^"|"$/g, ''))) {
                  props.onPickName(t.replace(/^"|"$/g, '').toLowerCase());
                  setOpen(false);
                }
              }}
            >
              <input type="text" aria-label="Color hex or name" className="ui-mono" value={hexDraft} placeholder="Hex or a name" onChange={(e) => setHexDraft(e.target.value)} />
              <label className="ui-color-popup__picker" title="Pick any color">
                <input
                  type="color"
                  aria-label="Color"
                  value={props.hex ?? namedHex('gray')!}
                  onChange={(e) => {
                    setHexDraft(e.target.value);
                    props.onPickHex(e.target.value);
                  }}
                />
              </label>
            </form>
            {props.onClear && props.hex && (
              <button
                type="button"
                className="ui-btn ui-btn--ghost ui-btn--sm"
                onClick={() => {
                  props.onClear!();
                  setOpen(false);
                }}
              >
                Clear color (use the default)
              </button>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
