import { useState, type ReactNode } from 'react';
import { Menu } from '@base-ui/react/menu';
import type { ModuleVariables, VariableInfo } from '../variables';
import { Button } from './ui/Button';
import { ValueField } from './ui/ValueField';
import { Select } from './ui/Select';
import { Callout } from './ui/misc';
import { CloseIcon, MoreIcon, PlusIcon } from './ui/icons';

// M19a (PLAN.md "Design language and base UI", step 3): each row is
// name · value field · usage count · ⋯ menu. The count expands to the
// assignment's line and the lines that use it; the menu has Go to line,
// Used on lines, Rename and Delete.
//
// M11: the variables sidebar (PLAN.md M11 decisions 1, 2 and 7). Lists the
// file's top-level variables grouped by their Customizer tab, each with a
// widget for its value (a Customizer slider or dropdown when the file
// declares one), where it's used, rename and delete. Expressions show what
// they come to and edit as text.
//
// Scopes are visible (Jordan, 2026-11-25): the file's own variables, the
// variables of the module the cursor or drill-in is inside (its parameters
// read-only, since callers set them), and variables from included files
// (read-only here; open the file to edit them).

// Which assignment block a variable lives in: the file's top level, or a
// module body (by the definition's start offset in the document).
export type VariableScope = { kind: 'file' } | { kind: 'module'; definitionStart: number };

export interface ModuleSection extends Omit<ModuleVariables, 'body'> {
  // A library module (drilled into from a call): shown, not editable.
  file: string | null;
}

export interface IncludedSection {
  path: string;
  via: string;
  variables: VariableInfo[];
  // Names this file assigns again (OpenSCAD keeps the last assignment), by
  // the line (zero-based) of the document's assignment.
  overridden: Map<string, number>;
}

export interface VariablesPanelProps {
  variables: VariableInfo[];
  module: ModuleSection | null;
  included: IncludedSection[];
  readOnly: boolean;
  onSetValue: (variable: VariableInfo, valueText: string, scope: VariableScope) => void;
  onAdd: (name: string, valueText: string) => string | null;
  onRename: (variable: VariableInfo, newName: string, scope: VariableScope) => string | null;
  onDelete: (variable: VariableInfo, inline: boolean, scope: VariableScope) => void;
  onReveal: (start: number, end: number) => void;
  onOpenFile: (path: string) => void;
  onClose: () => void;
  // M19a: what the value fields share with the rest of the app (name
  // suggestions, known names, what a name comes to, scrub undo grouping).
  valueProps?: VariableValueProps;
}

export interface VariableValueProps {
  names?: readonly string[];
  knownNames?: ReadonlySet<string> | null;
  resolve?: (text: string) => string | null;
  onStepVariable?: (name: string, delta: number) => void;
  onGoToVariable?: (name: string) => void;
  onScrubStart?: () => void;
  onScrubEnd?: () => void;
}

const FILE_SCOPE: VariableScope = { kind: 'file' };

function baseName(path: string): string {
  return path.split(/[\\/]/).pop() ?? path;
}

function SectionTitle({ children, title }: { children: ReactNode; title?: string }) {
  return (
    <div className="ui-section-head vars__section-head" title={title}>
      {children}
    </div>
  );
}

function commitOnEnter(e: React.KeyboardEvent<HTMLInputElement>) {
  if (e.key === 'Enter') e.currentTarget.blur();
  if (e.key === 'Escape') {
    e.currentTarget.value = e.currentTarget.defaultValue;
    e.currentTarget.blur();
  }
}

function ValueControl({
  v,
  disabled,
  onCommit,
  valueProps,
  fileScope,
  onRename,
}: {
  v: VariableInfo;
  disabled: boolean;
  onCommit: (text: string) => void;
  valueProps?: VariableValueProps;
  fileScope: boolean;
  // Set for the plain value field: its label is the variable's name, which
  // scrubs the value when dragged and renames when clicked.
  onRename?: () => void;
}) {
  const label = `Variable ${v.name}`;
  const a = v.annotation;
  if (v.literal && v.shape === 'bool') {
    return <input type="checkbox" aria-label={label} disabled={disabled} checked={v.valueText === 'true'} onChange={(e) => onCommit(e.target.checked ? 'true' : 'false')} />;
  }
  if (v.literal && a?.kind === 'choice') {
    const isString = v.shape === 'string';
    const current = isString ? v.valueText.slice(1, -1) : v.valueText;
    return (
      <Select
        aria-label={label}
        size="sm"
        disabled={disabled}
        value={current}
        fallbackLabel={a.options.some((o) => o.value === current) ? undefined : current}
        onChange={(next) => onCommit(isString ? JSON.stringify(next) : next)}
        options={a.options.map((o) => ({ value: o.value, label: o.label }))}
        width={120}
      />
    );
  }
  // What the field shows at rest for this variable's own expression; any
  // other text (while typing) goes to the app's resolver.
  const resolve = (text: string) => {
    if (text.trim() === v.valueText.trim() && v.display !== null) return v.display;
    return valueProps?.resolve?.(text) ?? null;
  };
  return (
    <ValueField
      aria-label={label}
      label={onRename ? v.name : undefined}
      onLabelClick={onRename}
      labelTitle={disabled ? undefined : `Click to rename ${v.name} (and every use of it)`}
      className={onRename ? 'var-row__field' : undefined}
      value={v.valueText}
      readOnly={disabled}
      onCommit={onCommit}
      names={valueProps?.names}
      // A module's locals can name its parameters, which the file-level list
      // doesn't know: don't refuse names there.
      knownNames={fileScope ? valueProps?.knownNames : null}
      resolve={resolve}
      onStepVariable={valueProps?.onStepVariable}
      onGoToVariable={valueProps?.onGoToVariable}
      onDetach={disabled ? undefined : onCommit}
      onScrubStart={valueProps?.onScrubStart}
      onScrubEnd={valueProps?.onScrubEnd}
    />
  );
}

function Slider({ v, disabled, onCommit }: { v: VariableInfo; disabled: boolean; onCommit: (text: string) => void }) {
  const a = v.annotation;
  if (!(v.literal && v.shape === 'number' && a?.kind === 'slider')) return null;
  return (
    <input
      type="range"
      className="var-row__slider"
      aria-label={`Variable ${v.name} slider`}
      disabled={disabled}
      min={a.min}
      max={a.max}
      step={a.step ?? 'any'}
      key={v.valueText}
      defaultValue={Number(v.valueText)}
      // Commit on release only: every change re-renders every part.
      onPointerUp={(e) => onCommit(e.currentTarget.value)}
      onKeyUp={(e) => onCommit(e.currentTarget.value)}
    />
  );
}

interface RowOptions {
  scope: VariableScope;
  // Shown only (an included file's, or a library module's).
  locked: boolean;
  // An included file: its line button opens the file instead.
  file?: string;
  note?: string | null;
}

function VariableRow({ v, props, opts }: { v: VariableInfo; props: VariablesPanelProps; opts: RowOptions }) {
  const readOnly = props.readOnly || opts.locked;
  const [renaming, setRenaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const usedIn = [...new Set(v.uses.map((u) => u.line + 1))];
  // A checkbox or Customizer dropdown keeps a separate name button; every
  // other value is a ValueField whose label is the name.
  const namedField = !(v.literal && (v.shape === 'bool' || v.annotation?.kind === 'choice'));
  const goToAssignment = () => (opts.file ? props.onOpenFile(opts.file) : props.onReveal(v.statementStart, v.statementEnd));
  const lineLabel = opts.file ? `${baseName(opts.file)}:${v.line + 1}` : `Line ${v.line + 1}`;
  const askDelete = () => (v.uses.length > 0 ? setConfirmDelete(true) : props.onDelete(v, false, opts.scope));
  return (
    <div data-testid={`variable-${v.name}`} className="var-row">
      <div className="var-row__main">
        {renaming ? (
          <input
            type="text"
            className="var-row__rename"
            aria-label={`New name for ${v.name}`}
            autoFocus
            defaultValue={v.name}
            onBlur={(e) => {
              setRenaming(false);
              const next = e.target.value.trim();
              if (next !== v.name && next !== '') setError(props.onRename(v, next, opts.scope));
            }}
            onKeyDown={commitOnEnter}
          />
        ) : namedField ? (
          // M19a (Jordan, 2026-12-01): drag the name to scrub the value; a
          // click still renames.
          <ValueControl
            v={v}
            disabled={readOnly}
            onCommit={(t) => props.onSetValue(v, t, opts.scope)}
            valueProps={props.valueProps}
            fileScope={opts.scope.kind === 'file'}
            onRename={() => setRenaming(true)}
          />
        ) : (
          <button className="var-row__name variable-name" title={readOnly ? v.name : `Rename ${v.name} (and every use of it)`} disabled={readOnly} onClick={() => setRenaming(true)}>
            {v.name}
          </button>
        )}
        {!namedField && (
          <span className="var-row__value">
            <ValueControl v={v} disabled={readOnly} onCommit={(t) => props.onSetValue(v, t, opts.scope)} valueProps={props.valueProps} fileScope={opts.scope.kind === 'file'} />
          </span>
        )}
        <button
          className="var-row__uses"
          aria-expanded={expanded}
          aria-label={`${v.name}: ${usedIn.length === 0 ? 'not used' : `used on ${usedIn.length} line${usedIn.length > 1 ? 's' : ''}`}`}
          title={usedIn.length === 0 ? 'Not used. Show where it is assigned' : 'Show where it is assigned and used'}
          onClick={() => setExpanded((x) => !x)}
        >
          {usedIn.length === 0 ? '0' : `×${usedIn.length}`}
        </button>
        <Menu.Root>
          <Menu.Trigger className="ui-btn ui-btn--ghost ui-btn--icon ui-btn--sm" aria-label={`More for ${v.name}`}>
            <MoreIcon />
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Positioner className="ui-positioner" sideOffset={4} align="end">
              <Menu.Popup className="ui-popup ui-menu">
                <Menu.Item className="ui-menu__item" onClick={goToAssignment}>
                  {opts.file ? `Open ${baseName(opts.file)}` : `Go to line ${v.line + 1}`}
                </Menu.Item>
                <Menu.Item className="ui-menu__item" onClick={() => setExpanded(true)} disabled={usedIn.length === 0}>
                  {usedIn.length === 0 ? 'Not used' : `Used on line${usedIn.length > 1 ? 's' : ''} ${usedIn.join(', ')}`}
                </Menu.Item>
                {!readOnly && (
                  <>
                    <Menu.Separator className="ui-menu__separator" />
                    <Menu.Item className="ui-menu__item" onClick={() => setRenaming(true)}>
                      Rename
                    </Menu.Item>
                    <Menu.Item className="ui-menu__item ui-menu__item--danger" onClick={askDelete}>
                      Delete
                    </Menu.Item>
                  </>
                )}
              </Menu.Popup>
            </Menu.Positioner>
          </Menu.Portal>
        </Menu.Root>
      </div>
      <Slider v={v} disabled={readOnly} onCommit={(t) => props.onSetValue(v, t, opts.scope)} />
      {v.description && <div className="var-row__desc">{v.description}</div>}
      {opts.note && <div className="var-row__warn">{opts.note}</div>}
      {v.reassigned && (
        <div className="var-row__warn" title="OpenSCAD uses the last assignment of a name">
          Assigned twice
        </div>
      )}
      {expanded && (
        <div className="var-row__detail">
          <Button variant="link" onClick={goToAssignment} title={opts.file ? `Open ${baseName(opts.file)} to edit this variable` : 'Show the assignment in the editor'}>
            {lineLabel}
          </Button>
          {usedIn.length > 0 ? (
            <span>
              · used on line{usedIn.length > 1 ? 's' : ''}{' '}
              {usedIn.map((line, i) => {
                const use = v.uses.find((u) => u.line + 1 === line)!;
                return (
                  <span key={line}>
                    {i > 0 && ', '}
                    <Button variant="link" onClick={() => props.onReveal(use.start, use.end)} title="Show this use in the editor">
                      {line}
                    </Button>
                  </span>
                );
              })}
            </span>
          ) : (
            <span className="ui-faint">· not used</span>
          )}
        </div>
      )}
      {confirmDelete && (
        <Callout tone="warning" role="alert">
          <span>
            {v.name} is used in {v.uses.length} place{v.uses.length > 1 ? 's' : ''} (line{usedIn.length > 1 ? 's' : ''} {usedIn.join(', ')}).
          </span>
          <span className="var-row__confirm">
            <Button
              size="sm"
              variant="primary"
              onClick={() => {
                setConfirmDelete(false);
                props.onDelete(v, true, opts.scope);
              }}
              title={`Replace each use with ${v.valueText}, then delete it`}
            >
              Inline its value and delete
            </Button>
            <Button size="sm" onClick={() => setConfirmDelete(false)}>
              Cancel
            </Button>
          </span>
        </Callout>
      )}
      {error && (
        <Callout tone="error" role="alert">
          {error}
        </Callout>
      )}
    </div>
  );
}

function AddVariable({ props, open, setOpen }: { props: VariablesPanelProps; open: boolean; setOpen: (open: boolean) => void }) {
  const [error, setError] = useState<string | null>(null);
  if (!open) return null;
  return (
    <form
      className="vars__add"
      aria-label="Add variable"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const err = props.onAdd(String(data.get('name') ?? '').trim(), String(data.get('value') ?? '').trim() || '0');
        setError(err);
        if (!err) setOpen(false);
      }}
    >
      <span className="vars__add-fields">
        <input name="name" aria-label="New variable name" placeholder="name" autoFocus />
        <span className="ui-faint">=</span>
        <input name="value" aria-label="New variable value" placeholder="0" />
      </span>
      <span className="vars__add-actions">
        <Button type="submit" variant="primary" size="sm">
          Add
        </Button>
        <Button type="button" size="sm" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </span>
      {error && (
        <Callout tone="error" role="alert">
          {error}
        </Callout>
      )}
    </form>
  );
}

export function VariablesPanel(props: VariablesPanelProps) {
  const [adding, setAdding] = useState(false);
  const groups = new Map<string, VariableInfo[]>();
  for (const v of props.variables) {
    const list = groups.get(v.group) ?? [];
    list.push(v);
    groups.set(v.group, list);
  }
  return (
    <aside aria-label="Variables" className="vars">
      <div className="vars__head">
        <span className="vars__title">Variables</span>
        <Button size="sm" variant="ghost" icon={<PlusIcon />} disabled={props.readOnly} onClick={() => setAdding(true)} title="Add a variable to the top of the file">
          Add
        </Button>
        <Button size="sm" variant="ghost" iconOnly icon={<CloseIcon />} onClick={props.onClose} title="Hide the variables panel" aria-label="Hide variables" />
      </div>
      <div className="vars__body">
        <AddVariable props={props} open={adding} setOpen={setAdding} />
        {(props.module || props.included.length > 0) && <SectionTitle>This file</SectionTitle>}
        {props.variables.length === 0 && <div className="vars__empty">No variables yet. Add one, or use ƒx next to a number in the Properties window.</div>}
        {[...groups.entries()].map(([group, vars]) => (
          <section key={group} aria-label={`${group} variables`}>
            {(groups.size > 1 || group !== 'Parameters') && (
              <SectionTitle title={group.toLowerCase() === 'hidden' ? 'Hidden from OpenSCAD’s Customizer' : 'A Customizer tab'}>{group}</SectionTitle>
            )}
            {vars.map((v) => (
              <VariableRow key={`${v.name}:${v.statementStart}`} v={v} props={props} opts={{ scope: FILE_SCOPE, locked: false }} />
            ))}
          </section>
        ))}
        {props.module && <ModuleScopeSection section={props.module} props={props} />}
        {props.included.map((inc) => (
          <section key={inc.path} aria-label={`Variables from ${baseName(inc.path)}`}>
            <SectionTitle title={`Brought in by include <${inc.via}>: read-only here`}>
              <span className="vars__section-name">From {baseName(inc.path)}</span>
              <Button variant="link" onClick={() => props.onOpenFile(inc.path)}>
                Open
              </Button>
            </SectionTitle>
            {inc.variables.length === 0 && <div className="vars__empty">No variables.</div>}
            {inc.variables.map((v) => {
              const line = inc.overridden.get(v.name);
              return (
                <VariableRow
                  key={`${v.name}:${v.statementStart}`}
                  v={v}
                  props={props}
                  opts={{ scope: FILE_SCOPE, locked: true, file: inc.path, note: line !== undefined ? `Assigned again in this file (line ${line + 1}); OpenSCAD uses the last assignment.` : null }}
                />
              );
            })}
          </section>
        ))}
      </div>
    </aside>
  );
}

function ModuleScopeSection({ section, props }: { section: ModuleSection; props: VariablesPanelProps }) {
  const scope: VariableScope = { kind: 'module', definitionStart: section.definitionStart };
  const locked = section.file !== null;
  return (
    <section aria-label={`Variables inside ${section.name}()`}>
      <SectionTitle title="Only this module sees these">
        <span className="vars__section-name">
          Inside {section.name}()
          {section.file && <span className="ui-faint"> · {baseName(section.file)}</span>}
        </span>
      </SectionTitle>
      {section.parameters.map((p) => (
        <div key={`param:${p.name}`} data-testid={`parameter-${p.name}`} className="var-param" title="A parameter: each call sets it, so it is edited at the call">
          <span className="var-param__name">{p.name}</span>
          {p.defaultText !== null && <code className="var-param__default">{p.defaultText}</code>}
          <span className="var-param__kind">parameter{p.defaultText !== null ? ', default' : ''}</span>
        </div>
      ))}
      {section.variables.map((v) => (
        <VariableRow key={`${v.name}:${v.statementStart}`} v={v} props={props} opts={{ scope, locked, file: section.file ?? undefined }} />
      ))}
      {section.parameters.length === 0 && section.variables.length === 0 && <div className="vars__empty">No parameters or variables.</div>}
    </section>
  );
}
