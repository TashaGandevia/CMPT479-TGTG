import { describe, it, expect, vi, beforeEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement, createVNode } from '../src/create-element.js';

vi.mock('../src/create-element.js', async importOriginal => {
	const actual = await importOriginal();
	return {
		...actual,
		createVNode: vi.fn(actual.createVNode)
	};
});

describe('cloneElement', () => {
	beforeEach(() => {
		createVNode.mockClear();
	});

	it('copies props of the original vnode and keeps type', () => {
		const vnode = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props.id).toBe('a');
		expect(clone.props.className).toBe('b');
	});

	it('merges and overrides props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'z', extra: 1 });
		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.extra).toBeUndefined();
		expect(clone.props).not.toBe(vnode.props);
	});

	it('works when props is null or undefined', () => {
		const vnode = createElement('span', { id: 'x' });
		expect(cloneElement(vnode, null).props.id).toBe('x');
		expect(cloneElement(vnode, undefined).props.id).toBe('x');
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
	});

	it('falls back to the original key when no key is given', () => {
		const vnode = createElement('div', { key: 'old' });
		expect(cloneElement(vnode, { id: 1 }).key).toBe('old');
		expect(cloneElement(vnode).key).toBe('old');
	});

	it('falls back to the original key when given key is falsy', () => {
		const vnode = createElement('div', { key: 'old' });
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses ref from props for non-function types and keeps it out of props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('keeps the original ref when none is given', () => {
		const oldRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		expect(cloneElement(vnode, { id: 1 }).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 1 });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const child = createElement('b', null);
		const clone = cloneElement(vnode, null, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when more than one child is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with the children argument', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = createElement('div', null, 'orig');
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('explicit undefined children argument clears children', () => {
		const vnode = createElement('div', null, 'orig');
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('calls createVNode with type, props, key, ref and null original', () => {
		const ref = () => {};
		const vnode = createElement('div', { id: 'a', key: 'k', ref });
		createVNode.mockClear();
		const clone = cloneElement(vnode, { id: 'b' });
		expect(createVNode).toHaveBeenCalledTimes(1);
		const args = createVNode.mock.calls[0];
		expect(args[0]).toBe('div');
		expect(args[1].id).toBe('b');
		expect(args[2]).toBe('k');
		expect(args[3]).toBe(ref);
		expect(args[4]).toBeNull();
		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('produces a vnode with a new _original id distinct from the source', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode);
		expect(clone._original).not.toBe(vnode._original);
	});
});
