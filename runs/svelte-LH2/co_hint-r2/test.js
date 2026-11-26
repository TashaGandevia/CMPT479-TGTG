import { describe, it, expect, beforeEach } from 'vitest';
import { analyze_module } from '../packages/svelte/src/compiler/phases/2-analyze/index.js';
import * as state from '../packages/svelte/src/compiler/state.js';

/**
 * @param {string} source
 * @param {Record<string, any>} [overrides]
 */
function analyze(source, overrides = {}) {
	const options = {
		filename: 'test.svelte.js',
		dev: false,
		generate: 'client',
		rootDir: undefined,
		warningFilter: () => true,
		...overrides
	};
	state.reset(source, options);
	return analyze_module(source, options);
}

/** @param {() => any} fn */
function catch_error(fn) {
	try {
		fn();
	} catch (err) {
		return /** @type {any} */ (err);
	}
	return null;
}

describe('analyze_module', () => {
	beforeEach(() => {
		state.reset('', {
			filename: 'test.svelte.js',
			dev: false,
			generate: 'client',
			rootDir: undefined,
			warningFilter: () => true
		});
	});

	it('returns an analysis object with module defaults', () => {
		const analysis = analyze('export const answer = 42;');

		expect(analysis.runes).toBe(true);
		expect(analysis.immutable).toBe(true);
		expect(analysis.accessors).toBe(false);
		expect(analysis.tracing).toBe(false);
		expect(analysis.name).toBe('test.svelte.js');
		expect(analysis.async_deriveds).toBeInstanceOf(Set);
		expect(analysis.pickled_awaits).toBeInstanceOf(Set);
		expect(analysis.classes).toBeInstanceOf(Map);
		expect(Array.isArray(analysis.comments)).toBe(true);
	});

	it('uses the filename option as the analysis name', () => {
		const analysis = analyze('export const a = 1;', { filename: 'other.svelte.js' });
		expect(analysis.name).toBe('other.svelte.js');
	});

	it('exposes the parsed ast, scope and scopes on module', () => {
		const analysis = analyze('export const answer = 42;');

		expect(analysis.module.ast.type).toBe('Program');
		expect(analysis.module.scope).toBeDefined();
		expect(analysis.module.scopes).toBeInstanceOf(Map);
		expect(analysis.module.has_await).toBe(false);
		expect(analysis.module.scope.declarations.has('answer')).toBe(true);
	});

	it('collects comments from the source', () => {
		const analysis = analyze('// hello\nexport const a = 1;\n/* block */');

		expect(analysis.comments.length).toBe(2);
		expect(analysis.comments[0].type).toBe('Line');
		expect(analysis.comments[0].value).toBe(' hello');
		expect(analysis.comments[1].type).toBe('Block');
		expect(analysis.comments[1].value).toBe(' block ');
	});

	it('accepts runes in module code', () => {
		const analysis = analyze(`
			let count = $state(0);
			export function increment() {
				count += 1;
			}
		`);

		expect(analysis.module.scope.declarations.has('count')).toBe(true);
		expect(analysis.module.scope.declarations.has('increment')).toBe(true);
	});

	it('does not treat rune references as invalid store subscriptions even if a same-named variable exists', () => {
		expect(() =>
			analyze(`
				const state = 1;
				export let x = $state(state);
			`)
		).not.toThrow();
	});

	it('throws global_reference_invalid for $$-prefixed references', () => {
		const err = catch_error(() => analyze('export const x = $$foo;'));
		expect(err).not.toBeNull();
		expect(err.code).toBe('global_reference_invalid');
	});

	it('throws global_reference_invalid for a bare $ reference', () => {
		const err = catch_error(() => analyze('$(1);'));
		expect(err).not.toBeNull();
		expect(err.code).toBe('global_reference_invalid');
	});

	it('throws store_invalid_subscription_module when subscribing to a store in a module', () => {
		const err = catch_error(() =>
			analyze(`
				import { writable } from 'svelte/store';
				const count = writable(0);
				export const x = $count;
			`)
		);
		expect(err).not.toBeNull();
		expect(err.code).toBe('store_invalid_subscription_module');
	});

	it('does not throw for $-prefixed names that have no matching binding', () => {
		expect(() => analyze('export const x = $unknownThing;')).not.toThrow();
	});

	it('throws on syntax errors', () => {
		expect(() => analyze('let = = ;')).toThrow();
	});

	it('works with an empty module', () => {
		const analysis = analyze('');
		expect(analysis.module.ast.type).toBe('Program');
		expect(analysis.module.ast.body.length).toBe(0);
		expect(analysis.comments).toEqual([]);
	});

	it('forces runes mode in the shared state', () => {
		analyze('export const a = 1;', { dev: true });
		expect(state.runes).toBe(true);
		expect(state.dev).toBe(true);
	});
});
