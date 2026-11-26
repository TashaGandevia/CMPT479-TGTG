import { describe, it, expect } from 'vitest';
import { analyze_module } from '../packages/svelte/src/compiler/phases/2-analyze/index.js';
import * as state from '../packages/svelte/src/compiler/state.js';

const filename = 'test.svelte.js';

/**
 * @param {string} source
 * @param {Record<string, any>} [extra]
 */
function run(source, extra = {}) {
	const options = { filename, dev: false, rootDir: undefined, ...extra };
	state.reset(source, options);
	return analyze_module(source, /** @type {any} */ (options));
}

function catch_error(fn) {
	try {
		fn();
	} catch (err) {
		return err;
	}
	return null;
}

describe('analyze_module', () => {
	it('returns an analysis object with module defaults', () => {
		const analysis = run('export const answer = 42;');

		expect(analysis.name).toBe(filename);
		expect(analysis.runes).toBe(true);
		expect(analysis.immutable).toBe(true);
		expect(analysis.accessors).toBe(false);
		expect(analysis.tracing).toBe(false);
		expect(analysis.async_deriveds).toBeInstanceOf(Set);
		expect(analysis.async_deriveds.size).toBe(0);
		expect(analysis.pickled_awaits).toBeInstanceOf(Set);
		expect(analysis.classes).toBeInstanceOf(Map);
	});

	it('exposes the parsed ast, scope and scopes on the module', () => {
		const analysis = run('const a = 1; export function f() { return a; }');

		expect(analysis.module.ast.type).toBe('Program');
		expect(analysis.module.scope).toBeDefined();
		expect(analysis.module.scopes).toBeInstanceOf(Map);
		expect(analysis.module.scope.get('a')).not.toBe(null);
		expect(analysis.module.has_await).toBe(false);
	});

	it('collects comments', () => {
		const analysis = run('// hello\n/* world */\nexport const x = 1;');

		expect(analysis.comments.length).toBe(2);
		expect(analysis.comments[0].value).toBe(' hello');
		expect(analysis.comments[1].value).toBe(' world ');
	});

	it('sets runes mode in the shared state', () => {
		run('export const x = 1;');
		expect(state.runes).toBe(true);
	});

	it('throws on invalid syntax', () => {
		const err = catch_error(() => run('const = ;'));
		expect(err).not.toBe(null);
	});

	it('throws global_reference_invalid for $$-prefixed references', () => {
		const err = catch_error(() => run('export const x = $$foo;'));
		expect(err).not.toBe(null);
		expect(err.code).toBe('global_reference_invalid');
	});

	it('throws global_reference_invalid for a bare $ reference', () => {
		const err = catch_error(() => run('export const x = $;'));
		expect(err).not.toBe(null);
		expect(err.code).toBe('global_reference_invalid');
	});

	it('throws store_invalid_subscription_module when subscribing to a store in a module', () => {
		const err = catch_error(() => run('const count = {}; export const x = $count;'));
		expect(err).not.toBe(null);
		expect(err.code).toBe('store_invalid_subscription_module');
	});

	it('does not treat $-references without a matching binding as store subscriptions', () => {
		expect(() => run('export const x = $unknownThing;')).not.toThrow();
	});

	it('does not treat runes as store subscriptions even if a same-named binding exists', () => {
		const analysis = run('const state = 1; export function f() { let v = $state(0); return v + state; }');
		expect(analysis.runes).toBe(true);
	});

	it('does not mutate nothing for empty source', () => {
		const analysis = run('');
		expect(analysis.module.ast.body).toEqual([]);
		expect(analysis.comments).toEqual([]);
	});
});
