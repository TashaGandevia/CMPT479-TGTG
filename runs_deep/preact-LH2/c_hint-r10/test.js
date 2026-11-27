import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';

vi.mock('../src/create-element.js', () => ({
	createVNode: vi.fn((type, props, key, ref, original) => ({
		type,
		props,
		key,
		ref,
		original
	}))
}));

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('copies type and props of the original vnode', () => {
		const vnode = { type: 'div', props: { id: 'a', title: 't' }, key: 'k', ref: null };
		const result = cloneElement(vnode);
		expect(result.type).toBe('div');
		expect(result.props).toEqual({ id: 'a', title: 't' });
		expect(result.key).toBe('k');
		expect(result.ref).toBe(null);
	});

	it('passes null as the original argument to createVNode', () => {
		const vnode = { type: 'div', props: {}, key: undefined, ref: undefined };
		cloneElement(vnode);
		expect(createVNode).toHaveBeenCalledTimes(1);
		expect(createVNode.mock.calls[0][4]).toBe(null);
	});

	it('does not mutate the original props and returns a new props object', () => {
		const origProps = { id: 'a' };
		const vnode = { type: 'div', props: origProps, key: null, ref: null };
		const result = cloneElement(vnode, { id: 'b', extra: 1 });
		expect(origProps).toEqual({ id: 'a' });
		expect(result.props).not.toBe(origProps);
		expect(result.props).toEqual({ id: 'b', extra: 1 });
	});

	it('merges and overrides props', () => {
		const vnode = { type: 'span', props: { a: 1, b: 2 }, key: null, ref: null };
		const result = cloneElement(vnode, { b: 3, c: 4 });
		expect(result.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('works when props is undefined or null', () => {
		const vnode = { type: 'p', props: { a: 1 }, key: null, ref: null };
		expect(cloneElement(vnode).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('uses key from props and does not put it into props', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		const result = cloneElement(vnode, { key: 'new' });
		expect(result.key).toBe('new');
		expect(result.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = { type: 'div', props: {}, key: 'old', ref: null };
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: undefined }).key).toBe('old');
	});

	it('uses ref from props for DOM element types and does not put it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(newRef);
		expect(result.props).not.toHaveProperty('ref');
	});

	it('keeps the original ref when no ref is given', () => {
		const oldRef = () => {};
		const vnode = { type: 'div', props: {}, key: null, ref: oldRef };
		expect(cloneElement(vnode, { id: 'x' }).ref).toBe(oldRef);
	});

	it('treats ref as a regular prop for function component types', () => {
		const Comp = () => null;
		const newRef = () => {};
		const oldRef = () => {};
		const vnode = { type: Comp, props: {}, key: null, ref: oldRef };
		const result = cloneElement(vnode, { ref: newRef });
		expect(result.ref).toBe(oldRef);
		expect(result.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'hello' }, key: null, ref: null };
		expect(cloneElement(vnode, { id: 'x' }).props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, {}, 'new');
		expect(result.props.children).toBe('new');
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(result.props.children).toEqual(['a', 'b', 'c']);
	});

	it('does not flatten an array passed as the single child', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const kids = ['a', 'b'];
		const result = cloneElement(vnode, {}, kids);
		expect(result.props.children).toBe(kids);
	});

	it('overrides children from props when a children argument is given', () => {
		const vnode = { type: 'div', props: {}, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(result.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is given', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, { children: 'fromProps' });
		expect(result.props.children).toBe('fromProps');
	});

	it('sets children to undefined when explicitly passed undefined as third argument', () => {
		const vnode = { type: 'div', props: { children: 'old' }, key: null, ref: null };
		const result = cloneElement(vnode, {}, undefined);
		expect(result.props).toHaveProperty('children');
		expect(result.props.children).toBeUndefined();
	});

	it('calls createVNode with the computed arguments', () => {
		const vnode = { type: 'div', props: { a: 1 }, key: 'k', ref: null };
		cloneElement(vnode, { b: 2 });
		expect(createVNode).toHaveBeenCalledWith('div', { a: 1, b: 2 }, 'k', null, null);
	});
});
