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
import { NULL } from '../src/constants.js';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('calls createVNode with the vnode type and NULL as original', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: null };
		cloneElement(vnode, {});
		expect(createVNode).toHaveBeenCalledTimes(1);
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('div');
		expect(args[4]).toBe(NULL);
	});

	it('copies the vnode props into a new object and does not mutate the original', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: undefined, ref: undefined };
		const result = cloneElement(vnode, { b: 3, c: 4 });
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(result.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ a: 1, b: 2 });
	});

	it('works when props argument is undefined', () => {
		const vnode = { type: 'span', props: { x: 1 }, key: 'a', ref: 'r' };
		const result = cloneElement(vnode);
		expect(result.props).toEqual({ x: 1 });
		expect(result.key).toBe('a');
		expect(result.ref).toBe('r');
	});

	it('uses key from props and does not put it in the props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new', other: 1 });
		expect(result.key).toBe('new');
		expect(result.props).toEqual({ other: 1 });
		expect('key' in result.props).toBe(false);
	});

	it('falls back to vnode.key when no key is given or key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, {}).key).toBe('old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses ref from props for non-function types', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: 'oldRef' };
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect('ref' in result.props).toBe(false);
	});

	it('falls back to vnode.ref when no ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		expect(cloneElement(vnode, {}).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.props.ref).toBe(newRef);
		expect(result.ref).toBe(oldRef);
	});

	it('does not touch children when only two arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' }, key: null, ref: null };
		const result = cloneElement(vnode, { a: 1 });
		expect(result.props.children).toBe('orig');
	});

	it('sets a single child when three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' }, key: null, ref: null };
		const result = cloneElement(vnode, {}, 'child');
		expect(result.props.children).toBe('child');
	});

	it('sets children to undefined when explicitly passed as undefined third arg', () => {
		const vnode = { type: 'div', props: { children: 'orig' }, key: null, ref: null };
		const result = cloneElement(vnode, {}, undefined);
		expect('children' in result.props).toBe(true);
		expect(result.props.children).toBeUndefined();
	});

	it('passes an array of children when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('does not keep a single array child unwrapped differently', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const arr = [1, 2];
		const result = cloneElement(vnode, {}, arr);
		expect(result.props.children).toBe(arr);
	});

	it('explicit children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});
});
