import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';
import options from '../src/options.js';

describe('cloneElement', () => {
	afterEach(() => {
		delete options.vnode;
	});

	it('copies type and props into a new vnode without mutating the original', () => {
		const original = createVNode('div', { id: 'a', title: 't' }, 'k', 'r', null);
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.props).not.toBe(original.props);
		expect(clone.key).toBe('k');
		expect(clone.ref).toBe('r');
		expect(original.props).toEqual({ id: 'a', title: 't' });
	});

	it('merges and overrides props', () => {
		const original = createVNode('div', { id: 'a', title: 't' }, null, null, null);
		const clone = cloneElement(original, { id: 'b', extra: 1 });

		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
		expect(original.props).toEqual({ id: 'a', title: 't' });
	});

	it('uses key from props when provided and does not place it in props', () => {
		const original = createVNode('div', {}, 'old', null, null);
		const clone = cloneElement(original, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createVNode('div', {}, 'old', null, null);
		expect(cloneElement(original, { key: 0 }).key).toBe('old');
		expect(cloneElement(original, {}).key).toBe('old');
	});

	it('uses ref from props for non-function types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createVNode('div', {}, null, oldRef, null);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('keeps the original ref when no new ref is provided', () => {
		const oldRef = () => {};
		const original = createVNode('div', {}, null, oldRef, null);
		expect(cloneElement(original, {}).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const original = createVNode(Comp, {}, null, oldRef, null);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps existing children when no children argument is passed', () => {
		const original = createVNode('div', { children: 'hello' }, null, null, null);
		const clone = cloneElement(original, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single children argument directly', () => {
		const original = createVNode('div', { children: 'hello' }, null, null, null);
		const clone = cloneElement(original, null, 'world');
		expect(clone.props.children).toBe('world');
	});

	it('sets children to an array when more than one child is passed', () => {
		const original = createVNode('div', {}, null, null, null);
		const clone = cloneElement(original, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children with undefined when explicitly passed as the third argument', () => {
		const original = createVNode('div', { children: 'hello' }, null, null, null);
		const clone = cloneElement(original, null, undefined);
		expect(clone.props.children).toBeUndefined();
		expect(clone.props).toHaveProperty('children');
	});

	it('children argument takes precedence over children in props', () => {
		const original = createVNode('div', {}, null, null, null);
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('handles undefined props', () => {
		const original = createVNode('span', { a: 1 }, null, null, null);
		const clone = cloneElement(original, undefined);
		expect(clone.props).toEqual({ a: 1 });
	});

	it('invokes options.vnode hook with the new vnode', () => {
		const original = createVNode('div', {}, null, null, null);
		const hook = vi.fn();
		options.vnode = hook;
		const clone = cloneElement(original, { id: 'z' });

		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});

	it('gives the clone a different internal id than the original', () => {
		const original = createVNode('div', {}, null, null, null);
		const clone = cloneElement(original);
		expect(clone._original).not.toBe(original._original);
	});
});
