import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('copies type and props of the original vnode', () => {
		const vnode = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', className: 'b' });
	});

	it('does not share the props object with the original', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode, { title: 't' });
		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props.title).toBeUndefined();
		expect(vnode.props.id).toBe('a');
	});

	it('overrides and adds props', () => {
		const vnode = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode, { id: 'z', title: 't' });
		expect(clone.props).toEqual({ id: 'z', className: 'b', title: 't' });
	});

	it('works when props argument is undefined or null', () => {
		const vnode = createElement('span', { id: 'a' });
		expect(cloneElement(vnode, undefined).props).toEqual({ id: 'a' });
		expect(cloneElement(vnode, null).props).toEqual({ id: 'a' });
	});

	it('preserves the original key and ref when none are given', () => {
		const ref = () => {};
		const vnode = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('uses a new key from props and does not put it in props', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'old' });
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
		expect(cloneElement(vnode, { key: '' }).key).toBe('old');
	});

	it('uses a new ref for non-function types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('does not treat ref as a ref for component (function) types', () => {
		const Comp = () => null;
		const newRef = () => {};
		const vnode = createElement(Comp, { a: 1 });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(vnode.ref);
		expect(clone.props.ref).toBe(newRef);
		expect(clone.props.a).toBe(1);
	});

	it('keeps the original ref for function types when ref is given', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'a', 'b');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toEqual(['a', 'b']);
	});

	it('sets a single child as given when exactly one children arg is passed', () => {
		const vnode = createElement('div', null, 'a', 'b');
		const clone = cloneElement(vnode, null, 'only');
		expect(clone.props.children).toBe('only');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props).toHaveProperty('children');
		expect(clone.props.children).toBeUndefined();
	});

	it('passes an array child through unchanged for a single children arg', () => {
		const vnode = createElement('div');
		const arr = ['x', 'y'];
		const clone = cloneElement(vnode, null, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('collects multiple children into an array', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('children in props are used when no children argument is given', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('does not modify the original vnode children', () => {
		const vnode = createElement('div', null, 'a');
		cloneElement(vnode, null, 'b', 'c');
		expect(vnode.props.children).toBe('a');
	});

	it('returns a fresh vnode with no rendered children', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode);
		expect(clone._children == null).toBe(true);
	});
});
