import type { SVGProps } from 'react';

// M19b CAD icons for the labeled toolbar and the menus, drawn in-house in
// the same style as the Lucide set the generic actions use (24 px grid,
// outline, 1.5 px stroke, rounded joins, in the text color). Shapes follow
// the approved design canvas (toolbar style #2).

export type IconProps = SVGProps<SVGSVGElement> & { size?: number };

function Icon({ size = 18, children, ...rest }: IconProps & { children: React.ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      focusable={false}
      {...rest}
    >
      {children}
    </svg>
  );
}

export const CubeIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
    <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
  </Icon>
);
export const SphereIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <ellipse cx="12" cy="12" rx="8.5" ry="3.2" />
  </Icon>
);
export const CylinderIcon = (p: IconProps) => (
  <Icon {...p}>
    <ellipse cx="12" cy="6" rx="7" ry="2.6" />
    <path d="M5 6v12c0 1.4 3.1 2.6 7 2.6s7-1.2 7-2.6V6" />
  </Icon>
);
export const SquareIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="5" y="5" width="14" height="14" rx="1" />
  </Icon>
);
export const CircleIcon = (p: IconProps) => (
  <Icon {...p}>
    <circle cx="12" cy="12" r="7" />
  </Icon>
);
export const TextIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 6h12M12 6v13M9 19h6" />
  </Icon>
);
// A plane in perspective with a stroke drawn on it.
export const SketchIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M3 17l5-10h13l-5 10z" />
    <path d="M9 14l2.5-4 3 2.5" />
  </Icon>
);
export const PickFaceIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" />
    <path d="M12 12l8-4.5v9L12 21z" fill="currentColor" fillOpacity={0.35} />
  </Icon>
);
// The three global sketch planes: a square seen from the plane's normal,
// with the two axes it spans.
function PlaneIcon({ a, b, ...p }: IconProps & { a: string; b: string }) {
  return (
    <Icon {...p}>
      <path d="M4 18l4-8h12l-4 8z" />
      <text x="2.5" y="8.5" fontSize="7" fontFamily="var(--font-ui)" fill="currentColor" stroke="none">
        {a}
        {b}
      </text>
    </Icon>
  );
}
export const PlaneXYIcon = (p: IconProps) => <PlaneIcon a="X" b="Y" {...p} />;
export const PlaneXZIcon = (p: IconProps) => <PlaneIcon a="X" b="Z" {...p} />;
export const PlaneYZIcon = (p: IconProps) => <PlaneIcon a="Y" b="Z" {...p} />;
export const ExtrudeIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 16l7 4 7-4M5 16V8l7-4 7 4v8M12 20v-6" />
    <path d="M9.5 11.5L12 9l2.5 2.5" />
  </Icon>
);
export const RevolveIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M12 3v18" />
    <path d="M7 7a7 3 0 1 0 10 0" />
    <path d="M15 5l2 2-2.5 1.5" />
  </Icon>
);
export const OffsetIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="7.5" y="7.5" width="9" height="9" rx="0.5" />
    <rect x="4" y="4" width="16" height="16" rx="3" strokeDasharray="2.2 2" />
  </Icon>
);
export const EditSketchIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 20h4L19 9l-4-4L4 16z" />
    <path d="M13.5 6.5l4 4" />
  </Icon>
);
export const BooleanIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3.5" y="7" width="11" height="11" rx="1" />
    <circle cx="15" cy="10" r="5.5" />
  </Icon>
);
export const PatternIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="3" y="9" width="5" height="6" rx="0.8" />
    <rect x="9.5" y="9" width="5" height="6" rx="0.8" />
    <rect x="16" y="9" width="5" height="6" rx="0.8" />
  </Icon>
);
export const DistanceIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 6v12M20 6v12M7 12h10M9 9.5L6.5 12 9 14.5M15 9.5l2.5 2.5-2.5 2.5" />
  </Icon>
);
export const AlignIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 3v18" />
    <rect x="7" y="6" width="10" height="4" rx="0.8" />
    <rect x="7" y="14" width="6" height="4" rx="0.8" />
  </Icon>
);
export const RenderIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M7 4.5v15l12-7.5z" fill="currentColor" stroke="none" />
  </Icon>
);
// Sketch tools.
export const LineIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 19L19 5" />
    <circle cx="5" cy="19" r="1.6" fill="currentColor" />
    <circle cx="19" cy="5" r="1.6" fill="currentColor" />
  </Icon>
);
export const ArcIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 18a10 10 0 0 1 16 0" />
    <circle cx="4" cy="18" r="1.6" fill="currentColor" />
    <circle cx="20" cy="18" r="1.6" fill="currentColor" />
  </Icon>
);
export const RectangleIcon = (p: IconProps) => (
  <Icon {...p}>
    <rect x="4" y="6" width="16" height="12" rx="0.5" />
  </Icon>
);
export const EditPointsIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 17l5-9 9 4" />
    <rect x="3.3" y="15.3" width="3.4" height="3.4" fill="currentColor" />
    <rect x="8.3" y="6.3" width="3.4" height="3.4" fill="currentColor" />
    <rect x="17.3" y="10.3" width="3.4" height="3.4" fill="currentColor" />
  </Icon>
);
export const FinishIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </Icon>
);
export const ExitIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Icon>
);
// A custom module: a part with a connector notch, like a puzzle piece's
// simpler cousin.
export const ModuleIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M5 8h4a2 2 0 1 1 4 0h4v4a2 2 0 1 1 0 4v4H5z" />
  </Icon>
);
// View helpers next to the nav cube.
export const HomeViewIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 11l8-7 8 7" />
    <path d="M6 9.5V20h12V9.5" />
  </Icon>
);
export const FocusIcon = (p: IconProps) => (
  <Icon {...p}>
    <path d="M4 9V5a1 1 0 0 1 1-1h4M15 4h4a1 1 0 0 1 1 1v4M20 15v4a1 1 0 0 1-1 1h-4M9 20H5a1 1 0 0 1-1-1v-4" />
    <circle cx="12" cy="12" r="3" />
  </Icon>
);
// The app's mark (docs/brand): a part with a round bite taken out, the
// cutter drawn dashed. Brand colors, the same in every theme, so the
// literals are allowlisted (test/unit/colorLiterals.test.ts).
const MARK_PART = '#e8a33d';
const MARK_CUTTER = '#4a90d9';
export const BrandMark = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden focusable={false}>
    <path d="M3 5h11.5a6 6 0 0 0 6 6V21H3z" fill={MARK_PART} />
    <circle cx="20.5" cy="5" r="6" fill="none" stroke={MARK_CUTTER} strokeWidth={1.6} strokeDasharray="2.4 1.8" />
  </svg>
);
