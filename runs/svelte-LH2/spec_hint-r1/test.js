import { describe, it, expect } from 'vitest';
import { analyze_module } from '../packages/svelte/src/compiler/phases/2-analyze/index.js';

const options = (extra = {}) => ({
	filename: 'test.svelte.js',
	dev: false,
	rootDir: undefined,
	...extra
});

describe('analyze_module', () => {
	it('returns an analysis object with module defaults', () => {
		const analysis = analyze_module('export const answer = 42;', options());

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

	it('exposes the parsed AST and scope information', () => {
		const analysis = analyze_module('export const answer = 42;', options());

		expect(analysis.module.ast.type).toBe('Program');
		expect(analysis.module.scope).toBeDefined();
		expect(analysis.module.scopes).toBeInstanceOf(Map);
		expect(analysis.module.scope.get('answer')).not.toBeNull();
		expect(analysis.module.scope.get('missing')).toBeNull();
		expect(analysis.module.has_await).toBe(false);
	});

	it('uses the filename option as the analysis name', () => {
		const analysis = analyze_module('export const a = 1;', options({ filename: 'other.svelte.ts' }));
		expect(analysis.name).toBe('other.svelte.ts');
	});

	it('collects comments from the source', () => {
		const analysis = analyze_module(
			'// line comment\n/* block comment */\nexport const a = 1;',
			options()
		);
		expect(analysis.comments.length).toBe(2);
		expect(analysis.comments[0].value).toContain('line comment');
		expect(analysis.comments[1].value).toContain('block comment');
	});

	it('handles an empty module', () => {
		const analysis = analyze_module('', options());
		expect(analysis.module.ast.type).toBe('Program');
		expect(analysis.module.ast.body).toHaveLength(0);
	});

	it('throws for references starting with $$', () => {
		expect(() => analyze_module('export const a = $$foo;', options())).toThrowError(
			expect.objectContaining({ code: 'global_reference_invalid' })
		);
	});

	it('throws for a bare $ reference', () => {
		expect(() => analyze_module('export const a = $;', options())).toThrowError(
			expect.objectContaining({ code: 'global_reference_invalid' })
		);
	});

	it('throws when a store subscription is used in a module', () => {
		expect(() =>
			analyze_module('const count = 1;\nexport const a = $count;', options())
		).toThrowError(expect.objectContaining({ code: 'store_invalid_subscription_module' }));
	});

	it('does not throw for $-prefixed names without a matching binding', () => {
		expect(() => analyze_module('export const a = $unknownThing;', options())).not.toThrow();
	});

	it('does not treat runes as store subscriptions even if a binding with the rune name exists', () => {
		expect(() =>
			analyze_module('const state = 1;\nexport const obj = $state({ a: 1 });', options())
		).not.toThrow();
	});

	it('analyzes modules using runes', () => {
		const analysis = analyze_module(
			'export const obj = $state({ a: 1 });\nexport const d = $derived(obj.a * 2);',
			options()
		);
		expect(analysis.module.scope.get('obj')).not.toBeNull();
		expect(analysis.runes).toBe(true);
	});
});
