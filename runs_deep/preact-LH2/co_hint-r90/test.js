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

function Comp() {}

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('copies type, props, key and ref from the original vnode', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 }, key: 'k', ref: 'r' };
		const result = cloneElement(vnode);
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ a: 1, b: 2 });
		expect(result.key).toBe('k');
		expect(result.ref).toBe('r');
		expect(result.original).toBeNull();
	});

	it('does not mutate the original props and returns a new props object', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: null, ref: null };
		const result = cloneElement(vnode, { a: 2, c: 3 });
		expect(vnode.props).toEqual({ a: 1 });
		expect(result.props).not.toBe(vnode.props);
		expect(result.props).toEqual({ a: 2, c: 3 });
	});

	it('overrides existing props and adds new props', () => {
		const vnode = { type: 'div', props: { a: 1, b: 2 } };
		const result = cloneElement(vnode, { b: 'x', c: 'y' });
		expect(result.props).toEqual({ a: 1, b: 'x', c: 'y' });
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old' };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('uses ref from props for non-function types and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, ref: 'oldRef' };
		const newRef = () => {};
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('keeps the original ref when no new ref is given', () => {
		const oldRef = {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
	});

	it('ignores ref in props for component (function) types', () => {
		const oldRef = {};
		const vnode = { type: Comp, props: { x: 1 }, ref: oldRef };
		const result = cloneElement(vnode, { ref: 'newRef' });
		expect(result.ref).toBe(oldRef);
		// ref is neither applied nor copied into props
		expect(result.props).toEqual({ x: 1 });
		expect(result.type).toBe(Comp);
	});

	it('sets a single child when exactly three arguments are given', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, {}, 'new');
		expect(result.props.children).toBe('new');
	});

	it('sets children to an array when more than three arguments are given', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to an array of two when four arguments are given', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, null, 'a', 'b');
		expect(result.props.children).toEqual(['a', 'b']);
	});

	it('overrides children from props with explicit children argument', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'explicit');
		expect(result.props.children).toBe('explicit');
	});

	it('keeps existing children when no children arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'keep' } };
		const result = cloneElement(vnode, { a: 1 });
		expect(result.props.children).toBe('keep');
	});

	it('explicitly passing undefined children overrides existing children', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('handles null props', () => {
		const vnode = { type: 'span', props: { a: 1 }, key: 'k' };
		const result = cloneElement(vnode, null);
		expect(result.props).toEqual({ a: 1 });
		expect(result.key).toBe('k');
	});

	it('passes null as the original argument to createVNode', () => {
		const vnode = { type: 'p', props: {} };
		cloneElement(vnode, {});
		expect(createVNode.mock.calls[0][4]).toBeNull();
	});
});
