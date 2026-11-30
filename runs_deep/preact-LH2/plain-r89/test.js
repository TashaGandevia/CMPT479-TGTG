import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('preserves the type and copies props from the original vnode', () => {
		const vnode = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props.id).toBe('a');
		expect(clone.props.className).toBe('b');
	});

	it('does not mutate the original vnode props', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode, { id: 'z', title: 't' });

		expect(vnode.props.id).toBe('a');
		expect(vnode.props.title).toBeUndefined();
		expect(clone.props).not.toBe(vnode.props);
	});

	it('overrides and adds props', () => {
		const vnode = createElement('div', { id: 'a', title: 'x' });
		const clone = cloneElement(vnode, { id: 'b', lang: 'en' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('x');
		expect(clone.props.lang).toBe('en');
	});

	it('keeps the original key when none is given', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { id: 'a' });

		expect(clone.key).toBe('k1');
	});

	it('overrides the key and does not place it in props', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('keeps the original ref when none is given', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		const clone = cloneElement(vnode, { id: 'a' });

		expect(clone.ref).toBe(ref);
	});

	it('overrides the ref for DOM element vnodes and does not place it in props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement('div', { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });

		expect(clone.ref).toBe(ref2);
		expect('ref' in clone.props).toBe(false);
	});

	it('does not override the ref for function component vnodes; passes it as a prop', () => {
		const Comp = () => null;
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement(Comp, { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });

		expect(clone.type).toBe(Comp);
		expect(clone.ref).toBe(ref1);
		expect(clone.props.ref).toBe(ref2);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'a' });

		expect(clone.props.children).toBe('hello');
	});

	it('works when props is undefined or null', () => {
		const vnode = createElement('div', { id: 'a' }, 'child');

		expect(cloneElement(vnode).props.id).toBe('a');
		expect(cloneElement(vnode, null).props.id).toBe('a');
		expect(cloneElement(vnode, null).props.children).toBe('child');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('sets children to an array when multiple children are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array of children through unchanged when given as a single argument', () => {
		const vnode = createElement('div');
		const arr = ['a', 'b'];
		const clone = cloneElement(vnode, null, arr);

		expect(clone.props.children).toBe(arr);
	});

	it('overrides children with undefined when an explicit undefined third argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over a children prop', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'prop' }, 'arg');

		expect(clone.props.children).toBe('arg');
	});

	it('creates a vnode with no dom or rendered children', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode, { id: 'b' });

		expect(clone._dom ?? null).toBeNull();
		expect(clone._children ?? null).toBeNull();
	});
});
