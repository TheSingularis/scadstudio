import { beforeAll, describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { parseScad } from '../../src/renderer/src/scadParser';
import {
  applySuggestion,
  classifyValue,
  nameSuggestions,
  scrubSteps,
  stepNumberText,
  stepSize,
  valueProblem,
} from '../../src/renderer/src/valueField';

// M19a ValueField logic: what kind of value a field holds, stepping, and
// which text may be written (invalid input never commits).

beforeAll(async () => {
  // Loads the grammar, so parseScadSync works.
  await parseScad('');
});

describe('classifyValue', () => {
  it('tells literals, variables, expressions and unset apart', () => {
    expect(classifyValue('10').kind).toBe('literal');
    expect(classifyValue(' -2.5e3 ').kind).toBe('literal');
    expect(classifyValue('true').kind).toBe('literal');
    expect(classifyValue('width')).toEqual({ kind: 'variable', name: 'width' });
    expect(classifyValue('width / 2 + 1').kind).toBe('expression');
    expect(classifyValue('[1, 2, 3]').kind).toBe('expression');
    expect(classifyValue('PI').kind).toBe('expression');
    expect(classifyValue(null).kind).toBe('unset');
    expect(classifyValue('  ').kind).toBe('unset');
  });
});

describe('stepping', () => {
  it('steps 1, Shift 10, Alt 0.1', () => {
    expect(stepSize({})).toBe(1);
    expect(stepSize({ shiftKey: true })).toBe(10);
    expect(stepSize({ altKey: true })).toBe(0.1);
  });

  it('keeps decimals tidy', () => {
    expect(stepNumberText('0.2', 0.1)).toBe('0.3');
    expect(stepNumberText('10', -1)).toBe('9');
    expect(stepNumberText('1.25', 1)).toBe('2.25');
    expect(stepNumberText('-0.1', 0.1)).toBe('0');
    expect(stepNumberText('width', 1)).toBeNull();
  });

  it('respects bounds', () => {
    expect(stepNumberText('1', -5, { min: 0 })).toBe('0');
    expect(stepNumberText('99', 10, { max: 100 })).toBe('100');
  });

  it('a step and its opposite return to the same number', () => {
    fc.assert(
      fc.property(fc.integer({ min: -100000, max: 100000 }), fc.constantFrom(1, 10, 0.1), (n, step) => {
        const text = String(n / 10);
        const up = stepNumberText(text, step)!;
        expect(Number(stepNumberText(up, -step))).toBeCloseTo(n / 10, 9);
      }),
    );
  });

  it('scrubs one step per 4 px, toward zero', () => {
    expect(scrubSteps(0)).toBe(0);
    expect(scrubSteps(3)).toBe(0);
    expect(scrubSteps(8)).toBe(2);
    expect(scrubSteps(-9)).toBe(-2);
  });
});

describe('valueProblem', () => {
  const known = new Set(['width', 'gap', 'wall']);

  it('accepts numbers, known names and expressions', () => {
    expect(valueProblem('10', known)).toBeNull();
    expect(valueProblem('width', known)).toBeNull();
    expect(valueProblem('width / 2 + gap', known)).toBeNull();
    expect(valueProblem('sin(45) * wall', known)).toBeNull();
    expect(valueProblem('[width, 0, PI]', known)).toBeNull();
    expect(valueProblem('$fn', known)).toBeNull();
    expect(valueProblem('my_function(a = 1)', known)).toBeNull();
  });

  it('refuses text that is not one expression', () => {
    expect(valueProblem('width +', known)).toMatch(/not a valid expression/i);
    expect(valueProblem('1; cube(2)', known)).toMatch(/not a valid expression/i);
    expect(valueProblem('', known)).not.toBeNull();
  });

  it('names an unknown variable, only when the scope is known', () => {
    expect(valueProblem('wdith + 2', known)).toBe('Unknown name wdith');
    expect(valueProblem('wdith + 2', null)).toBeNull();
  });

  it('leaves names a let() binds alone', () => {
    expect(valueProblem('let (k = 2) k * width', known)).toBeNull();
  });
});

describe('name suggestions', () => {
  const names = ['width', 'wall', 'wall_height', 'gap'];

  it('completes the last word', () => {
    expect(nameSuggestions('wa', names)).toEqual({ prefix: 'wa', matches: ['wall', 'wall_height'] });
    expect(nameSuggestions('2 * w', names)?.matches).toEqual(['width', 'wall', 'wall_height']);
    expect(applySuggestion('2 * wi', 'wi', 'width')).toBe('2 * width');
  });

  it('offers nothing after a number or for a full name', () => {
    expect(nameSuggestions('1e', names)).toBeNull();
    expect(nameSuggestions('12', names)).toBeNull();
    expect(nameSuggestions('gap', names)).toBeNull();
  });
});
