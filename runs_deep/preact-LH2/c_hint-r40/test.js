import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/create-element.js', () => ({
	createVNode: vi.fn((type, props, key, ref, original) => ({
		type,
		props,
		key,
		ref,
		original
	})),
	createElement: vi.fn(),
	Fragment: vi.fn(),
	createRef: vi.fn(),
	isValidElement: vi.fn()
}));

import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('copies the props of the original vnode and keeps type, key and ref', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);

		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.key).toBe('k');
		expect(result.ref).toBe('r');
	});

	it('passes null as the last argument to createVNode', () => {
		const vnode = { type: 'div', props: {} };
		cloneElement(vnode);
		const args = createVNode.mock.calls[0];
		expect(args).toHaveLength(5);
		expect(args[4]).toBeNull();
	});

	it('does not mutate the original props', () => {
		const props = { a: 1 };
		const vnode = { type: 'div', props };
		const result = cloneElement(vnode, { a: 2, c: 3 });

		expect(props).toEqual({ a: 1 });
		expect(result.props).not.toBe(props);
		expect(result.props).toEqual({ a: 2, c: 3 });
	});

	it('overrides and adds props', () => {
		const vnode = { type: 'span', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { b: 3, c: 4 });
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('handles undefined props argument', () => {
		const vnode = { type: 'span', props: { a: 1 } };
		const result = cloneElement(vnode, undefined);
		expect(result.props).toEqual({ a: 1 });
	});

	it('uses key from props and removes it from the props object', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'old' };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).toEqual({ a: 1 });
		expect('key' in result.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { key: 0 });
		expect(result.key).toBe('old');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		const result = cloneElement(vnode, { ref: 'newRef' });
		expect(result.ref).toBe('newRef');
		expect('ref' in result.props).toBe(false);
	});

	it('keeps original ref when no new ref is given', () => {
		const ref = {};
		const vnode = { type: 'div', props: {}, ref };
		const result = cloneElement(vnode, { a: 1 });
		expect(result.ref).toBe(ref);
	});

	it('treats ref as a regular prop for function-type vnodes', () => {
		const Comp = () => null;
		const vnode = { type: Comp, props: {}, ref: 'oldRef' };
		const result = cloneElement(vnode, { ref: 'newRef' });
		expect(result.props.ref).toBe('newRef');
		expect(result.ref).toBe('oldRef');
	});

	it('keeps the original children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'hello' } };
		const result = cloneElement(vnode, { a: 1 });
		expect(result.props.children).toBe('hello');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const child = { type: 'b' };
		const result = cloneElement(vnode, {}, child);
		expect(result.props.children).toBe(child);
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with explicit children argument', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'explicit');
		expect(result.props.children).toBe('explicit');
	});

	it('sets children to undefined when explicitly passed undefined as third argument', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props.children).toBeUndefined();
		expect('children' in result.props).toBe(true);
	});

	it('uses props.children when no children argument is given', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, { children: 'new' });
		expect(result.props.children).toBe('new');
	});
});
