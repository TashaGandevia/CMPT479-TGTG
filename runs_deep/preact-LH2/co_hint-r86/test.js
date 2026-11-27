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

	it('copies the props of the original vnode without mutating it', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: null };
		const result = cloneElement(vnode);

		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
		expect(result.key).toBe('k');
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: null, ref: null };
		const result = cloneElement(vnode, { b: 3, c: 4 });

		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('handles null or undefined props argument', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'x', ref: null };
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new' });

		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when no or a falsy key is given', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, {}).key).toBe('old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('uses ref from props for non-function types and keeps it out of props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('falls back to the original ref when none is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
	});

	it('treats ref as a regular prop for function-type vnodes', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('keeps the original children when no children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'hello' },
			key: null,
			ref: null
		};
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, null, 'new');
		expect(result.props.children).toBe('new');
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with explicit children arguments', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'explicit');
		expect(result.props.children).toBe('explicit');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, null, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('calls createVNode once with null as the original argument', () => {
		const vnode = { type: 'span', props: { a: 1 }, key: 'k', ref: null };
		cloneElement(vnode, { b: 2 });

		expect(createVNode).toHaveBeenCalledTimes(1);
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('span');
		expect(args[1]).toEqual({ a: 1, b: 2 });
		expect(args[2]).toBe('k');
		expect(args[3]).toBe(null);
		expect(args[4]).toBe(null);
	});
});
