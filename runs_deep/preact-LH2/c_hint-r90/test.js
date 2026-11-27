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

	it('copies the type and props of the original vnode', () => {
		const vnode = { type: 'div', props: { id: 'a', title: 't' }, key: 'k', ref: null };
		const result = cloneElement(vnode);
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ id: 'a', title: 't' });
		expect(result.key).toBe('k');
		expect(result.original).toBe(NULL);
	});

	it('does not mutate the original props and returns a new props object', () => {
		const vnode = { type: 'div', props: { id: 'a' }, key: undefined, ref: undefined };
		const result = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(vnode.props).toEqual({ id: 'a' });
		expect(result.props).not.toBe(vnode.props);
		expect(result.props).toEqual({ id: 'b', extra: 1 });
	});

	it('works when props argument is undefined or null', () => {
		const vnode = { type: 'span', props: { a: 1 } };
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('uses the key from new props and does not put it in props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: undefined };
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

	it('uses the ref from new props for non-function types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: undefined, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('keeps the original ref when no new ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, ref: oldRef };
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
	});

	it('passes ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: Comp, props: {}, key: undefined, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.type).toBe(Comp);
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('sets a single child as-is when three arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, {}, 'new');
		expect(result.props.children).toBe('new');
		const arr = ['a', 'b'];
		expect(cloneElement(vnode, {}, arr).props.children).toBe(arr);
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with explicit children arguments', () => {
		const vnode = { type: 'div', props: {} };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'explicit');
		expect(result.props.children).toBe('explicit');
	});

	it('keeps existing children when no children arguments are passed', () => {
		const vnode = { type: 'div', props: { children: 'keep' } };
		expect(cloneElement(vnode, { a: 1 }).props.children).toBe('keep');
	});

	it('sets children to undefined if explicitly passed as undefined third argument', () => {
		const vnode = { type: 'div', props: { children: 'old' } };
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('calls createVNode with the expected arguments', () => {
		const ref = () => {};
		const vnode = { type: 'p', props: { a: 1 }, key: 'k', ref };
		cloneElement(vnode, { b: 2 });
		expect(createVNode).toHaveBeenCalledWith(
			'p',
			{ a: 1, b: 2 },
			'k',
			ref,
			NULL
		);
	});
});
