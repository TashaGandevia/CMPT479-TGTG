import { describe, it, expect } from 'vitest';
import { analyze_module } from '../packages/svelte/src/compiler/phases/2-analyze/index.js';

const options = (extra = {}) => ({ filename: 'test.svelte.js', dev: false, ...extra });

function catch_error(fn) {
	try {
		fn();
	} catch (e) {
		return e;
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
		expect(analysis.async_deriveds).toBeInstanceOf(Set);
		expect(analysis.pickled_awaits).toBeInstanceOf(Set);
		expect(analysis.classes).toBeInstanceOf(Map);
	});

	it('uses options.filename as the analysis name', () => {
		const analysis = analyze_module('export const a = 1;', options({ filename: 'foo.svelte.js' }));
		expect(analysis.name).toBe('foo.svelte.js');
	});

	it('name is undefined when no filename is given', () => {
		const analysis = analyze_module('export const a = 1;', { dev: false });
		expect(analysis.name).toBeUndefined();
	});

	it('exposes the parsed program AST', () => {
		const analysis = analyze_module('export const a = 1;', options());
		expect(analysis.module.ast.type).toBe('Program');
		expect(analysis.module.ast.body.length).toBe(1);
		expect(analysis.module.ast.body[0].type).toBe('ExportNamedDeclaration');
	});

	it('creates a module scope containing declared bindings', () => {
		const analysis = analyze_module('const a = 1; function foo() {}', options());
		const { scope, scopes } = analysis.module;

		expect(scope.get('a')).not.toBeNull();
		expect(scope.get('foo')).not.toBeNull();
		expect(scope.get('nope')).toBeNull();
		expect(scopes).toBeInstanceOf(Map);
		expect(typeof analysis.module.has_await).toBe('boolean');
	});

	it('has_await is false when there is no top-level await', () => {
		const analysis = analyze_module('export const a = 1;', options());
		expect(analysis.module.has_await).toBe(false);
	});

	it('collects comments', () => {
		const analysis = analyze_module('// hello\nexport const a = 1; /* block */', options());
		expect(analysis.comments.length).toBe(2);
		expect(analysis.comments[0].type).toBe('Line');
		expect(analysis.comments[0].value).toBe(' hello');
		expect(analysis.comments[1].type).toBe('Block');
		expect(analysis.comments[1].value).toBe(' block ');
	});

	it('has no comments for source without comments', () => {
		const analysis = analyze_module('export const a = 1;', options());
		expect(analysis.comments).toEqual([]);
	});

	it('accepts runes in modules', () => {
		const analysis = analyze_module(
			'let count = $state(0); export function inc() { count++; }',
			options()
		);
		expect(analysis.runes).toBe(true);
		expect(analysis.module.scope.get('count')).not.toBeNull();
	});

	it('works in dev mode', () => {
		const analysis = analyze_module('export const a = 1;', options({ dev: true }));
		expect(analysis.module.ast.type).toBe('Program');
	});

	it('throws global_reference_invalid for $$-prefixed references', () => {
		const err = catch_error(() => analyze_module('const a = $$foo;', options()));
		expect(err).not.toBeNull();
		expect(err.code).toBe('global_reference_invalid');
	});

	it('throws global_reference_invalid for a bare $ reference', () => {
		const err = catch_error(() => analyze_module('const a = $;', options()));
		expect(err).not.toBeNull();
		expect(err.code).toBe('global_reference_invalid');
	});

	it('throws store_invalid_subscription_module for store subscriptions in modules', () => {
		const err = catch_error(() =>
			analyze_module('const count = 1; export const x = $count;', options())
		);
		expect(err).not.toBeNull();
		expect(err.code).toBe('store_invalid_subscription_module');
	});

	it('does not throw store error for runes whose names match no binding', () => {
		expect(() => analyze_module('export const x = $state(1);', options())).not.toThrow();
	});

	it('throws on syntax errors', () => {
		expect(() => analyze_module('const = ;', options())).toThrow();
	});
});
