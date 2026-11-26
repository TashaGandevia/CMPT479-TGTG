import { describe, it, expect } from 'vitest';
import { analyze_module } from '../packages/svelte/src/compiler/phases/2-analyze/index.js';
import * as state from '../packages/svelte/src/compiler/state.js';

const options = (extra = {}) => ({
	filename: 'test.svelte.js',
	dev: false,
	rootDir: undefined,
	...extra
});

/** @param {() => any} fn */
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
		const analysis = analyze_module('export const a = 1;', options());

		expect(analysis.runes).toBe(true);
		expect(analysis.immutable).toBe(true);
		expect(analysis.accessors).toBe(false);
		expect(analysis.tracing).toBe(false);
		expect(analysis.name).toBe('test.svelte.js');
		expect(analysis.async_deriveds).toBeInstanceOf(Set);
		expect(analysis.pickled_awaits).toBeInstanceOf(Set);
		expect(analysis.classes).toBeInstanceOf(Map);
	});

	it('exposes the parsed AST, scope and scopes in module', () => {
		const analysis = analyze_module('export const a = 1; let b = 2;', options());

		expect(analysis.module.ast.type).toBe('Program');
		expect(analysis.module.scope).toBeDefined();
		expect(analysis.module.scopes).toBeInstanceOf(Map);
		expect(analysis.module.scope.get('a')).not.toBe(null);
		expect(analysis.module.scope.get('b')).not.toBe(null);
		expect(analysis.module.scope.get('nope')).toBe(null);
		expect(analysis.module.has_await).toBe(false);
	});

	it('collects comments', () => {
		const analysis = analyze_module(
			'// line comment\n/* block comment */\nexport const a = 1;',
			options()
		);

		expect(analysis.comments.length).toBe(2);
		expect(analysis.comments[0].type).toBe('Line');
		expect(analysis.comments[0].value).toBe(' line comment');
		expect(analysis.comments[1].type).toBe('Block');
		expect(analysis.comments[1].value).toBe(' block comment ');
	});

	it('uses the filename option as the analysis name', () => {
		const analysis = analyze_module('export const a = 1;', options({ filename: 'other.svelte.js' }));
		expect(analysis.name).toBe('other.svelte.js');
	});

	it('sets compiler state from the options', () => {
		analyze_module('export const a = 1;', options({ dev: true, rootDir: '/some/root' }));
		expect(state.dev).toBe(true);
		expect(state.rootDir).toBe('/some/root');
		expect(state.runes).toBe(true);

		analyze_module('export const a = 1;', options({ dev: false, rootDir: undefined }));
		expect(state.dev).toBe(false);
		expect(state.runes).toBe(true);
	});

	it('allows runes in modules', () => {
		expect(() =>
			analyze_module(
				`let count = $state(0);
				export function inc() { count++; }
				export const doubled = $derived(count * 2);`,
				options()
			)
		).not.toThrow();
	});

	it('does not treat a rune as an invalid store subscription even if a same-named variable exists', () => {
		const err = catch_error(() =>
			analyze_module(
				`const state = 1;
				export let x = $state(state);`,
				options()
			)
		);
		expect(err === null || err.code !== 'store_invalid_subscription_module').toBe(true);
	});

	it('throws on store subscriptions in modules', () => {
		const err = catch_error(() =>
			analyze_module('let count = 1; export const x = $count;', options())
		);
		expect(err).not.toBe(null);
		expect(err.code).toBe('store_invalid_subscription_module');
	});

	it('throws on references starting with $$', () => {
		const err = catch_error(() => analyze_module('export const x = $$foo;', options()));
		expect(err).not.toBe(null);
		expect(err.code).toBe('global_reference_invalid');
	});

	it('throws on a reference to `$`', () => {
		const err = catch_error(() => analyze_module('export const x = $;', options()));
		expect(err).not.toBe(null);
		expect(err.code).toBe('global_reference_invalid');
	});

	it('does not throw for undeclared $-prefixed names with no matching binding', () => {
		const err = catch_error(() => analyze_module('export const x = $unknownThing;', options()));
		expect(err === null || err.code !== 'store_invalid_subscription_module').toBe(true);
	});

	it('throws on syntax errors', () => {
		expect(() => analyze_module('export const = ;', options())).toThrow();
	});

	it('handles an empty module', () => {
		const analysis = analyze_module('', options());
		expect(analysis.module.ast.type).toBe('Program');
		expect(analysis.module.ast.body).toEqual([]);
		expect(analysis.comments).toEqual([]);
	});
});
