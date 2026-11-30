import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/create-element.js', () => ({
	createVNode: vi.fn((type, props, key, ref, original) => ({
		type,
		props,
		key,
		ref,
		original
	}))
}));

import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('copies the props of the original vnode without mutating them', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: null };
		const result = cloneElement(vnode);
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
		result.props.a = 99;
		expect(vnode.props.a).toBe(1);
	});

	it('preserves the type', () => {
		const Comp = () => null;
		expect(cloneElement({ type: 'span', props: {} }).type).toBe('span');
		expect(cloneElement({ type: Comp, props: {} }).type).toBe(Comp);
	});

	it('overrides and adds props', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { b: 3, c: 4 });
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('handles null/undefined props argument', () => {
		const vnode = { type: 'div', props: { a: 1 } };
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('passes null as the original argument to createVNode', () => {
		cloneElement({ type: 'div', props: {} });
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(createVNode.mock.calls[0][4]).toBeNull();
	});

	it('returns the value returned by createVNode', () => {
		const result = cloneElement({ type: 'div', props: {} });
		expect(result).toBe(createVNode.mock.results[0].value);
	});

	describe('key', () => {
		it('uses the key from props and does not put it in props', () => {
			const result = cloneElement(
				{ type: 'div', props: {}, key: 'old' },
				{ key: 'new' }
			);
			expect(result.key).toBe('new');
			expect(result.props).not.toHaveProperty('key');
		});

		it('falls back to the original key', () => {
			const result = cloneElement({ type: 'div', props: {}, key: 'old' }, {});
			expect(result.key).toBe('old');
		});

		it('falls back to the original key when the new key is falsy', () => {
			expect(
				cloneElement({ type: 'div', props: {}, key: 'old' }, { key: '' }).key
			).toBe('old');
			expect(
				cloneElement({ type: 'div', props: {}, key: 'old' }, { key: 0 }).key
			).toBe('old');
		});
	});

	describe('ref', () => {
		it('uses the ref from props for DOM element types', () => {
			const oldRef = () => {};
			const newRef = () => {};
			const result = cloneElement(
				{ type: 'div', props: {}, ref: oldRef },
				{ ref: newRef }
			);
			expect(result.ref).toBe(newRef);
			expect(result.props).not.toHaveProperty('ref');
		});

		it('falls back to the original ref', () => {
			const oldRef = () => {};
			const result = cloneElement({ type: 'div', props: {}, ref: oldRef }, {});
			expect(result.ref).toBe(oldRef);
		});

		it('treats ref as a normal prop for function component types', () => {
			const Comp = () => null;
			const oldRef = () => {};
			const newRef = () => {};
			const result = cloneElement(
				{ type: Comp, props: {}, ref: oldRef },
				{ ref: newRef }
			);
			expect(result.ref).toBe(oldRef);
			expect(result.props.ref).toBe(newRef);
		});
	});

	describe('children', () => {
		it('keeps existing children when no children argument is given', () => {
			const result = cloneElement(
				{ type: 'div', props: { children: 'old' } },
				{ a: 1 }
			);
			expect(result.props.children).toBe('old');
		});

		it('sets a single child when exactly one children argument is given', () => {
			const child = { type: 'b', props: {} };
			const result = cloneElement(
				{ type: 'div', props: { children: 'old' } },
				null,
				child
			);
			expect(result.props.children).toBe(child);
		});

		it('sets an array of children when several are given', () => {
			const result = cloneElement(
				{ type: 'div', props: { children: 'old' } },
				null,
				'a',
				'b',
				'c'
			);
			expect(result.props.children).toEqual(['a', 'b', 'c']);
		});

		it('two extra children produce an array of two', () => {
			const result = cloneElement({ type: 'div', props: {} }, null, 'a', 'b');
			expect(result.props.children).toEqual(['a', 'b']);
		});

		it('an explicit undefined children argument overrides existing children', () => {
			const result = cloneElement(
				{ type: 'div', props: { children: 'old' } },
				null,
				undefined
			);
			expect(result.props).toHaveProperty('children');
			expect(result.props.children).toBeUndefined();
		});

		it('children argument takes precedence over children in props', () => {
			const result = cloneElement(
				{ type: 'div', props: {} },
				{ children: 'fromProps' },
				'fromArg'
			);
			expect(result.props.children).toBe('fromArg');
		});

		it('children in props are used when no children argument is passed', () => {
			const result = cloneElement(
				{ type: 'div', props: { children: 'old' } },
				{ children: 'fromProps' }
			);
			expect(result.props.children).toBe('fromProps');
		});
	});
});
