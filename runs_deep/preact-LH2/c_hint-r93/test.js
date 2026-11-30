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

	it('copies the props of the original vnode', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: null };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.props).not.toBe(vnode.props);
		expect(result.key).toBe('k');
		expect(result.ref).toBe(null);
		expect(result.original).toBe(null);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: undefined, ref: undefined };
		const result = cloneElement(vnode, { b: 3, c: 4 });

		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: undefined };
		const result = cloneElement(vnode, { key: 'new' });

		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: undefined };
		const result = cloneElement(vnode, { key: 0 });

		expect(result.key).toBe('old');
	});

	it('uses ref from props for non-function types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: undefined, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('keeps the original ref when none is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: undefined, ref: oldRef };
		const result = cloneElement(vnode, { a: 1 });

		expect(result.ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const newRef = () => {};
		const oldRef = () => {};
		const vnode = { type: Comp, props: {}, key: undefined, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.props.ref).toBe(newRef);
		expect(result.ref).toBe(oldRef);
	});

	it('sets a single child as children when three arguments are given', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: undefined, ref: undefined };
		const result = cloneElement(vnode, {}, 'new');

		expect(result.props.children).toBe('new');
	});

	it('sets children to an array when more than three arguments are given', () => {
		const vnode = { type: 'div', props: {}, key: undefined, ref: undefined };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');

		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: undefined, ref: undefined };
		const result = cloneElement(vnode, { a: 1 });

		expect(result.props.children).toBe('old');
	});

	it('handles undefined props', () => {
		const vnode = { type: 'span', props: { x: 1 }, key: undefined, ref: undefined };
		const result = cloneElement(vnode, undefined);

		expect(result.props).toEqual({ x: 1 });
	});

	it('overrides children from props with explicit children argument', () => {
		const vnode = { type: 'div', props: {}, key: undefined, ref: undefined };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'explicit');

		expect(result.props.children).toBe('explicit');
	});

	it('passes null as the original vnode to createVNode', () => {
		const vnode = { type: 'div', props: {}, key: undefined, ref: undefined };
		cloneElement(vnode, {});

		expect(createVNode.mock.calls[0][4]).toBe(null);
	});
});
