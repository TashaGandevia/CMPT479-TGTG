import { describe, it, expect } from 'vitest';
import { analyze_module } from '../packages/svelte/src/compiler/phases/2-analyze/index.js';
import * as state from '../packages/svelte/src/compiler/state.js';

/**
 * @param {string} source
 * @param {object} [extra]
 */
function analyze(source, extra = {}) {
	return analyze_module(source, /** @type {any} */ ({
		filename: 'test.svelte.js',
		dev: false,
		generate: 'client',
		...extra
	}));
}

/**
 * @param {() => any} fn
 */
function get_error(fn) {
	try {
		fn();
	} catch (err) {
		return /** @type {any} */ (err);
	}
	return null;
}

describe('analyze_module', () => {
	it('returns an analysis object with fixed module defaults', () => {
		const analysis = analyze('export const x = 1;');

		expect(analysis.runes).toBe(true);
		expect(analysis.immutable).toBe(true);
		expect(analysis.accessors).toBe(false);
		expect(analysis.tracing).toBe(false);
		expect(analysis.async_deriveds).toBeInstanceOf(Set);
		expect(analysis.async_deriveds.size).toBe(0);
		expect(analysis.classes).toBeInstanceOf(Map);
		expect(analysis.pickled_awaits).toBeInstanceOf(Set);
	});

	it('uses options.filename as the analysis name', () => {
		const analysis = analyze('export const x = 1;', { filename: 'foo.svelte.js' });
		expect(analysis.name).toBe('foo.svelte.js');
	});

	it('exposes the parsed program AST on analysis.module', () => {
		const analysis = analyze('export const x = 1;');
		expect(analysis.module.ast.type).toBe('Program');
		expect(analysis.module.ast.body.length).toBe(1);
		expect(analysis.module.ast.body[0].type).toBe('ExportNamedDeclaration');
	});

	it('creates scopes and registers declared bindings', () => {
		const analysis = analyze('const count = 1; export function get() { return count; }');
		const { scope, scopes } = analysis.module;

		expect(scope.get('count')).not.toBe(null);
		expect(scope.get('get')).not.toBe(null);
		expect(scope.get('missing')).toBe(null);
		expect(scopes).toBeInstanceOf(Map);
		expect(scopes.size).toBeGreaterThan(0);
	});

	it('reports has_await as false when there is no await', () => {
		const analysis = analyze('export const x = 1;');
		expect(analysis.module.has_await).toBe(false);
	});

	it('collects comments from the source', () => {
		const analysis = analyze('// hello\nexport const x = 1; /* block */');

		expect(analysis.comments.length).toBe(2);
		expect(analysis.comments[0].type).toBe('Line');
		expect(analysis.comments[0].value).toBe(' hello');
		expect(analysis.comments[1].type).toBe('Block');
		expect(analysis.comments[1].value).toBe(' block ');
	});

	it('returns no comments when the source has none', () => {
		const analysis = analyze('export const x = 1;');
		expect(analysis.comments).toEqual([]);
	});

	it('accepts valid rune usage in modules', () => {
		expect(() =>
			analyze('const count = $state(0); export function inc() { count; }')
		).not.toThrow();
	});

	it('does not treat a rune as an invalid store subscription even if a binding of the same name exists', () => {
		expect(() => analyze('const state = 1; export const s = $state(0); export { state };')).not.toThrow();
	});

	it('throws global_reference_invalid for references starting with $$', () => {
		const err = get_error(() => analyze('export const x = $$foo;'));
		expect(err).not.toBe(null);
		expect(err.code).toBe('global_reference_invalid');
	});

	it('throws global_reference_invalid for a bare $ reference', () => {
		const err = get_error(() => analyze('export const x = $;'));
		expect(err).not.toBe(null);
		expect(err.code).toBe('global_reference_invalid');
	});

	it('throws store_invalid_subscription_module when subscribing to a declared store in a module', () => {
		const err = get_error(() => analyze('const foo = {}; export const x = $foo;'));
		expect(err).not.toBe(null);
		expect(err.code).toBe('store_invalid_subscription_module');
	});

	it('propagates syntax errors from the parser', () => {
		expect(() => analyze('export const = ;')).toThrow();
	});

	it('adjusts shared state with dev and runes', () => {
		analyze('export const x = 1;', { dev: true });
		expect(state.dev).toBe(true);
		expect(state.runes).toBe(true);

		analyze('export const x = 1;', { dev: false });
		expect(state.dev).toBe(false);
		expect(state.runes).toBe(true);
	});

	it('produces independent results for separate calls', () => {
		const a = analyze('export const a = 1;');
		const b = analyze('export const b = 2;');

		expect(a.module.scope).not.toBe(b.module.scope);
		expect(a.module.scope.get('a')).not.toBe(null);
		expect(a.module.scope.get('b')).toBe(null);
		expect(b.module.scope.get('b')).not.toBe(null);
		expect(b.module.scope.get('a')).toBe(null);
	});
});
