import { describe, it, expect } from 'vitest';
import { analyze_module } from '../packages/svelte/src/compiler/phases/2-analyze/index.js';

/**
 * @param {string} source
 * @param {Record<string, any>} [overrides]
 */
function analyze(source, overrides = {}) {
	return analyze_module(source, {
		filename: 'test.svelte.js',
		dev: false,
		rootDir: undefined,
		experimental: { async: false },
		...overrides
	});
}

/** @param {() => void} fn */
function get_error(fn) {
	try {
		fn();
	} catch (err) {
		return /** @type {any} */ (err);
	}
	return null;
}

describe('analyze_module', () => {
	it('returns an analysis with module defaults', () => {
		const analysis = analyze('export const answer = 42;');

		expect(analysis.runes).toBe(true);
		expect(analysis.immutable).toBe(true);
		expect(analysis.accessors).toBe(false);
		expect(analysis.tracing).toBe(false);
		expect(analysis.async_deriveds).toBeInstanceOf(Set);
		expect(analysis.pickled_awaits).toBeInstanceOf(Set);
		expect(analysis.classes).toBeInstanceOf(Map);
	});

	it('uses the filename option as the analysis name', () => {
		const analysis = analyze('export const a = 1;', { filename: 'my-module.svelte.js' });
		expect(analysis.name).toBe('my-module.svelte.js');
	});

	it('exposes the parsed AST, scope and scopes on the module', () => {
		const analysis = analyze('export const a = 1;\nexport function f() { return a; }');

		expect(analysis.module.ast.type).toBe('Program');
		expect(analysis.module.ast.body.length).toBe(2);
		expect(analysis.module.scope).toBeDefined();
		expect(analysis.module.scope.declarations.has('a')).toBe(true);
		expect(analysis.module.scope.declarations.has('f')).toBe(true);
		expect(analysis.module.scopes).toBeInstanceOf(Map);
		expect(analysis.module.has_await).toBe(false);
	});

	it('collects comments', () => {
		const analysis = analyze('// hello\nexport const a = 1; /* block */');

		expect(analysis.comments.length).toBe(2);
		expect(analysis.comments[0].type).toBe('Line');
		expect(analysis.comments[0].value).toBe(' hello');
		expect(analysis.comments[1].type).toBe('Block');
		expect(analysis.comments[1].value).toBe(' block');
	});

	it('handles an empty module', () => {
		const analysis = analyze('');
		expect(analysis.module.ast.body).toEqual([]);
		expect(analysis.comments).toEqual([]);
	});

	it('accepts runes in modules', () => {
		const analysis = analyze(
			`let count = $state(0);
export function increment() { count += 1; }
export function get() { return count; }`
		);
		expect(analysis.module.scope.declarations.has('count')).toBe(true);
		expect(analysis.runes).toBe(true);
	});

	it('does not throw for references to global-looking names that are not stores', () => {
		expect(() => analyze('export const x = $state(1);')).not.toThrow();
	});

	it('throws for a store subscription of a declared variable', () => {
		const err = get_error(() => analyze('import { writable } from "svelte/store";\nconst count = writable(0);\nexport const x = $count;'));
		expect(err).not.toBeNull();
		expect(err.code).toBe('store_invalid_subscription_module');
	});

	it('throws for references starting with $$', () => {
		const err = get_error(() => analyze('export const x = $$foo;'));
		expect(err).not.toBeNull();
		expect(err.code).toBe('global_reference_invalid');
	});

	it('throws for a reference to a bare $', () => {
		const err = get_error(() => analyze('export const x = $;'));
		expect(err).not.toBeNull();
		expect(err.code).toBe('global_reference_invalid');
	});

	it('throws on syntax errors', () => {
		expect(() => analyze('export const = ;')).toThrow();
	});
});
