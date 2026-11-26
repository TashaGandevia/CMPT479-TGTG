import { describe, it, expect } from 'vitest';
import { analyze_module } from '../packages/svelte/src/compiler/phases/2-analyze/index.js';
import * as state from '../packages/svelte/src/compiler/state.js';

function options(overrides = {}) {
	return {
		filename: 'test.svelte.js',
		dev: false,
		rootDir: undefined,
		experimental: { async: false },
		...overrides
	};
}

function catch_error(fn) {
	try {
		fn();
	} catch (e) {
		return e;
	}
	return null;
}

describe('analyze_module', () => {
	it('returns an analysis object with fixed module defaults', () => {
		const analysis = analyze_module('export const a = 1;', options());

		expect(analysis.runes).toBe(true);
		expect(analysis.immutable).toBe(true);
		expect(analysis.accessors).toBe(false);
		expect(analysis.tracing).toBe(false);
		expect(analysis.async_deriveds).toBeInstanceOf(Set);
		expect(analysis.pickled_awaits).toBeInstanceOf(Set);
		expect(analysis.classes).toBeInstanceOf(Map);
		expect(Array.isArray(analysis.comments)).toBe(true);
	});

	it('uses options.filename as the analysis name', () => {
		const analysis = analyze_module('export const a = 1;', options({ filename: 'foo.svelte.js' }));
		expect(analysis.name).toBe('foo.svelte.js');
	});

	it('exposes the parsed AST and scope information', () => {
		const analysis = analyze_module('const count = 1; export { count };', options());

		expect(analysis.module.ast.type).toBe('Program');
		expect(analysis.module.scope.declarations.has('count')).toBe(true);
		expect(analysis.module.scopes).toBeInstanceOf(Map);
		expect(typeof analysis.module.has_await).toBe('boolean');
	});

	it('collects comments', () => {
		const analysis = analyze_module(
			'// hello\n/* block */\nexport const a = 1;',
			options()
		);
		expect(analysis.comments.length).toBe(2);
		expect(analysis.comments[0].value).toBe(' hello');
		expect(analysis.comments[1].value).toBe(' block ');
	});

	it('handles an empty module', () => {
		const analysis = analyze_module('', options());
		expect(analysis.module.ast.body).toEqual([]);
		expect(analysis.module.has_await).toBe(false);
	});

	it('accepts rune usage in modules', () => {
		const analysis = analyze_module(
			'let count = $state(0);\nexport function inc() { count++; }',
			options()
		);
		expect(analysis.module.scope.declarations.has('count')).toBe(true);
		expect(analysis.module.scope.declarations.get('count').kind).toBe('state');
	});

	it('adjusts global compiler state (runes, dev, rootDir)', () => {
		analyze_module('export const a = 1;', options({ dev: true, rootDir: '/some/root' }));
		expect(state.runes).toBe(true);
		expect(state.dev).toBe(true);
		expect(state.rootDir).toBe('/some/root');

		analyze_module('export const a = 1;', options({ dev: false, rootDir: undefined }));
		expect(state.dev).toBe(false);
	});

	it('throws global_reference_invalid for $$-prefixed references', () => {
		const err = catch_error(() => analyze_module('console.log($$foo);', options()));
		expect(err).not.toBeNull();
		expect(err.code).toBe('global_reference_invalid');
	});

	it('throws global_reference_invalid for a bare $ reference', () => {
		const err = catch_error(() => analyze_module('console.log($);', options()));
		expect(err).not.toBeNull();
		expect(err.code).toBe('global_reference_invalid');
	});

	it('throws store_invalid_subscription_module for store subscriptions', () => {
		const err = catch_error(() =>
			analyze_module('let count = 0;\nconsole.log($count);', options())
		);
		expect(err).not.toBeNull();
		expect(err.code).toBe('store_invalid_subscription_module');
	});

	it('does not throw for $-prefixed names without a matching binding', () => {
		expect(() => analyze_module('console.log($unknownThing);', options())).not.toThrow();
	});

	it('does not treat runes as store subscriptions even if a binding with the rune name exists', () => {
		expect(() =>
			analyze_module('const state = 1;\nlet x = $state(0);\nexport function f() { x++; return state; }', options())
		).not.toThrow();
	});

	it('throws on syntactically invalid source', () => {
		expect(() => analyze_module('const = ;', options())).toThrow();
	});
});
