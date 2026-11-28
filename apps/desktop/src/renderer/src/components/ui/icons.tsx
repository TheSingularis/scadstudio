import { Check, ChevronDown, ChevronRight, ChevronUp, CircleAlert, Ellipsis, Info, Plus, Search, Settings, TriangleAlert, X, type LucideProps } from 'lucide-react';

// M19a icons. Generic actions come from Lucide (ISC license, tree-shaken
// SVG), all drawn the same way: outline, 1.5 px stroke, rounded joins, in
// the text color. CAD-specific icons arrive with the M19b toolbar.

const base: LucideProps = { size: 14, strokeWidth: 1.75, absoluteStrokeWidth: false, 'aria-hidden': true };

export const CheckIcon = (p: LucideProps) => <Check {...base} {...p} />;
export const ChevronDownIcon = (p: LucideProps) => <ChevronDown {...base} {...p} />;
export const ChevronUpIcon = (p: LucideProps) => <ChevronUp {...base} {...p} />;
export const ChevronRightIcon = (p: LucideProps) => <ChevronRight {...base} {...p} />;
export const CloseIcon = (p: LucideProps) => <X {...base} {...p} />;
export const SearchIcon = (p: LucideProps) => <Search {...base} size={13} {...p} />;
export const PlusIcon = (p: LucideProps) => <Plus {...base} {...p} />;
export const MoreIcon = (p: LucideProps) => <Ellipsis {...base} {...p} />;
export const SettingsIcon = (p: LucideProps) => <Settings {...base} {...p} />;
export const InfoIcon = (p: LucideProps) => <Info {...base} {...p} />;
export const WarningIcon = (p: LucideProps) => <TriangleAlert {...base} {...p} />;
export const ErrorIcon = (p: LucideProps) => <CircleAlert {...base} {...p} />;
