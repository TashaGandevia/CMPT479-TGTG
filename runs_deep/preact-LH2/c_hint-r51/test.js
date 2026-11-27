import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element';
import { NULL } from '../src/constants';

vi.mock('../src/create-element', () => ({
	createVNode: vi.fn()
}));

describe('cloneElement', () => {
	const sentinel = { __vnode: true };

	beforeEach(() => {
		createVNode.mockReset();
		createVNode.mockReturnValue(sentinel);
	});

	it('returns the value produced by createVNode', () => {
		const vnode = { type: 'div', props: {}, key: 'k', ref: null };
		expect(cloneElement(vnode, {})).toBe(sentinel);
		expect(createVNode).toHaveBeenCalledTimes(1);
	});

	it('passes the type of the original vnode and NULL as the last argument', () => {
		const vnode = { type: 'span', props: { a: 1 }, key: undefined, ref: undefined };
		cloneElement(vnode, {});
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('span');
		expect(args[4]).toBe(NULL);
		expect(args).toHaveLength(5);
	});

	it('copies original props and overrides them with new props', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: null, ref: null };
		cloneElement(vnode, { b: 3, c: 4 });
		expect(createVNode.mock.calls[0][1]).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('does not mutate the original vnode props', () => {
		const props = { a: 1 };
		const vnode = { type: 'div', props, key: null, ref: null };
		cloneElement(vnode, { a: 2, z: 9 });
		expect(props).toEqual({ a: 1 });
		expect(createVNode.mock.calls[0][1]).not.toBe(props);
	});

	it('handles undefined / null props argument', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'x', ref: 'r' };
		cloneElement(vnode);
		expect(createVNode.mock.calls[0][1]).toEqual({ a: 1 });
		cloneElement(vnode, null);
		expect(createVNode.mock.calls[1][1]).toEqual({ a: 1 });
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		cloneElement(vnode, { key: 'new' });
		const args = createVNode.mock.calls[0];
		expect(args[1]).not.toHaveProperty('key');
		expect(args[2]).toBe('new');
	});

	it('falls back to the vnode key when no key is provided', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		cloneElement(vnode, { a: 1 });
		expect(createVNode.mock.calls[0][2]).toBe('old');
	});

	it('falls back to the vnode key when provided key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		cloneElement(vnode, { key: 0 });
		expect(createVNode.mock.calls[0][2]).toBe('old');
	});

	it('uses ref from props for non-function types and excludes it from props', () => {
		const newRef = () => {};
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		cloneElement(vnode, { ref: newRef });
		const args = createVNode.mock.calls[0];
		expect(args[1]).not.toHaveProperty('ref');
		expect(args[3]).toBe(newRef);
	});

	it('keeps the vnode ref when no ref is provided', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		cloneElement(vnode, {});
		expect(createVNode.mock.calls[0][3]).toBe(oldRef);
	});

	it('treats ref as a normal prop for function component types', () => {
		const newRef = () => {};
		const oldRef = () => {};
		function Comp() {}
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		cloneElement(vnode, { ref: newRef });
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe(Comp);
		expect(args[1].ref).toBe(newRef);
		expect(args[3]).toBe(oldRef);
	});

	it('does not touch children when only two arguments are given', () => {
		const vnode = { type: 'div', props: { children: 'orig' }, key: null, ref: null };
		cloneElement(vnode, { a: 1 });
		expect(createVNode.mock.calls[0][1].children).toBe('orig');
	});

	it('sets a single child when three arguments are given', () => {
		const vnode = { type: 'div', props: { children: 'orig' }, key: null, ref: null };
		const child = { type: 'b' };
		cloneElement(vnode, {}, child);
		expect(createVNode.mock.calls[0][1].children).toBe(child);
	});

	it('sets children to undefined when third argument is explicitly undefined', () => {
		const vnode = { type: 'div', props: { children: 'orig' }, key: null, ref: null };
		cloneElement(vnode, {}, undefined);
		const props = createVNode.mock.calls[0][1];
		expect(props).toHaveProperty('children');
		expect(props.children).toBeUndefined();
	});

	it('sets an array of children when more than three arguments are given', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(createVNode.mock.calls[0][1].children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		cloneElement(vnode, { children: 'fromProps' }, 'explicit');
		expect(createVNode.mock.calls[0][1].children).toBe('explicit');
	});
});
