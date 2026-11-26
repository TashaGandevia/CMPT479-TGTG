import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createVNode } from '../src/create-element.js';

function make(type, props, key, ref) {
	return createVNode(type, props, key, ref, undefined);
}

describe('cloneElement', () => {
	it('copies type, props, key and ref from the original vnode', () => {
		const ref = () => {};
		const vnode = make('div', { id: 'a', title: 't' }, 'k1', ref);
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('does not mutate the original vnode or its props', () => {
		const vnode = make('div', { id: 'a' }, 'k', undefined);
		const clone = cloneElement(vnode, { id: 'b', extra: 1 });

		expect(vnode.props).toEqual({ id: 'a' });
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props).toEqual({ id: 'b', extra: 1 });
	});

	it('overrides and adds props', () => {
		const vnode = make('span', { a: 1, b: 2 }, undefined, undefined);
		const clone = cloneElement(vnode, { b: 3, c: 4 });
		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = make('div', {}, 'old', undefined);
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = make('div', {}, 'old', undefined);
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
		expect(cloneElement(vnode, {}).key).toBe('old');
	});

	it('uses ref from props for non-function types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = make('div', {}, undefined, oldRef);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('keeps the original ref when no ref is given', () => {
		const oldRef = () => {};
		const vnode = make('div', {}, undefined, oldRef);
		expect(cloneElement(vnode, { a: 1 }).ref).toBe(oldRef);
		expect(cloneElement(vnode).ref).toBe(oldRef);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		const Comp = () => null;
		const newRef = () => {};
		const vnode = make(Comp, { a: 1 }, undefined, undefined);
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBeUndefined();
		expect(clone.type).toBe(Comp);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = make('div', { children: 'hello' }, undefined, undefined);
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single children argument as-is', () => {
		const vnode = make('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets multiple children arguments as an array', () => {
		const vnode = make('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('an explicit undefined children argument overrides existing children', () => {
		const vnode = make('div', { children: 'old' }, undefined, undefined);
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props).toHaveProperty('children');
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = make('div', {}, undefined, undefined);
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('works with undefined props', () => {
		const vnode = make('p', { a: 1 }, undefined, undefined);
		const clone = cloneElement(vnode, undefined);
		expect(clone.props).toEqual({ a: 1 });
	});

	it('creates a fresh vnode (not marked as original of the source)', () => {
		const vnode = make('div', {}, undefined, undefined);
		const clone = cloneElement(vnode);
		expect(clone._original).not.toBe(vnode._original);
	});
});
