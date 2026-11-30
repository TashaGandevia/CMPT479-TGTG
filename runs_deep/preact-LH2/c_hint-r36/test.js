import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/create-element.js', () => ({
	createVNode: vi.fn()
}));

import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';
import { NULL } from '../src/constants.js';

describe('cloneElement', () => {
	const sentinel = { sentinel: true };

	beforeEach(() => {
		createVNode.mockReset();
		createVNode.mockReturnValue(sentinel);
	});

	it('returns the result of createVNode', () => {
		const vnode = { type: 'div', props: {}, key: 'k', ref: null };
		expect(cloneElement(vnode, {})).toBe(sentinel);
		expect(createVNode).toHaveBeenCalledTimes(1);
	});

	it('passes type, key, ref from the original vnode and NULL as original', () => {
		const ref = () => {};
		const vnode = { type: 'div', props: { a: 1 }, key: 'k1', ref };
		cloneElement(vnode, {});
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('div');
		expect(args[1]).toEqual({ a: 1 });
		expect(args[2]).toBe('k1');
		expect(args[3]).toBe(ref);
		expect(args[4]).toBe(NULL);
		expect(args).toHaveLength(5);
	});

	it('copies props without mutating the original vnode props', () => {
		const vnodeProps = { a: 1, b: 2 };
		const vnode = { type: 'div', props: vnodeProps, key: null, ref: null };
		cloneElement(vnode, { b: 3, c: 4 });
		const passed = createVNode.mock.calls[0][1];
		expect(passed).toEqual({ a: 1, b: 3, c: 4 });
		expect(passed).not.toBe(vnodeProps);
		expect(vnodeProps).toEqual({ a: 1, b: 2 });
	});

	it('uses key from props and does not put it into props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		cloneElement(vnode, { key: 'new', x: 1 });
		const args = createVNode.mock.calls[0];
		expect(args[2]).toBe('new');
		expect(args[1]).toEqual({ x: 1 });
		expect('key' in args[1]).toBe(false);
	});

	it('falls back to vnode.key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		cloneElement(vnode, { key: 0 });
		expect(createVNode.mock.calls[0][2]).toBe('old');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		cloneElement(vnode, { ref: newRef });
		const args = createVNode.mock.calls[0];
		expect(args[3]).toBe(newRef);
		expect('ref' in args[1]).toBe(false);
	});

	it('keeps original ref when props do not contain ref', () => {
		const oldRef = () => {};
		const vnode = { type: 'span', props: {}, key: null, ref: oldRef };
		cloneElement(vnode, { a: 1 });
		expect(createVNode.mock.calls[0][3]).toBe(oldRef);
	});

	it('treats ref as a regular prop for function component types', () => {
		const Comp = () => {};
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		cloneElement(vnode, { ref: newRef });
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe(Comp);
		expect(args[1].ref).toBe(newRef);
		expect(args[3]).toBe(oldRef);
	});

	it('handles undefined and null props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: null };
		cloneElement(vnode);
		cloneElement(vnode, null);
		expect(createVNode.mock.calls[0][1]).toEqual({ a: 1 });
		expect(createVNode.mock.calls[1][1]).toEqual({ a: 1 });
	});

	it('preserves existing children when no children argument is given', () => {
		const vnode = {
			type: 'div',
			props: { children: 'hello' },
			key: null,
			ref: null
		};
		cloneElement(vnode, { a: 1 });
		expect(createVNode.mock.calls[0][1].children).toBe('hello');
	});

	it('sets a single child as-is when exactly three arguments are passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		const child = { type: 'b' };
		cloneElement(vnode, {}, child);
		expect(createVNode.mock.calls[0][1].children).toBe(child);
	});

	it('overrides children with undefined when third argument is explicitly undefined', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		cloneElement(vnode, {}, undefined);
		const passed = createVNode.mock.calls[0][1];
		expect('children' in passed).toBe(true);
		expect(passed.children).toBeUndefined();
	});

	it('overrides children prop in props with the children argument', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(createVNode.mock.calls[0][1].children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		cloneElement(vnode, { children: 'fromProps' });
		expect(createVNode.mock.calls[0][1].children).toBe('fromProps');
	});

	it('collects multiple children into an array', () => {
		const vnode = {
			type: 'div',
			props: { children: 'old' },
			key: null,
			ref: null
		};
		cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(createVNode.mock.calls[0][1].children).toEqual(['a', 'b', 'c']);
	});

	it('creates an array for exactly two children', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		cloneElement(vnode, {}, 'a', 'b');
		expect(createVNode.mock.calls[0][1].children).toEqual(['a', 'b']);
	});
});
