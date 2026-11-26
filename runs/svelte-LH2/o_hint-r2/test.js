import { describe, it, expect } from 'vitest';
import { analyze_module } from '../packages/svelte/src/compiler/phases/2-analyze/index.js';

const options = { filename: 'test.svelte.js', dev: false };

describe('analyze_module', () => {
	it('returns an analysis object with fixed module defaults', () => {
		const analysis = analyze_module('export const a = 1;', options);

		expect(analysis.runes).toBe(true);
		expect(analysis.immutable).toBe(true);
		expect(analysis.accessors).toBe(false);
		expect(analysis.tracing).toBe(false);
		expect(analysis.name).toBe('test.svelte.js');
		expect(analysis.classes).toBeInstanceOf(Map);
		expect(analysis.async_deriveds).toBeInstanceOf(Set);
		expect(analysis.pickled_awaits).toBeInstanceOf(Set);
	});

	it('exposes ast, scope, scopes and has_await on module', () => {
		const analysis = analyze_module('export const a = 1;', options);

		expect(analysis.module.ast.type).toBe('Program');
		expect(analysis.module.scope).toBeDefined();
		expect(analysis.module.scopes).toBeInstanceOf(Map);
		expect(analysis.module.has_await).toBe(false);
	});

	it('declares top-level variables in the module scope', () => {
		const analysis = analyze_module('const x = 1; let y = 2; function f() {}', options);
		const declarations = analysis.module.scope.declarations;

		expect(declarations.has('x')).toBe(true);
		expect(declarations.has('y')).toBe(true);
		expect(declarations.has('f')).toBe(true);
		expect(declarations.has('nope')).toBe(false);
	});

	it('collects comments', () => {
		const analysis = analyze_module('// hello\nexport const a = 1;', options);

		expect(analysis.comments).toHaveLength(1);
		expect(analysis.comments[0].type).toBe('Line');
		expect(analysis.comments[0].value).toBe(' hello');
	});

	it('collects block comments', () => {
		const analysis = analyze_module('/* block */ export const a = 1;', options);

		expect(analysis.comments).toHaveLength(1);
		expect(analysis.comments[0].type).toBe('Block');
		expect(analysis.comments[0].value).toBe(' block ');
	});

	it('has no comments when source has none', () => {
		const analysis = analyze_module('export const a = 1;', options);
		expect(analysis.comments).toEqual([]);
	});

	it('uses the filename option as name', () => {
		const analysis = analyze_module('export {};', { ...options, filename: 'other.svelte.ts' });
		expect(analysis.name).toBe('other.svelte.ts');
	});

	it('allows rune usage in modules', () => {
		expect(() =>
			analyze_module('let count = $state(0); export function inc() { count++; }', options)
		).not.toThrow();
	});

	it('throws for references starting with $$', () => {
		let error;
		try {
			analyze_module('$$foo;', options);
		} catch (e) {
			error = e;
		}
		expect(error).toBeDefined();
		expect(error.code).toBe('global_reference_invalid');
	});

	it('throws for a reference to bare $', () => {
		let error;
		try {
			analyze_module('$;', options);
		} catch (e) {
			error = e;
		}
		expect(error).toBeDefined();
		expect(error.code).toBe('global_reference_invalid');
	});

	it('throws when a store subscription is used in a module', () => {
		let error;
		try {
			analyze_module('const count = 1; $count;', options);
		} catch (e) {
			error = e;
		}
		expect(error).toBeDefined();
		expect(error.code).toBe('store_invalid_subscription_module');
	});

	it('does not throw for $-prefixed names without a matching declaration', () => {
		expect(() => analyze_module('$unknownThing;', options)).not.toThrow();
	});

	it('throws on syntax errors', () => {
		expect(() => analyze_module('let = ;', options)).toThrow();
	});
});
