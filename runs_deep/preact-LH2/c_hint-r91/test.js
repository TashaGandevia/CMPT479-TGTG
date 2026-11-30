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

	it('copies type, props, key and ref from the original vnode', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.key).toBe('k');
		expect(result.ref).toBe('r');
		expect(result.original).toBeNull();
	});

	it('does not mutate the original props and creates a new props object', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		const result = cloneElement(vnode, { a: 2, c: 3 });
		expect(result.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1 });
		expect(result.props).toEqual({ a: 2, c: 3 });
	});

	it('overrides key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to vnode key when the key override is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 0 });
		expect(result.key).toBe('old');
	});

	it('overrides ref for non-function types', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: 'oldRef' };
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('puts ref into props for function component types and keeps the old ref', () => {
		const vnode = {
			type: function Comp() {},
			props: {},
			key: null,
			ref: 'oldRef'
		};
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe('oldRef');
		expect(result.props.ref).toBe(newRef);
	});

	it('does not touch children when no children argument is given', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, { x: 1 });
		expect(result.props.children).toBe('orig');
	});

	it('sets a single child directly (not as an array)', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, null, 'child');
		expect(result.props.children).toBe('child');
	});

	it('sets children to undefined when passed explicitly as undefined', () => {
		const vnode = {
			type: 'div',
			props: { children: 'orig' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, null, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('sets multiple children as an array', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument given', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});

	it('handles null/undefined props', () => {
		const vnode = { type: 'span', props: { a: 1 }, key: null, ref: null };
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('calls createVNode with the expected arguments', () => {
		const vnode = { type: 'p', props: { a: 1 }, key: 'k', ref: 'r' };
		cloneElement(vnode, { b: 2 });
		expect(createVNode).toHaveBeenCalledWith(
			'p',
			{ a: 1, b: 2 },
			'k',
			'r',
			null
		);
	});
});
