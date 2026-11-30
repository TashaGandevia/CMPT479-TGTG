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

	it('copies the type and props of the original vnode', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: null };
		const result = cloneElement(vnode);
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.key).toBe('k');
		expect(result.ref).toBe(null);
	});

	it('passes null as the original argument', () => {
		const vnode = { type: 'div', props: {}, key: undefined, ref: undefined };
		const result = cloneElement(vnode);
		expect(result.original).toBe(null);
	});

	it('does not mutate the original vnode props', () => {
		const props = { a: 1 };
		const vnode = { type: 'div', props, key: null, ref: null };
		const result = cloneElement(vnode, { a: 2, c: 3 });
		expect(props).toEqual({ a: 1 });
		expect(result.props).not.toBe(props);
		expect(result.props).toEqual({ a: 2, c: 3 });
	});

	it('overrides and adds props', () => {
		const vnode = { type: 'span', props: { a: 1, b: 2 }, key: null, ref: null };
		const result = cloneElement(vnode, { b: 'x', c: 'y' });
		expect(result.props).toEqual({ a: 1, b: 'x', c: 'y' });
	});

	it('uses key from props and does not put it in normalized props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).toEqual({ a: 1 });
		expect('key' in result.props).toBe(false);
	});

	it('keeps the original key when props has no key', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, { a: 1 }).key).toBe('old');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect('ref' in result.props).toBe(false);
	});

	it('keeps the original ref when props has no ref', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		expect(cloneElement(vnode, {}).ref).toBe(oldRef);
	});

	it('keeps the original ref when the new ref is falsy', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		expect(cloneElement(vnode, { ref: null }).ref).toBe(oldRef);
	});

	it('treats ref as a regular prop for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: Comp, props: { a: 1 }, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
		expect(result.type).toBe(Comp);
	});

	it('does not touch children when only vnode and props are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, { a: 1 });
		expect(result.props.children).toBe('old');
	});

	it('sets a single child as-is when three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, {}, 'new');
		expect(result.props.children).toBe('new');
	});

	it('sets children to undefined when the third argument is explicitly undefined', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, {}, undefined);
		expect('children' in result.props).toBe(true);
		expect(result.props.children).toBeUndefined();
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('wraps even two extra children in an array', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, null, 'a', 'b');
		expect(result.props.children).toEqual(['a', 'b']);
	});

	it('handles null props', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: null };
		const result = cloneElement(vnode, null);
		expect(result.props).toEqual({ a: 1 });
		expect(result.key).toBe('k');
	});

	it('explicit children argument overrides children given in props', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});
});
