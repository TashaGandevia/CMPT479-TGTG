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

	it('copies the original props into a new object without mutating the original', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: null };
		const result = cloneElement(vnode, { b: 3, c: 4 });

		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(result.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('works when props argument is undefined', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);

		expect(result.props).toEqual({ a: 1 });
		expect(result.key).toBe('k');
		expect(result.ref).toBe('r');
		expect(result.type).toBe('div');
	});

	it('keeps the original key and ref when none are supplied', () => {
		const vnode = { type: 'div', props: {}, key: 'orig', ref: 'origRef' };
		const result = cloneElement(vnode, { x: 1 });

		expect(result.key).toBe('orig');
		expect(result.ref).toBe('origRef');
	});

	it('overrides key and does not put it into props', () => {
		const vnode = { type: 'div', props: {}, key: 'orig', ref: null };
		const result = cloneElement(vnode, { key: 'new' });

		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'orig', ref: null };
		const result = cloneElement(vnode, { key: 0 });

		expect(result.key).toBe('orig');
	});

	it('overrides ref for non-function types and does not put it into props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: 'old' };
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('treats ref as a normal prop for function (component) types', () => {
		function Comp() {}
		const vnode = { type: Comp, props: {}, key: null, ref: 'old' };
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });

		expect(result.ref).toBe('old');
		expect(result.props.ref).toBe(newRef);
	});

	it('leaves children untouched when no children argument is given', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const result = cloneElement(vnode, {});

		expect(result.props.children).toBe('old');
	});

	it('sets a single child when exactly one child argument is given', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const child = { type: 'span' };
		const result = cloneElement(vnode, {}, child);

		expect(result.props.children).toBe(child);
	});

	it('sets children to undefined when explicitly passed undefined as third argument', () => {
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

	it('sets children to an array when more than one child argument is given', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');

		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children given in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(result.props.children).toBe('fromArg');
	});

	it('calls createVNode once with type, props, key, ref and null as original', () => {
		const vnode = { type: 'p', props: { a: 1 }, key: 'k', ref: 'r' };
		cloneElement(vnode, { b: 2 });

		expect(createVNode).toHaveBeenCalledTimes(1);
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('p');
		expect(args[1]).toEqual({ a: 1, b: 2 });
		expect(args[2]).toBe('k');
		expect(args[3]).toBe('r');
		expect(args[4]).toBeNull();
	});
});
