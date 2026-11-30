import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('preserves the type and copies props from the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 'b' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(vnode, { id: 'z', className: 'c' });

		expect(clone.props).toEqual({ id: 'z', title: 'b', className: 'c' });
		expect(vnode.props).toEqual({ id: 'a', title: 'b' });
	});

	it('works when props is null or undefined', () => {
		const vnode = createElement('span', { id: 'a' });

		expect(cloneElement(vnode, null).props).toEqual({ id: 'a' });
		expect(cloneElement(vnode, undefined).props).toEqual({ id: 'a' });
	});

	it('keeps the original key when no key is given', () => {
		const vnode = createElement('div', { key: 'orig' });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.key).toBe('orig');
	});

	it('overrides the key and does not put it in props', () => {
		const vnode = createElement('div', { key: 'orig' });
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'orig' });
		const clone = cloneElement(vnode, { key: 0 });

		expect(clone.key).toBe('orig');
	});

	it('keeps the original ref when no ref is given', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.ref).toBe(ref);
	});

	it('overrides the ref for DOM element types and does not put it in props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement('div', { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });

		expect(clone.ref).toBe(ref2);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement(Comp, { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });

		expect(clone.ref).toBe(ref1);
		expect(clone.props.ref).toBe(ref2);
	});

	it('keeps the original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const child = createElement('span', null);
		const clone = cloneElement(vnode, null, child);

		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when more than one child is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array child through unchanged when given as the single child', () => {
		const vnode = createElement('div', null);
		const arr = ['a', 'b'];
		const clone = cloneElement(vnode, null, arr);

		expect(clone.props.children).toBe(arr);
	});

	it('sets children to undefined when undefined is explicitly passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, undefined);

		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument overrides children given in props', () => {
		const vnode = createElement('div', null);
		const clone = cloneElement(vnode, { children: 'from props' }, 'from arg');

		expect(clone.props.children).toBe('from arg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = createElement('div', null, 'orig');
		const clone = cloneElement(vnode, { children: 'from props' });

		expect(clone.props.children).toBe('from props');
	});

	it('does not mutate the original vnode', () => {
		const vnode = createElement('div', { id: 'a', key: 'k' }, 'child');
		cloneElement(vnode, { id: 'b', key: 'k2' }, 'other');

		expect(vnode.props.id).toBe('a');
		expect(vnode.props.children).toBe('child');
		expect(vnode.key).toBe('k');
	});
});
