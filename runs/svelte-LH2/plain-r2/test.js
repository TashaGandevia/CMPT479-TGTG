import { describe, it, expect } from 'vitest';
import { analyze_module } from '../packages/svelte/src/compiler/phases/2-analyze/index.js';

/**
 * @param {string} source
 * @param {any} [extra]
 */
function analyze(source, extra = {}) {
	return analyze_module(source, /** @type {any} */ ({ filename: 'test.svelte.js', dev: false, ...extra }));
}

/**
 * @param {() => any} fn
 */
function get_error(fn) {
	try {
		fn();
	} catch (e) {
		return /** @type {any} */ (e);
	}
	return null;
}

describe('analyze_module', () => {
	it('returns an analysis with fixed module-level flags', () => {
		const analysis = analyze('export const a = 1;');

		expect(analysis.runes).toBe(true);
		expect(analysis.immutable).toBe(true);
		expect(analysis.accessors).toBe(false);
		expect(analysis.tracing).toBe(false);
	});

	it('uses the filename option as the analysis name', () => {
		const analysis = analyze('export const a = 1;', { filename: 'my-module.svelte.js' });
		expect(analysis.name).toBe('my-module.svelte.js');
	});

	it('initialises empty collections', () => {
		const analysis = analyze('export const a = 1;');

		expect(analysis.async_deriveds).toBeInstanceOf(Set);
		expect(analysis.async_deriveds.size).toBe(0);
		expect(analysis.pickled_awaits).toBeInstanceOf(Set);
		expect(analysis.pickled_awaits.size).toBe(0);
		expect(analysis.classes).toBeInstanceOf(Map);
	});

	it('returns the parsed program AST', () => {
		const analysis = analyze('export const a = 1;');

		expect(analysis.module.ast.type).toBe('Program');
		expect(analysis.module.ast.body.length).toBe(1);
		expect(analysis.module.ast.body[0].type).toBe('ExportNamedDeclaration');
	});

	it('creates a scope containing top-level declarations', () => {
		const analysis = analyze('const a = 1; function foo() {} export { a, foo };');

		expect(analysis.module.scope.declarations.has('a')).toBe(true);
		expect(analysis.module.scope.declarations.has('foo')).toBe(true);
		expect(analysis.module.scope.declarations.has('nope')).toBe(false);
		expect(analysis.module.scopes).toBeInstanceOf(Map);
	});

	it('reports has_await as false when there is no await', () => {
		const analysis = analyze('export const a = 1;');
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

	it('returns no comments when there are none', () => {
		const analysis = analyze('export const a = 1;');
		expect(analysis.comments).toEqual([]);
	});

	it('analyzes an empty module', () => {
		const analysis = analyze('');
		expect(analysis.module.ast.body).toEqual([]);
		expect(analysis.runes).toBe(true);
	});

	it('accepts runes in modules', () => {
		const analysis = analyze('let count = $state(0); export function inc() { count += 1; }');
		expect(analysis.module.scope.declarations.has('count')).toBe(true);
	});

	it('throws for illegal $$-prefixed references', () => {
		const error = get_error(() => analyze('export const a = $$foo;'));
		expect(error).not.toBeNull();
		expect(error.code).toBe('global_reference_invalid');
	});

	it('throws for a reference to a bare $', () => {
		const error = get_error(() => analyze('export const a = $;'));
		expect(error).not.toBeNull();
		expect(error.code).toBe('global_reference_invalid');
	});

	it('throws when a store is subscribed to in a module', () => {
		const error = get_error(() => analyze('const store = {}; export const a = $store;'));
		expect(error).not.toBeNull();
		expect(error.code).toBe('store_invalid_subscription_module');
	});

	it('throws on syntax errors', () => {
		expect(() => analyze('const = ;')).toThrow();
	});
});
