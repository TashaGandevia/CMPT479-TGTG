import { describe, it, expect, beforeEach } from 'vitest';
import { analyze_module } from '../packages/svelte/src/compiler/phases/2-analyze/index.js';
import * as state from '../packages/svelte/src/compiler/state.js';

const filename = 'module.svelte.js';

function options(extra = {}) {
	return { filename, dev: false, rootDir: undefined, ...extra };
}

function analyze(source, extra) {
	return analyze_module(source, options(extra));
}

describe('analyze_module', () => {
	beforeEach(() => {
		state.reset({ warning: () => true, filename });
	});

	it('returns an analysis object with module defaults', () => {
		const analysis = analyze('export const a = 1;');

		expect(analysis.runes).toBe(true);
		expect(analysis.immutable).toBe(true);
		expect(analysis.accessors).toBe(false);
		expect(analysis.tracing).toBe(false);
		expect(analysis.name).toBe(filename);
		expect(analysis.classes).toBeInstanceOf(Map);
		expect(analysis.async_deriveds).toBeInstanceOf(Set);
		expect(analysis.pickled_awaits).toBeInstanceOf(Set);
	});

	it('exposes the parsed ast, scope and scopes on module', () => {
		const analysis = analyze('const a = 1; export const b = a;');

		expect(analysis.module.ast.type).toBe('Program');
		expect(analysis.module.ast.body.length).toBe(2);
		expect(analysis.module.scope.get('a')).not.toBe(null);
		expect(analysis.module.scope.get('b')).not.toBe(null);
		expect(analysis.module.scope.get('nope')).toBe(null);
		expect(analysis.module.scopes).toBeInstanceOf(Map);
		expect(analysis.module.has_await).toBe(false);
	});

	it('uses the filename option as the analysis name', () => {
		const analysis = analyze('export const a = 1;', { filename: 'other.svelte.js' });
		expect(analysis.name).toBe('other.svelte.js');
	});

	it('collects comments', () => {
		const analysis = analyze('// hello\nexport const a = 1; /* block */');
		expect(analysis.comments.length).toBe(2);
		expect(analysis.comments[0].type).toBe('Line');
		expect(analysis.comments[0].value).toBe(' hello');
		expect(analysis.comments[1].type).toBe('Block');
		expect(analysis.comments[1].value).toBe(' block ');
	});

	it('handles an empty module', () => {
		const analysis = analyze('');
		expect(analysis.module.ast.body).toEqual([]);
		expect(analysis.runes).toBe(true);
	});

	it('throws on invalid global references starting with $$', () => {
		expect(() => analyze('export const a = $$foo;')).toThrow(
			expect.objectContaining({ code: 'global_reference_invalid' })
		);
	});

	it('throws when referencing $ itself', () => {
		expect(() => analyze('export const a = $;')).toThrow(
			expect.objectContaining({ code: 'global_reference_invalid' })
		);
	});

	it('throws on store subscriptions in modules', () => {
		expect(() => analyze('const count = 1;\nexport const a = $count;')).toThrow(
			expect.objectContaining({ code: 'store_invalid_subscription_module' })
		);
	});

	it('does not treat runes as store subscriptions', () => {
		expect(() =>
			analyze('let count = $state(0); export function inc() { count++; }')
		).not.toThrow();
	});

	it('does not throw for $-prefixed names without a matching binding', () => {
		expect(() => analyze('export const a = $unknown;')).not.toThrow(
			expect.objectContaining({ code: 'store_invalid_subscription_module' })
		);
	});

	it('throws on syntax errors', () => {
		expect(() => analyze('const = ;')).toThrow();
	});

	it('records errors with the filename', () => {
		try {
			analyze('export const a = $$foo;');
			expect.unreachable();
		} catch (err) {
			expect(err.code).toBe('global_reference_invalid');
			expect(err.filename).toBe(filename);
		}
	});
});
