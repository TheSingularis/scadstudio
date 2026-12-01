import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Menu } from '@base-ui/react/menu';
import { cx } from './Button';
import {
  applySuggestion,
  classifyValue,
  isNumberText,
  nameSuggestions,
  scrubSteps,
  stepNumberText,
  stepSize,
  valueProblem,
} from '../../valueField';

// M19a ValueField, the "variable field" (PLAN.md "Control set"). One field
// for every numeric parameter, position and pattern value. It edits
// OpenSCAD source text: a number, a variable name or any expression.
//
// - At rest it shows what the text is: a number plainly, a variable as a
//   chip with its value beside it, an expression as its result with a small
//   ƒ marker. Focused, it shows (and edits) the text itself.
// - Enter or leaving the field commits; Esc goes back. Text that isn't one
//   expression (or names an unknown variable) is never committed: the field
//   turns red and says why, and the file keeps the last good value.
// - ↑/↓ step a number by 1 (Shift 10, Alt 0.1); the wheel does too, but only
//   while the field is focused, so scrolling a window never changes a value.
//   A field bound to a variable steps the variable (after saying so once).
// - Dragging the label left or right scrubs a number; the file follows
//   live, and the whole drag is one undo step (onScrubStart / onScrubEnd).
// - ƒx inside the right edge: Make variable for a number; Go to variable
//   and Detach for a variable; Detach for an expression.
//
// The <input> always holds the real text (tests and screen readers read
// it); the at-rest view is drawn over it.

export interface ValueFieldProps {
  value: string | null;
  // What an unset field shows (the module's default).
  placeholder?: string;
  onCommit: (text: string) => void;
  'aria-label': string;
  // A visible label before the field; drag it to scrub.
  label?: ReactNode;
  labelWidth?: number;
  // An X/Y/Z axis tag inside the field (Vec3Field).
  axis?: 'X' | 'Y' | 'Z';
  // Names offered while typing.
  names?: readonly string[];
  // Every name in scope, to refuse unknown ones; null when not known.
  knownNames?: ReadonlySet<string> | null;
  // What a variable or an expression comes to, for the at-rest view.
  resolve?: (text: string) => string | null;
  readOnly?: boolean;
  disabled?: boolean;
  suffix?: string;
  title?: string;
  width?: number | string;
  min?: number;
  max?: number;
  // Commit even when the text didn't change (a default becoming passed).
  onMakeVariable?: () => void;
  makeVariableLabel?: string;
  onGoToVariable?: (name: string) => void;
  // Replace the text with this value (a variable's or expression's).
  onDetach?: (valueText: string) => void;
  // Step the variable a bound field reads; absent, a bound field doesn't step.
  onStepVariable?: (name: string, delta: number) => void;
  onScrubStart?: () => void;
  onScrubEnd?: () => void;
  testId?: string;
  className?: string;
  // Hand every keystroke to onCommit as typed (a tool window's draft, which
  // its preview checks), not only on Enter or leaving the field.
  live?: boolean;
  // Start in the invalid state with this message (the control gallery).
  initialError?: string;
  // A click on the label (no drag) does this instead of focusing the field
  // (the Variables panel renames). The label then acts as a button with
  // this accessible name and tooltip.
  onLabelClick?: () => void;
  labelTitle?: string;
}

// Names whose "steps change it everywhere" note was already shown.
const confirmedVariableSteps = new Set<string>();

const STEP_COMMIT_MS = 350;
const SCRUB_COMMIT_MS = 120;

export function ValueField(props: ValueFieldProps) {
  const { value, onCommit } = props;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [draft, setDraft] = useState(value ?? '');
  const draftRef = useRef(draft);
  draftRef.current = draft;
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState<string | null>(props.initialError ?? null);
  const [note, setNote] = useState<string | null>(null);
  const [typed, setTyped] = useState(false);
  // -1: nothing picked with the arrows yet (Enter then commits as typed).
  const [highlight, setHighlight] = useState(-1);
  const errorId = useId();
  const listId = useId();
  const editable = !props.readOnly && !props.disabled;

  // A new value from the file replaces the draft, unless it is being typed.
  const focusedRef = useRef(false);
  const scrubbingRef = useRef(false);
  const firstValue = useRef(true);
  useEffect(() => {
    if (firstValue.current) {
      firstValue.current = false;
      return;
    }
    if (focusedRef.current && !scrubbingRef.current) return;
    setDraft(value ?? '');
    setError(null);
  }, [value]);

  const committedRef = useRef(value);
  committedRef.current = value;
  const commit = useCallback(
    (text: string): boolean => {
      const t = text.trim();
      if (t === '' || t === (committedRef.current ?? '').trim()) {
        setError(null);
        return true;
      }
      const problem = valueProblem(t, props.knownNames ?? null);
      if (problem) {
        setError(problem);
        return false;
      }
      setError(null);
      committedRef.current = t;
      onCommit(t);
      return true;
    },
    [onCommit, props.knownNames],
  );

  // Arrow/wheel steps land in the draft at once and commit after a pause.
  const stepTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingVariableDelta = useRef<{ name: string; delta: number } | null>(null);
  const flushStep = useCallback(() => {
    if (stepTimer.current) clearTimeout(stepTimer.current);
    stepTimer.current = null;
    const pending = pendingVariableDelta.current;
    pendingVariableDelta.current = null;
    if (pending && pending.delta !== 0) props.onStepVariable?.(pending.name, Number(pending.delta.toFixed(6)));
    else if (!pending) commit(draftRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commit, props.onStepVariable]);
  useEffect(() => () => {
    if (stepTimer.current) clearTimeout(stepTimer.current);
  }, []);

  const shownText = draft !== '' ? draft : (value === null ? props.placeholder ?? '' : '');
  const kind = classifyValue(focused ? draft : value).kind;

  const step = useCallback(
    (direction: 1 | -1, mods: { shiftKey?: boolean; altKey?: boolean }) => {
      if (!editable) return;
      const delta = direction * stepSize(mods);
      const text = draftRef.current !== '' ? draftRef.current : value === null ? props.placeholder ?? '' : '';
      const k = classifyValue(text);
      if (k.kind === 'variable' && k.name && props.onStepVariable) {
        if (!confirmedVariableSteps.has(k.name)) {
          confirmedVariableSteps.add(k.name);
          setNote(`↑/↓ change ${k.name} everywhere it is used. Press again to step it.`);
          return;
        }
        setNote(null);
        const pending = pendingVariableDelta.current;
        pendingVariableDelta.current = { name: k.name, delta: (pending?.name === k.name ? pending.delta : 0) + delta };
      } else {
        const next = stepNumberText(text, delta, { min: props.min, max: props.max });
        if (next === null) return;
        setDraft(next);
        draftRef.current = next;
        setError(null);
      }
      if (stepTimer.current) clearTimeout(stepTimer.current);
      stepTimer.current = setTimeout(flushStep, STEP_COMMIT_MS);
    },
    [editable, value, props.placeholder, props.onStepVariable, props.min, props.max, flushStep],
  );

  // The wheel steps only while the field is focused (a non-passive listener
  // so the panel doesn't scroll at the same time).
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      if (document.activeElement !== el || e.deltaY === 0) return;
      e.preventDefault();
      step(e.deltaY < 0 ? 1 : -1, e);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [step]);

  const suggestions = focused && typed && props.names ? nameSuggestions(draft, props.names) : null;
  useEffect(() => setHighlight(-1), [suggestions?.prefix, suggestions?.matches.length]);

  const accept = (name: string) => {
    if (!suggestions) return;
    const next = applySuggestion(draft, suggestions.prefix, name);
    setDraft(next);
    setTyped(false);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (suggestions) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const n = suggestions.matches.length;
        setHighlight((h) => (h < 0 ? (e.key === 'ArrowDown' ? 0 : n - 1) : (h + (e.key === 'ArrowDown' ? 1 : -1) + n) % n));
        return;
      }
      if ((e.key === 'Tab' && !e.shiftKey) || (e.key === 'Enter' && highlight >= 0)) {
        e.preventDefault();
        accept(suggestions.matches[Math.max(0, highlight)]);
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        setTyped(false);
        return;
      }
    }
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      e.preventDefault();
      step(e.key === 'ArrowUp' ? 1 : -1, e);
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (stepTimer.current) flushStep();
      if (commit(draftRef.current)) inputRef.current?.blur();
      return;
    }
    if (e.key === 'Escape') {
      // Back to the file's value; the window's own Esc (close) waits.
      e.stopPropagation();
      if (stepTimer.current) clearTimeout(stepTimer.current);
      pendingVariableDelta.current = null;
      // Update the ref too: the blur below commits draftRef, which would
      // otherwise still hold the refused text and show its error again.
      setDraft(committedRef.current ?? '');
      draftRef.current = committedRef.current ?? '';
      setError(null);
      inputRef.current?.blur();
    }
  };

  // ---- Scrubbing by the label -------------------------------------------
  const scrub = useRef<{ pointerId: number; x: number; start: string; moved: boolean; lastCommit: number } | null>(null);
  const scrubTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrubbable = editable && props.label !== undefined && isNumberText(shownText);
  const onLabelPointerDown = (e: React.PointerEvent<HTMLSpanElement>) => {
    if (!scrubbable || e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    scrub.current = { pointerId: e.pointerId, x: e.clientX, start: shownText, moved: false, lastCommit: 0 };
  };
  const onLabelPointerMove = (e: React.PointerEvent<HTMLSpanElement>) => {
    const s = scrub.current;
    if (!s || s.pointerId !== e.pointerId) return;
    const steps = scrubSteps(e.clientX - s.x);
    if (steps === 0 && !s.moved) return;
    if (!s.moved) {
      s.moved = true;
      scrubbingRef.current = true;
      props.onScrubStart?.();
    }
    const next = stepNumberText(s.start, steps * stepSize(e), { min: props.min, max: props.max });
    if (next === null || next === draftRef.current) return;
    setDraft(next);
    draftRef.current = next;
    // Live, but not on every pixel.
    if (scrubTimer.current) return;
    const wait = Math.max(0, SCRUB_COMMIT_MS - (performance.now() - s.lastCommit));
    scrubTimer.current = setTimeout(() => {
      scrubTimer.current = null;
      if (scrub.current) scrub.current.lastCommit = performance.now();
      commit(draftRef.current);
    }, wait);
  };
  const onLabelPointerUp = (e: React.PointerEvent<HTMLSpanElement>) => {
    const s = scrub.current;
    if (!s || s.pointerId !== e.pointerId) return;
    scrub.current = null;
    e.currentTarget.releasePointerCapture(e.pointerId);
    if (!s.moved) {
      if (props.onLabelClick) props.onLabelClick();
      else inputRef.current?.focus();
      return;
    }
    if (scrubTimer.current) clearTimeout(scrubTimer.current);
    scrubTimer.current = null;
    commit(draftRef.current);
    scrubbingRef.current = false;
    props.onScrubEnd?.();
  };

  // ---- At-rest view -----------------------------------------------------
  const restKind = classifyValue(value).kind;
  const resolved = value !== null && (restKind === 'variable' || restKind === 'expression') ? (props.resolve?.(value) ?? null) : null;
  const showOverlay = !focused && !error && value !== null && draft === value && (restKind === 'variable' || (restKind === 'expression' && resolved !== null));
  const variableName = restKind === 'variable' ? classifyValue(value).name! : null;

  const fxActions: { label: string; run: () => void }[] = [];
  if (editable) {
    if ((kind === 'literal' || kind === 'unset') && props.onMakeVariable) fxActions.push({ label: 'Make variable', run: props.onMakeVariable });
    if (restKind === 'variable' && variableName && props.onGoToVariable) fxActions.push({ label: `Go to ${variableName}`, run: () => props.onGoToVariable!(variableName) });
    if ((restKind === 'variable' || restKind === 'expression') && resolved !== null && isNumberText(resolved) && props.onDetach)
      fxActions.push({ label: `Detach (use ${resolved})`, run: () => props.onDetach!(resolved) });
  }
  const makeOnly = fxActions.length === 1 && fxActions[0].label === 'Make variable';

  const style: CSSProperties = { width: props.width };
  return (
    <span className={cx('ui-value', props.className)} data-testid={props.testId}>
      {props.label !== undefined && (
        <span
          className={cx('ui-value__label', scrubbable && 'ui-value__label--scrub', value === null && 'ui-value__label--unset')}
          style={props.labelWidth ? { width: props.labelWidth } : undefined}
          onPointerDown={onLabelPointerDown}
          onPointerMove={onLabelPointerMove}
          onPointerUp={onLabelPointerUp}
          onPointerCancel={onLabelPointerUp}
          title={[props.labelTitle, scrubbable ? 'Drag left or right to change the value' : null].filter(Boolean).join('. ') || undefined}
          onClick={!scrubbable && editable && props.onLabelClick ? props.onLabelClick : undefined}
          role={props.onLabelClick ? 'button' : undefined}
          tabIndex={props.onLabelClick && editable ? 0 : undefined}
          aria-disabled={props.onLabelClick && !editable ? true : undefined}
          onKeyDown={
            props.onLabelClick
              ? (e) => {
                  if (editable && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    props.onLabelClick!();
                  }
                }
              : undefined
          }
        >
          {props.label}
        </span>
      )}
      <span className="ui-value__col">
        <span
          className="ui-field"
          data-kind={kind}
          data-invalid={error ? 'true' : undefined}
          data-readonly={props.readOnly ? 'true' : undefined}
          data-focused={focused ? 'true' : undefined}
          data-overlay={showOverlay ? 'true' : undefined}
          style={style}
        >
          {props.axis && (
            <span className={`ui-field__axis ui-field__axis--${props.axis.toLowerCase()}`} aria-hidden>
              {props.axis}
            </span>
          )}
          <input
            ref={inputRef}
            type="text"
            inputMode="decimal"
            spellCheck={false}
            autoComplete="off"
            className="ui-field__input"
            aria-label={props['aria-label']}
            title={props.title}
            aria-invalid={error ? true : undefined}
            aria-describedby={error || note ? errorId : undefined}
            aria-autocomplete={props.names ? 'list' : undefined}
            aria-controls={suggestions ? listId : undefined}
            aria-expanded={props.names ? !!suggestions : undefined}
            role={props.names ? 'combobox' : undefined}
            readOnly={props.readOnly}
            disabled={props.disabled}
            value={draft}
            placeholder={value === null ? props.placeholder : undefined}
            onChange={(e) => {
              setDraft(e.target.value);
              setTyped(true);
              if (error) setError(null);
              if (props.live) props.onCommit(e.target.value);
            }}
            onFocus={(e) => {
              focusedRef.current = true;
              setFocused(true);
              setTyped(false);
              e.currentTarget.select();
            }}
            onBlur={() => {
              focusedRef.current = false;
              setFocused(false);
              setTyped(false);
              setNote(null);
              if (stepTimer.current) flushStep();
              else commit(draftRef.current);
            }}
            onKeyDown={onKeyDown}
          />
          {showOverlay && (
            <span className="ui-field__display" aria-hidden>
              {restKind === 'variable' ? (
                <>
                  <span className="ui-chip">{variableName}</span>
                  {resolved !== null && <span className="ui-field__faint">{resolved}</span>}
                </>
              ) : (
                <>
                  <span className="ui-field__fmark">ƒ</span>
                  <span>{resolved}</span>
                </>
              )}
            </span>
          )}
          {props.suffix && <span className="ui-field__suffix">{props.suffix}</span>}
          {fxActions.length > 0 &&
            (makeOnly ? (
              <button
                type="button"
                className="ui-field__fx make-variable"
                aria-label={props.makeVariableLabel ?? `Make ${props['aria-label']} a variable`}
                title="Make variable: name this value at the top of the file and use the name here"
                onMouseDown={(e) => e.preventDefault()}
                onClick={fxActions[0].run}
              >
                ƒx
              </button>
            ) : (
              <Menu.Root>
                <Menu.Trigger
                  className="ui-field__fx"
                  aria-label={`${props['aria-label']} options`}
                  title={variableName ? `Set by ${variableName}` : 'Set by an expression'}
                >
                  ƒx
                </Menu.Trigger>
                <Menu.Portal>
                  <Menu.Positioner className="ui-positioner" sideOffset={4} align="end">
                    <Menu.Popup className="ui-popup ui-menu">
                      {fxActions.map((a) => (
                        <Menu.Item key={a.label} className="ui-menu__item" onClick={a.run}>
                          {a.label}
                        </Menu.Item>
                      ))}
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.Root>
            ))}
        </span>
        {(error || note) && (
          <span id={errorId} role={error ? 'alert' : 'note'} className={cx('ui-field__message', error && 'ui-field__message--error')}>
            {error ?? note}
          </span>
        )}
      </span>
      {suggestions && <Suggestions anchor={inputRef.current} id={listId} matches={suggestions.matches} highlight={highlight} onPick={accept} />}
    </span>
  );
}

// The variable names offered under a field, in a portal (window bodies
// scroll and would clip it).
function Suggestions({ anchor, id, matches, highlight, onPick }: { anchor: HTMLElement | null; id: string; matches: string[]; highlight: number; onPick: (name: string) => void }) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useLayoutEffect(() => {
    setRect(anchor?.getBoundingClientRect() ?? null);
  }, [anchor, matches.length]);
  if (!rect) return null;
  return createPortal(
    <div
      id={id}
      role="listbox"
      aria-label="Variables"
      className="ui-popup ui-suggestions"
      style={{ position: 'fixed', left: rect.left, top: rect.bottom + 4, minWidth: rect.width }}
      onMouseDown={(e) => e.preventDefault()}
    >
      {matches.map((m, i) => (
        <div key={m} role="option" aria-selected={i === highlight} className="ui-option" data-highlighted={i === highlight ? '' : undefined} onClick={() => onPick(m)}>
          <span className="ui-chip">{m}</span>
        </div>
      ))}
    </div>,
    document.body,
  );
}

// Three ValueFields for an [x, y, z] value, with axis-colored tags.
export interface Vec3FieldProps {
  value: [string, string, string] | null;
  placeholder?: [string, string, string];
  onCommit: (parts: [string, string, string]) => void;
  'aria-label': string;
  names?: readonly string[];
  knownNames?: ReadonlySet<string> | null;
  resolve?: (text: string) => string | null;
  disabled?: boolean;
  readOnly?: boolean;
  titles?: [string | undefined, string | undefined, string | undefined];
  onScrubStart?: () => void;
  onScrubEnd?: () => void;
  onStepVariable?: (name: string, delta: number) => void;
  // Lowest value stepping goes to, on every axis (a size can't be negative).
  min?: number;
}

export function Vec3Field(props: Vec3FieldProps) {
  const axes = ['X', 'Y', 'Z'] as const;
  return (
    <span className="ui-vec3" role="group" aria-label={props['aria-label']}>
      {axes.map((axis, k) => (
        <ValueField
          key={axis}
          axis={axis}
          aria-label={`${props['aria-label']} ${axis}`}
          value={props.value ? props.value[k] : null}
          placeholder={props.placeholder?.[k] ?? axis}
          names={props.names}
          knownNames={props.knownNames}
          resolve={props.resolve}
          disabled={props.disabled}
          readOnly={props.readOnly}
          title={props.titles?.[k]}
          onScrubStart={props.onScrubStart}
          onScrubEnd={props.onScrubEnd}
          onStepVariable={props.onStepVariable}
          min={props.min}
          onCommit={(text) => {
            const base = props.value ?? props.placeholder ?? ['0', '0', '0'];
            const next = [...base] as [string, string, string];
            next[k] = text;
            props.onCommit(next);
          }}
        />
      ))}
    </span>
  );
}
