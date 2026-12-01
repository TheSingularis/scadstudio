import { SELECTED_MESH_COLOR, OPERAND_MESH_COLOR } from './Viewport';
import type { Edge } from '../extents';
import { FloatingWindow, WindowRow } from './FloatingWindow';
import { Button } from './ui/Button';
import { ToggleGroup } from './ui/ToggleGroup';
import { ValueField } from './ui/ValueField';
import { Badge, Callout } from './ui/misc';
import {
  BOOLEAN_LABELS,
  booleanParts,
  toolTitle,
  withBooleanOp,
  type BooleanToolState,
  type ExtrudeToolState,
  type PatternToolState,
  type RelateToolState,
  type ToolState,
} from '../toolWindows';
import type { BooleanOp, ExtrudeOp } from '../targetedPatch';

export type { RelateKind, ToolState } from '../toolWindows';

// M11 tool panel, M10b floating window: Distance, Align, Pattern, the
// booleans and the extrudes. Tool-first, like Onshape's feature dialogs:
// each part slot is labeled, shows which part fills it in the same color
// the viewport highlights it in, and is re-picked by clicking the slot and
// then a part. Nothing is written until Apply.

export interface ToolPanelProps {
  tool: ToolState;
  labelOf: (index: number | null) => string | null;
  onChange: (tool: ToolState) => void;
  onApply: () => void;
  onCancel: () => void;
  // What Apply would write, or why it can't.
  preview: { ok: true; lines: string[]; notes: string[] } | { ok: false; reason: string } | null;
  // Pattern: whether the part's width is known (the gap option needs it).
  gapAvailable?: boolean;
  // Extrude: Apply with an empty profile inserts a new default extrusion.
  applyLabel?: string;
}

const AXES = ['X', 'Y', 'Z'] as const;
const EDGES: { edge: Edge; label: string }[] = [
  { edge: 'min', label: 'min' },
  { edge: 'center', label: 'center' },
  { edge: 'max', label: 'max' },
];

function SlotButton({
  label,
  color,
  part,
  active,
  onPick,
  hint = 'click a part…',
}: {
  label: string;
  color: string;
  part: string | null;
  active: boolean;
  onPick: () => void;
  hint?: string;
}) {
  return (
    <button
      data-testid={`slot-${label.toLowerCase().replace(/\s+/g, '-')}`}
      className="ui-slot"
      onClick={onPick}
      aria-pressed={active}
      title={active ? 'Click a part in the viewport' : `Click, then click a part to set "${label}"`}
      // The part's highlight color in the viewport (a model color, not a theme one).
      style={{ ['--slot-color' as string]: color }}
    >
      <span className="ui-slot__dot" />
      <span className="ui-slot__label">{label}</span>
      <span className={part || active ? 'ui-slot__part' : 'ui-slot__part ui-slot__part--empty'}>{active ? hint : (part ?? 'none')}</span>
    </button>
  );
}

// The old Choice, now the shared segmented control.
function Choice<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return <ToggleGroup label={label} size="sm" value={value} options={options} onChange={onChange} />;
}

const experimentalBadge = (
  <Badge
    tone="experimental"
    role="note"
    testId="tool-experimental"
    title="Distance and Align will be redone with a real constraint solver (picking faces, with dimension lines). What they write stays plain OpenSCAD and keeps working."
  >
    Experimental
  </Badge>
);

// A tool window's number: edited live (the preview below follows each
// keystroke), stepped with the arrows, scrubbed by its row label.
function ToolNumber({ label, value, onChange, placeholder, suffix, title, min }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; suffix?: string; title?: string; min?: number }) {
  return <ValueField aria-label={label} value={value} live onCommit={onChange} placeholder={placeholder} suffix={suffix} title={title} width={96} min={min} />;
}

function RelateFields({ tool, labelOf, onChange }: { tool: RelateToolState; labelOf: ToolPanelProps['labelOf']; onChange: (t: ToolState) => void }) {
  return (
    <>
      <SlotButton label="Move" color={SELECTED_MESH_COLOR} part={labelOf(tool.move)} active={tool.picking === 'move'} onPick={() => onChange({ ...tool, picking: 'move' })} />
      <SlotButton
        label="Relative to"
        color={OPERAND_MESH_COLOR}
        part={labelOf(tool.reference)}
        active={tool.picking === 'reference'}
        onPick={() => onChange({ ...tool, picking: 'reference' })}
      />
      <WindowRow label="Axis">
        <Choice label="Axis" value={tool.axis} options={AXES.map((a, i) => ({ value: i as 0 | 1 | 2, label: a }))} onChange={(axis) => onChange({ ...tool, axis })} />
      </WindowRow>
      <WindowRow label="Move's">
        <Choice label="Move edge" value={tool.moveEdge} options={EDGES.map((e) => ({ value: e.edge, label: e.label }))} onChange={(moveEdge) => onChange({ ...tool, moveEdge })} />
      </WindowRow>
      <WindowRow label="at reference's">
        <Choice
          label="Reference edge"
          value={tool.referenceEdge}
          options={EDGES.map((e) => ({ value: e.edge, label: e.label }))}
          onChange={(referenceEdge) => onChange({ ...tool, referenceEdge })}
        />
      </WindowRow>
      <WindowRow label={tool.kind === 'distance' ? 'Distance' : 'Offset'}>
        <ToolNumber label="Offset" value={tool.offset} onChange={(offset) => onChange({ ...tool, offset })} />
      </WindowRow>
      <WindowRow label="as variable" title="Write the offset as a named variable (leave empty to write the number inline)">
        <input aria-label="Offset variable name" type="text" className="ui-text-sm" placeholder="(inline)" value={tool.offsetName} onChange={(e) => onChange({ ...tool, offsetName: e.target.value })} />
      </WindowRow>
      <label className="ui-check" title="Name the reference's position and the sizes the expression reads as variables, so the moved part follows when they change">
        <input type="checkbox" checked={tool.follow} onChange={(e) => onChange({ ...tool, follow: e.target.checked })} />
        Follow changes
      </label>
    </>
  );
}

function PatternFields({ tool, labelOf, onChange, gapAvailable }: { tool: PatternToolState; labelOf: ToolPanelProps['labelOf']; onChange: (t: ToolState) => void; gapAvailable?: boolean }) {
  return (
    <>
      <SlotButton label="Part" color={SELECTED_MESH_COLOR} part={labelOf(tool.part)} active={tool.picking === 'part'} onPick={() => onChange({ ...tool, picking: 'part' })} />
      <WindowRow label="Kind">
        <Choice
          label="Pattern kind"
          value={tool.mode}
          options={[
            { value: 'linear', label: 'Linear' },
            { value: 'circular', label: 'Circular' },
          ]}
          onChange={(mode) => onChange({ ...tool, mode })}
        />
      </WindowRow>
      <WindowRow label={tool.mode === 'linear' ? 'Along' : 'Around'}>
        <Choice label="Axis" value={tool.axis} options={AXES.map((a, i) => ({ value: i as 0 | 1 | 2, label: a }))} onChange={(axis) => onChange({ ...tool, axis })} />
      </WindowRow>
      <WindowRow label="Count">
        <ToolNumber label="Count" min={1} value={tool.count} onChange={(count) => onChange({ ...tool, count })} />
      </WindowRow>
      {tool.mode === 'linear' ? (
        <WindowRow label="Spacing">
          <Choice
            label="Spacing mode"
            value={tool.spacingMode}
            options={[{ value: 'pitch', label: 'Pitch' }, ...(gapAvailable ? [{ value: 'gap' as const, label: 'Gap' }] : [])]}
            onChange={(spacingMode) => onChange({ ...tool, spacingMode })}
          />
          <ToolNumber
            label="Spacing"
            title={tool.spacingMode === 'pitch' ? 'Center-to-center distance between copies' : 'Clear space between copies'}
            value={tool.spacing}
            onChange={(spacing) => onChange({ ...tool, spacing })}
          />
        </WindowRow>
      ) : (
        <>
          <label className="ui-check">
            <input type="checkbox" checked={tool.fullCircle} onChange={(e) => onChange({ ...tool, fullCircle: e.target.checked })} />
            Full circle
          </label>
          {!tool.fullCircle && (
            <WindowRow label="Step">
              <ToolNumber label="Step angle" suffix="°" value={tool.step} onChange={(step) => onChange({ ...tool, step })} />
            </WindowRow>
          )}
        </>
      )}
    </>
  );
}

const BOOLEAN_OPS: BooleanOp[] = ['union', 'difference', 'intersection'];

function BooleanFields({ tool, labelOf, onChange }: { tool: BooleanToolState; labelOf: ToolPanelProps['labelOf']; onChange: (t: ToolState) => void }) {
  const list = (indices: number[]) => (indices.length === 0 ? null : indices.map((i) => labelOf(i) ?? `#${i + 1}`).join(', '));
  return (
    <>
      <WindowRow label="Operation">
        <Choice label="Boolean operation" value={tool.op} options={BOOLEAN_OPS.map((op) => ({ value: op, label: BOOLEAN_LABELS[op] }))} onChange={(op) => onChange(withBooleanOp(tool, op))} />
      </WindowRow>
      {tool.op === 'difference' ? (
        <>
          <SlotButton label="Base" color={SELECTED_MESH_COLOR} part={labelOf(tool.base)} active={tool.picking === 'base'} onPick={() => onChange({ ...tool, picking: 'base' })} />
          <SlotButton
            label="Subtract"
            color={OPERAND_MESH_COLOR}
            part={list(tool.tools)}
            active={tool.picking === 'tools'}
            hint={tool.tools.length === 0 ? 'click parts to subtract…' : `${list(tool.tools)} (click parts to add or remove)`}
            onPick={() => onChange({ ...tool, picking: tool.picking === 'tools' ? null : 'tools' })}
          />
        </>
      ) : (
        <SlotButton
          label="Parts"
          color={SELECTED_MESH_COLOR}
          part={list(booleanParts(tool))}
          active={tool.picking === 'tools'}
          hint={booleanParts(tool).length === 0 ? 'click parts…' : `${list(booleanParts(tool))} (click to add or remove)`}
          onPick={() => onChange({ ...tool, picking: tool.picking === 'tools' ? null : 'tools' })}
        />
      )}
    </>
  );
}

const EXTRUDE_OPS: { value: ExtrudeOp; label: string }[] = [
  { value: 'linear_extrude', label: 'Linear' },
  { value: 'rotate_extrude', label: 'Rotate' },
];

function ExtrudeFields({ tool, labelOf, onChange }: { tool: ExtrudeToolState; labelOf: ToolPanelProps['labelOf']; onChange: (t: ToolState) => void }) {
  return (
    <>
      <WindowRow label="Kind">
        <Choice label="Extrude kind" value={tool.op} options={EXTRUDE_OPS} onChange={(op) => onChange({ ...tool, op })} />
      </WindowRow>
      <SlotButton
        label="Profile"
        color={SELECTED_MESH_COLOR}
        part={labelOf(tool.profile)}
        active={tool.picking === 'profile'}
        hint="click a 2D part (sketch, square, circle, text)…"
        onPick={() => onChange({ ...tool, picking: 'profile' })}
      />
      {tool.op === 'linear_extrude' ? (
        <>
          <WindowRow label="Height">
            <ToolNumber label="Extrude height" min={0} value={tool.height} onChange={(height) => onChange({ ...tool, height })} />
          </WindowRow>
          <WindowRow label="Twist" title="Degrees the profile turns over the height (empty or 0 for none)">
            <ToolNumber label="Extrude twist" suffix="°" placeholder="0" value={tool.twist} onChange={(twist) => onChange({ ...tool, twist })} />
          </WindowRow>
          <label className="ui-check" title="Extrude half the height down and half up">
            <input type="checkbox" checked={tool.center} onChange={(e) => onChange({ ...tool, center: e.target.checked })} />
            Centered on the plane
          </label>
        </>
      ) : (
        <WindowRow label="Angle" title="How far the profile turns around Z (360 for a full turn)">
          <ToolNumber label="Extrude angle" suffix="°" value={tool.angle} onChange={(angle) => onChange({ ...tool, angle })} />
        </WindowRow>
      )}
    </>
  );
}

export function ToolPanel(props: ToolPanelProps) {
  const { tool, onChange, labelOf } = props;
  const title = toolTitle(tool);
  return (
    <FloatingWindow
      title={title}
      label={`${title} tool`}
      storageKey="tool"
      testId="tool-window"
      badge={tool.kind === 'distance' || tool.kind === 'align' ? experimentalBadge : undefined}
      onClose={props.onCancel}
      footer={
        <>
          <Button variant="primary" onClick={props.onApply} disabled={!props.preview?.ok}>
            {props.applyLabel ?? 'Apply'}
          </Button>
          <Button onClick={props.onCancel}>Cancel</Button>
        </>
      }
    >
      {tool.kind === 'pattern' ? (
        <PatternFields tool={tool} labelOf={labelOf} onChange={onChange} gapAvailable={props.gapAvailable} />
      ) : tool.kind === 'boolean' ? (
        <BooleanFields tool={tool} labelOf={labelOf} onChange={onChange} />
      ) : tool.kind === 'extrude' ? (
        <ExtrudeFields tool={tool} labelOf={labelOf} onChange={onChange} />
      ) : (
        <RelateFields tool={tool} labelOf={labelOf} onChange={onChange} />
      )}
      {props.preview && (
        <div data-testid="tool-preview" className="ui-tool-preview">
          {props.preview.ok ? (
            <>
              <div className="ui-code-preview">
                {props.preview.lines.map((l, i) => (
                  <div key={`${i}:${l}`}>{l}</div>
                ))}
              </div>
              {props.preview.notes.map((n) => (
                <Callout key={n} tone="warning" role="note">
                  {n}
                </Callout>
              ))}
            </>
          ) : (
            <span className="ui-muted">{props.preview.reason}</span>
          )}
        </div>
      )}
    </FloatingWindow>
  );
}
