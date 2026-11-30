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

	it('copies the props of the original vnode and passes type through', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		const [type, props, key, ref, original] = createVNode.mock.calls[0];
		expect(type).toBe('div');
		expect(props).toEqual({ a: 1, b: 2 });
		expect(key).toBe('k');
		expect(ref).toBe('r');
		expect(original).toBeNull();
		expect(result.type).toBe('div');
	});

	it('does not mutate the original props and creates a new props object', () => {
		const origProps = { a: 1 };
		const vnode = { type: 'div', props: origProps };
		cloneElement(vnode, { a: 2, c: 3 });

		const props = createVNode.mock.calls[0][1];
		expect(props).not.toBe(origProps);
		expect(origProps).toEqual({ a: 1 });
		expect(props).toEqual({ a: 2, c: 3 });
	});

	it('extracts key from props and does not include it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		cloneElement(vnode, { key: 'new', x: 1 });

		const [, props, key] = createVNode.mock.calls[0];
		expect(key).toBe('new');
		expect(props).toEqual({ x: 1 });
		expect('key' in props).toBe(false);
	});

	it('falls back to vnode key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		cloneElement(vnode, { key: 0 });
		expect(createVNode.mock.calls[0][2]).toBe('old');
	});

	it('extracts ref from props for non-function types', () => {
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		cloneElement(vnode, { ref: newRef });

		const [, props, , ref] = createVNode.mock.calls[0];
		expect(ref).toBe(newRef);
		expect('ref' in props).toBe(false);
	});

	it('keeps ref in props for function (component) types and retains vnode.ref', () => {
		const Comp = () => null;
		const newRef = () => {};
		const oldRef = () => {};
		const vnode = { type: Comp, props: {}, ref: oldRef };
		cloneElement(vnode, { ref: newRef });

		const [type, props, , ref] = createVNode.mock.calls[0];
		expect(type).toBe(Comp);
		expect(props.ref).toBe(newRef);
		expect(ref).toBe(oldRef);
	});

	it('keeps vnode key and ref when props do not provide them', () => {
		const vnode = { type: 'span', props: {}, key: 'kk', ref: 'rr' };
		cloneElement(vnode, { foo: 'bar' });

		const [, , key, ref] = createVNode.mock.calls[0];
		expect(key).toBe('kk');
		expect(ref).toBe('rr');
	});

	it('works when props argument is undefined or null', () => {
		const vnode = { type: 'div', props: { a: 1 } };
		cloneElement(vnode, null);
		expect(createVNode.mock.calls[0][1]).toEqual({ a: 1 });
		cloneElement(vnode, undefined);
		expect(createVNode.mock.calls[1][1]).toEqual({ a: 1 });
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		cloneElement(vnode, { a: 1 });
		expect(createVNode.mock.calls[0][1].children).toBe('orig');
	});

	it('sets a single child as is when exactly three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		const child = { type: 'b' };
		cloneElement(vnode, {}, child);
		expect(createVNode.mock.calls[0][1].children).toBe(child);
	});

	it('sets children to undefined if third argument is explicitly undefined', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		cloneElement(vnode, {}, undefined);
		const props = createVNode.mock.calls[0][1];
		expect('children' in props).toBe(true);
		expect(props.children).toBeUndefined();
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'orig' } };
		cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(createVNode.mock.calls[0][1].children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children given in props', () => {
		const vnode = { type: 'div', props: {} };
		cloneElement(vnode, { children: 'fromProps' }, 'explicit');
		expect(createVNode.mock.calls[0][1].children).toBe('explicit');
	});

	it('returns the value produced by createVNode', () => {
		const sentinel = { sentinel: true };
		createVNode.mockReturnValueOnce(sentinel);
		expect(cloneElement({ type: 'div', props: {} })).toBe(sentinel);
	});
});
