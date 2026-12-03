import { describe, it, expect, beforeEach } from 'vitest';
import { analyze_module } from '../packages/svelte/src/compiler/phases/2-analyze/index.js';
import * as state from '../packages/svelte/src/compiler/state.js';

function run(source, options = {}) {
	return analyze_module(source, {
		filename: 'test.svelte.js',
		dev: false,
		rootDir: undefined,
		...options
	});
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
	beforeEach(() => {
		try {
			state.reset({ warning: () => false, filename: 'test.svelte.js' });
		} catch {
			// ignore, state reset signature may differ
		}
	});

	it('returns an analysis object with module defaults', () => {
		const analysis = run('export const a = 1;');

		expect(analysis.runes).toBe(true);
		expect(analysis.immutable).toBe(true);
		expect(analysis.accessors).toBe(false);
		expect(analysis.tracing).toBe(false);
		expect(analysis.async_deriveds).toBeInstanceOf(Set);
		expect(analysis.pickled_awaits).toBeInstanceOf(Set);
		expect(analysis.classes).toBeInstanceOf(Map);
		expect(Array.isArray(analysis.comments)).toBe(true);
	});

	it('uses the filename option as the analysis name', () => {
		const analysis = run('export const a = 1;', { filename: 'foo.svelte.js' });
		expect(analysis.name).toBe('foo.svelte.js');
	});

	it('returns the parsed program and scope information', () => {
		const analysis = run('export const a = 1;');

		expect(analysis.module.ast.type).toBe('Program');
		expect(analysis.module.ast.body.length).toBe(1);
		expect(analysis.module.scope).toBeDefined();
		expect(analysis.module.scopes).toBeInstanceOf(Map);
		expect(analysis.module.has_await).toBe(false);
	});

	it('registers top-level declarations in the module scope', () => {
		const analysis = run('const foo = 1; function bar() {} export { foo, bar };');
		const scope = analysis.module.scope;

		expect(scope.declarations.has('foo')).toBe(true);
		expect(scope.declarations.has('bar')).toBe(true);
		expect(scope.get('foo')).not.toBe(null);
		expect(scope.get('missing')).toBe(null);
	});

	it('collects comments', () => {
		const analysis = run('// hello\nexport const a = 1;');

		expect(analysis.comments.length).toBe(1);
		expect(analysis.comments[0].type).toBe('Line');
		expect(analysis.comments[0].value).toBe(' hello');
	});

	it('accepts runes without treating them as store subscriptions', () => {
		const analysis = run('let count = $state(0); export const get = () => count;');
		expect(analysis.module.ast.body.length).toBe(2);
	});

	it('throws for references starting with $$', () => {
		const err = catch_error(() => run('export const x = $$foo;'));
		expect(err).not.toBe(null);
		expect(err.code).toBe('global_reference_invalid');
	});

	it('throws for a reference to $ itself', () => {
		const err = catch_error(() => run('export const x = $;'));
		expect(err).not.toBe(null);
		expect(err.code).toBe('global_reference_invalid');
	});

	it('throws when a store subscription is used in a module', () => {
		const err = catch_error(() => run('let count = 1; export const x = $count;'));
		expect(err).not.toBe(null);
		expect(err.code).toBe('store_invalid_subscription_module');
	});

	it('does not throw for an undeclared $-prefixed name without a matching binding', () => {
		expect(() => run('export const x = $unknownThing;')).not.toThrow();
	});

	it('throws on syntax errors', () => {
		expect(() => run('export const = ;')).toThrow();
	});

	it('handles an empty module', () => {
		const analysis = run('');
		expect(analysis.module.ast.body.length).toBe(0);
		expect(analysis.runes).toBe(true);
	});
});
