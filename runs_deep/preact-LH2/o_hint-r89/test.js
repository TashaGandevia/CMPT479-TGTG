import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('copies type and props from the original vnode', () => {
		const vnode = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', className: 'b' });
	});

	it('does not share the props object with the original', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode, { id: 'b', title: 't' });

		expect(clone.props).not.toBe(vnode.props);
		expect(vnode.props).toEqual({ id: 'a' });
		expect(clone.props).toEqual({ id: 'b', title: 't' });
	});

	it('overrides and adds props', () => {
		const vnode = createElement('span', { a: 1, b: 2 });
		const clone = cloneElement(vnode, { b: 3, c: 4 });

		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('keeps the original key and ref when none are given', () => {
		const ref = () => {};
		const vnode = createElement('div', { key: 'k', ref });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('uses key from props and does not put it into props', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('uses ref from props for DOM element types and does not put it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('treats ref in props as a normal prop for function component types', () => {
		const Comp = () => null;
		const newRef = () => {};
		const vnode = createElement(Comp, {});
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(vnode.ref);
	});

	it('keeps the original ref for function types even if the original had one', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'orig' });

		expect(cloneElement(vnode, { key: 0 }).key).toBe('orig');
		expect(cloneElement(vnode, { key: '' }).key).toBe('orig');
		expect(cloneElement(vnode, { key: null }).key).toBe('orig');
	});

	it('falls back to the original ref when the new ref is falsy', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });

		expect(cloneElement(vnode, { ref: null }).ref).toBe(ref);
		expect(cloneElement(vnode, { ref: undefined }).ref).toBe(ref);
	});

	it('works when props is null or undefined', () => {
		const vnode = createElement('div', { id: 'a' });

		expect(cloneElement(vnode, null).props).toEqual({ id: 'a' });
		expect(cloneElement(vnode, undefined).props).toEqual({ id: 'a' });
	});

	it('preserves existing children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.props.children).toBe('hello');
		expect(clone.props.id).toBe('x');
	});

	it('sets a single child directly (not as an array)', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array child through as-is when only one children argument is given', () => {
		const vnode = createElement('div');
		const kids = ['x', 'y'];
		const clone = cloneElement(vnode, null, kids);

		expect(clone.props.children).toBe(kids);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, undefined);

		expect(clone).toHaveProperty('props.children', undefined);
	});

	it('children argument overrides children passed in props', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('does not mutate the original vnode when children are replaced', () => {
		const vnode = createElement('div', null, 'old');
		cloneElement(vnode, null, 'new');

		expect(vnode.props.children).toBe('old');
	});

	it('preserves function component type', () => {
		const Comp = () => null;
		const vnode = createElement(Comp, { a: 1 });
		const clone = cloneElement(vnode, { b: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props).toEqual({ a: 1, b: 2 });
	});
});
