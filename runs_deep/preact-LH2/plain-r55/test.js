import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('preserves type and copies props of the original vnode', () => {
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

	it('does not mutate the original vnode or its props', () => {
		const vnode = createElement('div', { id: 'a' });
		cloneElement(vnode, { id: 'b', extra: 1 }, 'child');

		expect(vnode.props).toEqual({ id: 'a' });
	});

	it('handles null and undefined props', () => {
		const vnode = createElement('span', { id: 'a' });

		expect(cloneElement(vnode, null).props).toEqual({ id: 'a' });
		expect(cloneElement(vnode, undefined).props).toEqual({ id: 'a' });
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = vi.fn();
		const vnode = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(vnode, { id: 'x' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('uses key from props and does not copy it into props', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 0 });

		expect(clone.key).toBe('k1');
	});

	it('uses ref from props for DOM element vnodes and does not copy it into props', () => {
		const oldRef = vi.fn();
		const newRef = vi.fn();
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('does not treat ref as a vnode ref for function component vnodes', () => {
		const Comp = () => null;
		const oldRef = vi.fn();
		const newRef = vi.fn();
		const vnode = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'a' });

		expect(clone.props.children).toBe('hello');
	});

	it('replaces children with a single child argument', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'world');

		expect(clone.props.children).toBe('world');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, undefined);

		expect(clone.props).toHaveProperty('children');
		expect(clone.props.children).toBeUndefined();
	});

	it('uses an array of children when more than one child is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array child through unchanged when exactly one child argument is given', () => {
		const vnode = createElement('div');
		const arr = ['x', 'y'];
		const clone = cloneElement(vnode, null, arr);

		expect(clone.props.children).toBe(arr);
	});

	it('children passed as an argument take precedence over props.children', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'from-props' }, 'from-arg');

		expect(clone.props.children).toBe('from-arg');
	});

	it('uses props.children when no children argument is given', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'from-props' });

		expect(clone.props.children).toBe('from-props');
	});

	it('creates a fresh vnode that is a distinct object', () => {
		const vnode = createElement('div', { id: 'a' });
		const clone = cloneElement(vnode);

		expect(clone._original).not.toBe(vnode._original);
	});

	it('works with function component types', () => {
		const Comp = () => null;
		const vnode = createElement(Comp, { a: 1 });
		const clone = cloneElement(vnode, { b: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props).toEqual({ a: 1, b: 2 });
	});
});
