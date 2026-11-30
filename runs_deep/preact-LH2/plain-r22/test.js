import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('keeps type and copies props of the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props).toEqual({ id: 'a', title: 't' });
	});

	it('merges and overrides props', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', className: 'c' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.className).toBe('c');
	});

	it('does not mutate the original vnode', () => {
		const vnode = createElement('div', { id: 'a' }, 'child');
		cloneElement(vnode, { id: 'b', extra: 1 }, 'other');

		expect(vnode.props).toEqual({ id: 'a', children: 'child' });
	});

	it('preserves original key and ref when not overridden', () => {
		const ref = () => {};
		const vnode = createElement('div', { key: 'k', ref });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key from props and does not put it in props', () => {
		const vnode = createElement('div', { key: 'k' });
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('overrides ref from props for DOM elements and does not put it in props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement('div', { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });

		expect(clone.ref).toBe(ref2);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('treats ref as a normal prop for function components', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		function Comp() {
			return null;
		}
		const vnode = createElement(Comp, { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });

		expect(clone.type).toBe(Comp);
		expect(clone.ref).toBe(ref1);
		expect(clone.props.ref).toBe(ref2);
	});

	it('falls back to original key when the provided key is falsy', () => {
		const vnode = createElement('div', { key: 'orig' });
		const clone = cloneElement(vnode, { key: 0 });

		expect(clone.key).toBe('orig');
	});

	it('keeps original children when no children argument is passed', () => {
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

	it('sets an array of children when multiple children are passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, undefined);

		expect(clone.props).toHaveProperty('children');
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument overrides children in props', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { children: 'from-props' }, 'from-arg');

		expect(clone.props.children).toBe('from-arg');
	});

	it('uses children from props when no children argument is given', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { children: 'from-props' });

		expect(clone.props.children).toBe('from-props');
	});

	it('handles undefined props', () => {
		const vnode = createElement('p', { id: 'z' });
		const clone = cloneElement(vnode, undefined);

		expect(clone.props).toEqual({ id: 'z' });
	});
});
