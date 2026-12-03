import { describe, it, expect } from 'vitest';
import { analyze_module } from '../packages/svelte/src/compiler/phases/2-analyze/index.js';

/**
 * @param {string} source
 * @param {any} [options]
 */
function analyze(source, options = {}) {
	return analyze_module(source, { filename: 'test.svelte.js', dev: false, ...options });
}

/**
 * @param {() => void} fn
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
	it('returns an analysis object with module defaults', () => {
		const analysis = analyze('export const a = 1;', { filename: 'foo.svelte.js' });

		expect(analysis.name).toBe('foo.svelte.js');
		expect(analysis.runes).toBe(true);
		expect(analysis.immutable).toBe(true);
		expect(analysis.accessors).toBe(false);
		expect(analysis.tracing).toBe(false);
		expect(analysis.async_deriveds).toBeInstanceOf(Set);
		expect(analysis.async_deriveds.size).toBe(0);
		expect(analysis.pickled_awaits).toBeInstanceOf(Set);
		expect(analysis.pickled_awaits.size).toBe(0);
		expect(analysis.classes).toBeInstanceOf(Map);
	});

	it('exposes the parsed program and scope information', () => {
		const analysis = analyze('export const a = 1;\nexport function foo() {}');

		expect(analysis.module.ast.type).toBe('Program');
		expect(analysis.module.ast.body.length).toBe(2);
		expect(analysis.module.scope).toBeDefined();
		expect(analysis.module.scopes).toBeInstanceOf(Map);
		expect(analysis.module.scope.get('a')).not.toBe(null);
		expect(analysis.module.scope.get('foo')).not.toBe(null);
		expect(analysis.module.scope.get('missing')).toBe(null);
	});

	it('collects comments', () => {
		const analysis = analyze('// hello\nexport const a = 1; /* block */');

		expect(analysis.comments.length).toBe(2);
		expect(analysis.comments[0].type).toBe('Line');
		expect(analysis.comments[0].value).toBe(' hello');
		expect(analysis.comments[1].type).toBe('Block');
		expect(analysis.comments[1].value).toBe(' block ');
	});

	it('returns empty comments when there are none', () => {
		const analysis = analyze('export const a = 1;');
		expect(analysis.comments).toEqual([]);
	});

	it('works with an empty module', () => {
		const analysis = analyze('');
		expect(analysis.module.ast.body).toEqual([]);
		expect(analysis.runes).toBe(true);
	});

	it('allows runes in modules', () => {
		const analysis = analyze('export const count = $state(0);');
		expect(analysis.module.scope.get('count')).not.toBe(null);
	});

	it('allows rune names even if a binding of the same stripped name exists', () => {
		expect(() => analyze('const state = 1;\nexport const x = $state(state);')).not.toThrow();
	});

	it('does not throw for unknown $-prefixed references without a matching binding', () => {
		expect(() => analyze('export function f() { return $unknown; }')).not.toThrow();
	});

	it('throws for references starting with $$', () => {
		const err = get_error(() => analyze('export const a = $$foo;'));
		expect(err).not.toBe(null);
		expect(err.code).toBe('global_reference_invalid');
	});

	it('throws for a reference to `$`', () => {
		const err = get_error(() => analyze('export const a = $;'));
		expect(err).not.toBe(null);
		expect(err.code).toBe('global_reference_invalid');
	});

	it('throws when subscribing to a store in a module', () => {
		const err = get_error(() => analyze('let count = 1;\nexport const a = $count;'));
		expect(err).not.toBe(null);
		expect(err.code).toBe('store_invalid_subscription_module');
	});

	it('throws on syntax errors', () => {
		expect(() => analyze('export const = ;')).toThrow();
	});
});
