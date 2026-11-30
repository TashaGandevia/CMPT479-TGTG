import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/create-element', () => ({
	createVNode: vi.fn((type, props, key, ref, original) => ({
		type,
		props,
		key,
		ref,
		original
	}))
}));

import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('copies props, type, key and ref from the original vnode', () => {
		const vnode = {
			type: 'div',
			props: { id: 'a', className: 'b' },
			key: 'k1',
			ref: 'r1'
		};
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ id: 'a', className: 'b' });
		expect(result.key).toBe('k1');
		expect(result.ref).toBe('r1');
		expect(result.original).toBe(null);
	});

	it('does not mutate the original props and returns a new props object', () => {
		const vnode = { type: 'div', props: { id: 'a' }, key: null, ref: null };
		const result = cloneElement(vnode, { id: 'z', extra: 1 });

		expect(vnode.props).toEqual({ id: 'a' });
		expect(result.props).not.toBe(vnode.props);
		expect(result.props).toEqual({ id: 'z', extra: 1 });
	});

	it('overrides key from props and does not put key into props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new' });

		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the key override is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('overrides ref for non-function types and keeps it out of props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: 'oldRef' };
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('treats ref as a normal prop for function (component) types and keeps the original ref', () => {
		function Comp() {}
		const vnode = { type: Comp, props: {}, key: null, ref: 'oldRef' };
		const result = cloneElement(vnode, { ref: 'newRef' });

		expect(result.ref).toBe('oldRef');
		expect(result.props.ref).toBe('newRef');
	});

	it('works when props is undefined or null', () => {
		const vnode = { type: 'span', props: { a: 1 }, key: null, ref: null };
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('sets a single child as children when exactly three arguments are passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, {}, 'child');
		expect(result.props.children).toBe('child');
	});

	it('sets children to undefined when three arguments are passed with undefined', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('preserves the original children when no children argument is given', () => {
		const vnode = {
			type: 'div',
			props: { children: 'keep' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, { id: 'x' });
		expect(result.props.children).toBe('keep');
	});

	it('children argument overrides children given in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});

	it('passes null as the original argument to createVNode', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		cloneElement(vnode);
		expect(createVNode.mock.calls[0][4]).toBe(null);
	});
});
