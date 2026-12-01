import { useState } from 'react';
import { Button } from './Button';
import { ToggleGroup } from './ToggleGroup';
import { ValueField, Vec3Field } from './ValueField';
import { Select, SearchSelect } from './Select';
import { ColorField, namedHex } from './ColorField';
import { Badge, Callout, Kbd, Switch } from './misc';
import { FloatingWindow, WindowRow, WindowSection } from '../FloatingWindow';
import { THEME_CHOICES, type ThemeName } from '../../theme';

// M19a control gallery (`?gallery`): every control in every state, once per
// theme, for reviewing the control set before and after it is used in the
// app. Nothing in the app links here.

const VARS = ['width', 'gap', 'wall', 'height'];
const KNOWN = new Set(VARS);
const VALUES: Record<string, string> = { width: '40', gap: '20', wall: '2', height: '36' };
const resolve = (text: string) => VALUES[text.trim()] ?? (text.includes('width') ? '26' : null);

function Sheet({ theme }: { theme: ThemeName }) {
  const [op, setOp] = useState<'union' | 'difference' | 'intersection'>('difference');
  const [shading, setShading] = useState('shaded');
  const [font, setFont] = useState('Liberation Sans');
  const [on, setOn] = useState(true);
  const [color, setColor] = useState<{ hex: string | null; text: string | null }>({ hex: namedHex('steelblue'), text: '"steelblue"' });
  const [len, setLen] = useState('34');
  const name = THEME_CHOICES.find((t) => t.value === theme)?.label ?? theme;
  return (
    <div data-theme={theme} className="gallery__sheet" data-testid={`gallery-${theme}`}>
      <h2 className="gallery__title">{name}</h2>

      <div className="ui-section-head">Buttons</div>
      <div className="gallery__row">
        <Button variant="primary">Apply</Button>
        <Button>Cancel</Button>
        <Button variant="ghost">Clear color</Button>
        <Button variant="danger">Delete</Button>
        <Button disabled title="Needs a 2D profile. The selected part is 3D.">
          Extrude
        </Button>
        <Button pressed>Distance</Button>
        <Button shortcut="F6">Render</Button>
        <Button variant="link">Line 4</Button>
      </div>

      <div className="ui-section-head">Segmented choice</div>
      <ToggleGroup
        label="Boolean operation"
        value={op}
        onChange={setOp}
        options={[
          { value: 'union', label: 'Union' },
          { value: 'difference', label: 'Difference' },
          { value: 'intersection', label: 'Intersection' },
        ]}
      />

      <div className="ui-section-head">Value field</div>
      <div className="gallery__fields">
        <ValueField label="literal" aria-label="literal" value="10" onCommit={() => {}} onMakeVariable={() => {}} />
        <ValueField label="variable" aria-label="variable" value="width" resolve={resolve} names={VARS} knownNames={KNOWN} onCommit={() => {}} onGoToVariable={() => {}} onDetach={() => {}} />
        <ValueField label="expression" aria-label="expression" value="width / 2 + 6" resolve={resolve} names={VARS} knownNames={KNOWN} onCommit={() => {}} onDetach={() => {}} />
        <ValueField label="unset" aria-label="unset" value={null} placeholder="1" onCommit={() => {}} onMakeVariable={() => {}} />
        <ValueField label="invalid" aria-label="invalid" value="wdith + 2" knownNames={KNOWN} initialError="No variable named wdith" onCommit={() => {}} testId={`gallery-invalid-${theme}`} />
        <ValueField label="read-only" aria-label="read-only" value="8" readOnly onCommit={() => {}} />
        <ValueField label="length" aria-label="length" value={len} onCommit={setLen} />
        <ValueField label="angle" aria-label="angle" value="45" suffix="°" onCommit={() => {}} />
      </div>
      <WindowRow label="size">
        <Vec3Field aria-label="size" value={['0', 'gap', '4']} resolve={resolve} names={VARS} onCommit={() => {}} />
      </WindowRow>

      <div className="ui-section-head">Select, color, toggles</div>
      <div className="gallery__row">
        <Select
          aria-label="Shading"
          value={shading}
          onChange={setShading}
          options={[
            { value: 'shaded', label: 'Shaded' },
            { value: 'edges', label: 'Shaded with edges' },
            { value: 'wireframe', label: 'Wireframe' },
          ]}
        />
        <SearchSelect
          aria-label="Font"
          value={font}
          onChange={setFont}
          groups={[
            { label: 'Bundled', options: ['Liberation Sans', 'Liberation Mono', 'Liberation Serif'].map((f) => ({ value: f, label: f })) },
            { label: 'Installed', options: ['DejaVu Sans', 'Fira Code', 'Noto Sans'].map((f) => ({ value: f, label: f })) },
          ]}
        />
        <ColorField
          aria-label="Color"
          hex={color.hex}
          text={color.text}
          onPickHex={(hex) => setColor({ hex, text: hex })}
          onPickName={(n) => setColor({ hex: namedHex(n), text: `"${n}"` })}
          onClear={() => setColor({ hex: null, text: null })}
        />
      </div>
      <div className="gallery__row">
        <label className="ui-check">
          <input type="checkbox" defaultChecked /> center
        </label>
        <label className="ui-check">
          <input type="checkbox" /> Follow changes
        </label>
        <span className="ui-check">
          <Switch checked={on} onChange={setOn} label="Quick preview" /> Quick preview
        </span>
        <Badge tone="experimental">Experimental</Badge>
        <Badge>9 uses</Badge>
        <Kbd>Ctrl+S</Kbd>
      </div>

      <div className="ui-section-head">Callouts</div>
      <Callout tone="warning">Not installed here: OpenSCAD renders this text in a substitute font.</Callout>
      <Callout tone="error" role="note">
        Line 14: syntax error near &quot;&#125;&quot;. Showing the last good render.
      </Callout>
      <Callout tone="info">Distance and Align are temporary and will move to the solver.</Callout>

      <div className="gallery__window">
        <FloatingWindow title="upright" subtitle="cube · line 19" storageKey={`gallery-${theme}`} collapsible width={292} footer={<><Button variant="primary">Apply</Button><Button>Cancel</Button></>}>
          <WindowSection title="Parameters" collapsible={false}>
            <WindowRow label="size">
              <Vec3Field aria-label="Parameter size" value={['width', '4', '36']} resolve={resolve} onCommit={() => {}} />
            </WindowRow>
            <WindowRow label="center">
              <input type="checkbox" aria-label="center" />
              <span className="ui-faint">default false</span>
            </WindowRow>
          </WindowSection>
          <WindowSection title="Placement" collapsible={false}>
            <ToggleGroup label="Gizmo" fill value="translate" onChange={() => {}} options={[{ value: 'translate', label: 'Move' }, { value: 'rotate', label: 'Rotate' }, { value: 'scale', label: 'Scale' }]} />
            <WindowRow label="position">
              <Vec3Field aria-label="Position" value={['0', 'gap + 4', '4']} resolve={resolve} onCommit={() => {}} />
            </WindowRow>
          </WindowSection>
        </FloatingWindow>
      </div>
    </div>
  );
}

export default function Gallery() {
  return (
    <div className="gallery">
      {(['graphite', 'paper', 'blueprint'] as const).map((t) => (
        <Sheet key={t} theme={t} />
      ))}
    </div>
  );
}
