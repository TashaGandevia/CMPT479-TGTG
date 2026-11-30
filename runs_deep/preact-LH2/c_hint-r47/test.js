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

	it('calls createVNode once and returns its result', () => {
		const vnode = { type: 'div', props: {}, key: 'k', ref: null };
		const result = cloneElement(vnode, {});
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result).toBe(createVNode.mock.results[0].value);
	});

	it('keeps type, key and ref from the original vnode when no overrides are given', () => {
		const ref = () => {};
		const vnode = { type: 'span', props: { a: 1 }, key: 'orig', ref };
		const result = cloneElement(vnode);
		expect(result.type).toBe('span');
		expect(result.key).toBe('orig');
		expect(result.ref).toBe(ref);
		expect(result.props).toEqual({ a: 1 });
	});

	it('passes null as the original argument', () => {
		const vnode = { type: 'div', props: {}, key: undefined, ref: undefined };
		const result = cloneElement(vnode, {});
		expect(result.original).toBeNull();
	});

	it('merges props, overriding existing ones', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { b: 3, c: 4 });
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('does not mutate the original vnode props', () => {
		const props = { a: 1 };
		const vnode = { type: 'div', props };
		const result = cloneElement(vnode, { a: 2, b: 3 });
		expect(props).toEqual({ a: 1 });
		expect(vnode.props).toBe(props);
		expect(result.props).not.toBe(props);
	});

	it('does not mutate the passed props object', () => {
		const vnode = { type: 'div', props: {} };
		const props = { key: 'x', ref: 'r', a: 1 };
		cloneElement(vnode, props);
		expect(props).toEqual({ key: 'x', ref: 'r', a: 1 });
	});

	it('handles undefined and null props argument', () => {
		const vnode = { type: 'div', props: { a: 1 } };
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
	});

	it('extracts key from props and does not put it in the props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { key: 'new', a: 1 });
		expect(result.key).toBe('new');
		expect(result.props).toEqual({ a: 1 });
		expect('key' in result.props).toBe(false);
	});

	it('falls back to vnode.key when the provided key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		expect(cloneElement(vnode, { key: undefined }).key).toBe('old');
	});

	it('extracts ref from props for DOM element types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect('ref' in result.props).toBe(false);
	});

	it('keeps vnode.ref when no ref is provided', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('does not touch children when only two arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, { a: 1 });
		expect(result.props.children).toBe('old');
	});

	it('does not add children when none exist and only two arguments are passed', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, {});
		expect('children' in result.props).toBe(false);
	});

	it('sets a single child as-is when three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const child = { type: 'b' };
		const result = cloneElement(vnode, {}, child);
		expect(result.props.children).toBe(child);
	});

	it('sets children to undefined when third argument is explicitly undefined', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, {}, undefined);
		expect('children' in result.props).toBe(true);
		expect(result.props.children).toBeUndefined();
	});

	it('sets an array of children when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('wraps two children in an array', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, {}, 'a', 'b');
		expect(result.props.children).toEqual(['a', 'b']);
	});

	it('explicit children arguments override children passed in props', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'explicit');
		expect(result.props.children).toBe('explicit');
	});

	it('children in props are used when no children arguments are given', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});

	it('passes the exact arguments to createVNode', () => {
		const vnode = { type: 'p', props: { x: 1 }, key: 'k', ref: null };
		cloneElement(vnode, { y: 2 });
		expect(createVNode).toHaveBeenCalledWith(
			'p',
			{ x: 1, y: 2 },
			'k',
			null,
			null
		);
	});
});
