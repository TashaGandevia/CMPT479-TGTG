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

	it('passes type, copied props and null original to createVNode', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		const [type, props, key, ref, original] = createVNode.mock.calls[0];
		expect(type).toBe('div');
		expect(props).toEqual({ a: 1 });
		expect(props).not.toBe(vnode.props);
		expect(key).toBe('k');
		expect(ref).toBe('r');
		expect(original).toBeNull();
		expect(result.type).toBe('div');
	});

	it('does not mutate the original vnode props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		cloneElement(vnode, { a: 2, b: 3 });
		expect(vnode.props).toEqual({ a: 1 });
	});

	it('overrides and adds props', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: null, ref: null };
		const result = cloneElement(vnode, { b: 5, c: 6 });
		expect(result.props).toEqual({ a: 1, b: 5, c: 6 });
	});

	it('works when props are undefined', () => {
		const vnode = { type: 'span', props: { x: 1 }, key: 1, ref: null };
		const result = cloneElement(vnode, undefined);
		expect(result.props).toEqual({ x: 1 });
		expect(result.key).toBe(1);
	});

	it('uses key from props and does not put it into props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to vnode key when props key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 0 });
		expect(result.key).toBe('old');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: 'oldRef' };
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('keeps vnode ref when no ref given', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: 'oldRef' };
		const result = cloneElement(vnode, { a: 1 });
		expect(result.ref).toBe('oldRef');
	});

	it('treats ref as a regular prop for function component types', () => {
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, key: null, ref: 'oldRef' };
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe('oldRef');
		expect(result.props.ref).toBe(newRef);
	});

	it('does not touch children when only two arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, { a: 1 });
		expect(result.props.children).toBe('old');
	});

	it('sets a single child as-is when three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const child = { type: 'span' };
		const result = cloneElement(vnode, null, child);
		expect(result.props.children).toBe(child);
	});

	it('sets children to undefined when third argument is explicitly undefined', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, null, undefined);
		expect(result.props).toHaveProperty('children', undefined);
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('explicit children arguments override children in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'explicit');
		expect(result.props.children).toBe('explicit');
	});
});
