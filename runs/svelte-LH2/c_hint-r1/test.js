import { describe, it, expect } from 'vitest';
import { analyze_module } from '../packages/svelte/src/compiler/phases/2-analyze/index.js';
import * as state from '../packages/svelte/src/compiler/state.js';

/**
 * @param {string} source
 * @param {any} [options]
 */
function analyze(source, options = {}) {
	return analyze_module(source, {
		filename: 'test.svelte.js',
		dev: false,
		rootDir: undefined,
		...options
	});
}

/**
 * @param {() => any} fn
 */
function catch_error(fn) {
	try {
		fn();
	} catch (err) {
		return /** @type {any} */ (err);
	}
	return null;
}

describe('analyze_module', () => {
	it('returns an analysis object with module defaults', () => {
		const analysis = analyze('export const a = 1;');

		expect(analysis.runes).toBe(true);
		expect(analysis.immutable).toBe(true);
		expect(analysis.accessors).toBe(false);
		expect(analysis.tracing).toBe(false);
		expect(analysis.classes).toBeInstanceOf(Map);
		expect(analysis.async_deriveds).toBeInstanceOf(Set);
		expect(analysis.pickled_awaits).toBeInstanceOf(Set);
	});

	it('uses the filename option as the analysis name', () => {
		const analysis = analyze('export const a = 1;', { filename: 'foo.svelte.js' });
		expect(analysis.name).toBe('foo.svelte.js');
	});

	it('exposes the parsed ast, scope and scopes in module', () => {
		const analysis = analyze('export const a = 1;');

		expect(analysis.module.ast.type).toBe('Program');
		expect(analysis.module.scope).toBeDefined();
		expect(analysis.module.scopes).toBeInstanceOf(Map);
		expect(analysis.module.scope.get('a')).not.toBe(null);
		expect(analysis.module.has_await).toBe(false);
	});

	it('collects comments', () => {
		const analysis = analyze('// hello\nexport const a = 1; /* block */');

		expect(analysis.comments.length).toBe(2);
		expect(analysis.comments[0].type).toBe('Line');
		expect(analysis.comments[0].value).toBe(' hello');
		expect(analysis.comments[1].type).toBe('Block');
		expect(analysis.comments[1].value).toBe(' block ');
	});

	it('accepts rune usage in modules', () => {
		const analysis = analyze('export const count = $state(0);');
		expect(analysis.module.scope.get('count')).not.toBe(null);
	});

	it('adjusts the global state with dev and runes', () => {
		analyze('export const a = 1;', { dev: true });
		expect(state.dev).toBe(true);
		expect(state.runes).toBe(true);

		analyze('export const a = 1;', { dev: false });
		expect(state.dev).toBe(false);
		expect(state.runes).toBe(true);
	});

	it('throws global_reference_invalid for $$-prefixed references', () => {
		const err = catch_error(() => analyze('export const a = $$foo;'));
		expect(err).not.toBe(null);
		expect(err.code).toBe('global_reference_invalid');
	});

	it('does not throw for reserved $$props style names', () => {
		// reserved names are skipped by the reference check
		expect(() => analyze('function f() { return typeof $$props; }')).not.toThrow(
			/global_reference_invalid/
		);
	});

	it('throws store_invalid_subscription_module when subscribing to a store in a module', () => {
		const err = catch_error(() => analyze('let count = 1;\nexport const a = $count;'));
		expect(err).not.toBe(null);
		expect(err.code).toBe('store_invalid_subscription_module');
	});

	it('does not throw for $-prefixed names that have no matching binding', () => {
		expect(() => analyze('export const a = $unknownThing;')).not.toThrow();
	});

	it('throws on syntax errors', () => {
		expect(() => analyze('export const = ;')).toThrow();
	});
});
