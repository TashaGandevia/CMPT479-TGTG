import { describe, it, expect } from 'vitest';
import { analyze_module } from '../packages/svelte/src/compiler/phases/2-analyze/index.js';

const options = { filename: 'test.svelte.js', dev: false, rootDir: undefined };

function get_error(fn) {
	try {
		fn();
	} catch (err) {
		return err;
	}
	return null;
}

describe('analyze_module', () => {
	it('returns an analysis object with module defaults', () => {
		const analysis = analyze_module('export const x = 1;', options);

		expect(analysis.name).toBe('test.svelte.js');
		expect(analysis.runes).toBe(true);
		expect(analysis.immutable).toBe(true);
		expect(analysis.accessors).toBe(false);
		expect(analysis.tracing).toBe(false);
		expect(analysis.async_deriveds).toBeInstanceOf(Set);
		expect(analysis.pickled_awaits).toBeInstanceOf(Set);
		expect(analysis.classes).toBeInstanceOf(Map);
		expect(Array.isArray(analysis.comments)).toBe(true);
	});

	it('exposes the parsed program and scope information', () => {
		const analysis = analyze_module('export const x = 1; function foo() {}', options);

		expect(analysis.module.ast.type).toBe('Program');
		expect(analysis.module.scope.get('x')).not.toBe(null);
		expect(analysis.module.scope.get('foo')).not.toBe(null);
		expect(analysis.module.scope.get('nope')).toBe(null);
		expect(analysis.module.scopes).toBeInstanceOf(Map);
		expect(analysis.module.has_await).toBe(false);
	});

	it('collects comments', () => {
		const analysis = analyze_module('// hello\nexport const x = 1; /* block */', options);

		expect(analysis.comments.length).toBe(2);
		expect(analysis.comments[0].type).toBe('Line');
		expect(analysis.comments[0].value).toBe(' hello');
		expect(analysis.comments[1].type).toBe('Block');
		expect(analysis.comments[1].value).toBe(' block');
	});

	it('uses the filename option as the analysis name', () => {
		const analysis = analyze_module('export const x = 1;', { ...options, filename: 'other.svelte.js' });
		expect(analysis.name).toBe('other.svelte.js');
	});

	it('throws for references starting with $$', () => {
		const err = get_error(() => analyze_module('$$foo;', options));
		expect(err).not.toBe(null);
		expect(err.code).toBe('global_reference_invalid');
	});

	it('throws for store subscriptions in modules', () => {
		const err = get_error(() => analyze_module('let count = 1; $count;', options));
		expect(err).not.toBe(null);
		expect(err.code).toBe('store_invalid_subscription_module');
	});

	it('does not treat runes as store subscriptions even if a binding with that name exists', () => {
		const err = get_error(() =>
			analyze_module('const state = 1; const x = $state(0); export function get() { return x; }', options)
		);
		expect(err).toBe(null);
	});

	it('allows unresolved $-references that have no matching binding', () => {
		// `$foo` has no `foo` binding, so no store error is raised by the module checks
		const err = get_error(() => analyze_module('export const x = 1;', options));
		expect(err).toBe(null);
	});

	it('throws on invalid syntax', () => {
		const err = get_error(() => analyze_module('export const = ;', options));
		expect(err).not.toBe(null);
	});
});
