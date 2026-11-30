import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('preserves the type and copies props from the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('b');
	});

	it('does not share the props object with the original', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode, { id: 'z', extra: 1 });

		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.extra).toBeUndefined();
	});

	it('overrides existing props and adds new ones', () => {
		const vnode = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(vnode, { id: 'new', className: 'c' });

		expect(clone.props.id).toBe('new');
		expect(clone.props.title).toBe('b');
		expect(clone.props.className).toBe('c');
	});

	it('works with null props', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode, null);
		expect(clone.props.id).toBe('a');
	});

	it('keeps the original key when none is given', () => {
		const vnode = createElement('div', { key: 'orig' });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.key).toBe('orig');
	});

	it('overrides the key when provided and does not put it in props', () => {
		const vnode = createElement('div', { key: 'orig' });
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'orig' });
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('orig');
	});

	it('keeps the original ref when none is given', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.ref).toBe(ref);
	});

	it('overrides the ref for DOM element types and keeps it out of props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('treats ref as a normal prop for function component types', () => {
		function Comp() {
			return null;
		}
		const vnode = createElement(Comp, { a: 1 });
		const newRef = () => {};
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(vnode.ref);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child directly when exactly one children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'bye');
		expect(clone.props.children).toBe('bye');
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passing a single array as children keeps that array', () => {
		const vnode = createElement('div');
		const arr = ['a', 'b'];
		const clone = cloneElement(vnode, null, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('explicitly passing undefined children overrides existing children', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = createElement('div', null, 'orig');
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('does not mutate the original vnode', () => {
		const vnode = createElement('div', { id: 'a', key: 'k' }, 'child');
		cloneElement(vnode, { id: 'b', key: 'k2' }, 'other');
		expect(vnode.props.id).toBe('a');
		expect(vnode.key).toBe('k');
		expect(vnode.props.children).toBe('child');
	});
});
