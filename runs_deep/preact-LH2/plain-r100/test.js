import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('copies the type and props of the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 'b' });
		const cloned = cloneElement(vnode);

		expect(cloned).not.toBe(vnode);
		expect(cloned.type).toBe('div');
		expect(cloned.props).toEqual({ id: 'a', title: 'b' });
		expect(cloned.props).not.toBe(vnode.props);
	});

	it('merges and overrides props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 'b' });
		const cloned = cloneElement(vnode, { id: 'z', extra: 1 });

		expect(cloned.props).toEqual({ id: 'z', title: 'b', extra: 1 });
		expect(vnode.props).toEqual({ id: 'a', title: 'b' });
	});

	it('keeps the original key when none is provided', () => {
		const vnode = createElement('div', { key: 'orig' });
		const cloned = cloneElement(vnode, { id: 'x' });

		expect(cloned.key).toBe('orig');
	});

	it('overrides the key with the one from props and does not put it in props', () => {
		const vnode = createElement('div', { key: 'orig' });
		const cloned = cloneElement(vnode, { key: 'new' });

		expect(cloned.key).toBe('new');
		expect(cloned.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const vnode = createElement('div', { key: 'orig' });
		const cloned = cloneElement(vnode, { key: 0 });

		expect(cloned.key).toBe('orig');
	});

	it('keeps the original ref when none is provided', () => {
		const ref = () => {};
		const vnode = createElement('div', { ref });
		const cloned = cloneElement(vnode, { id: 'x' });

		expect(cloned.ref).toBe(ref);
	});

	it('overrides the ref for DOM element vnodes and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const cloned = cloneElement(vnode, { ref: newRef });

		expect(cloned.ref).toBe(newRef);
		expect(cloned.props).not.toHaveProperty('ref');
	});

	it('treats ref as a normal prop for function component vnodes', () => {
		function Comp() {
			return null;
		}
		const ref = () => {};
		const vnode = createElement(Comp, { a: 1 });
		const cloned = cloneElement(vnode, { ref });

		expect(cloned.props.ref).toBe(ref);
		expect(cloned.ref).not.toBe(ref);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const cloned = cloneElement(vnode, { id: 'x' });

		expect(cloned.props.children).toBe('hello');
	});

	it('replaces children with a single child argument', () => {
		const vnode = createElement('div', null, 'hello');
		const cloned = cloneElement(vnode, null, 'world');

		expect(cloned.props.children).toBe('world');
		expect(vnode.props.children).toBe('hello');
	});

	it('uses an array of children when multiple children are passed', () => {
		const vnode = createElement('div', null, 'hello');
		const cloned = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(cloned.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = createElement('div', null, 'hello');
		const cloned = cloneElement(vnode, null, undefined);

		expect(cloned.props).toHaveProperty('children');
		expect(cloned.props.children).toBeUndefined();
	});

	it('works when props is null or undefined', () => {
		const vnode = createElement('span', { a: 1 });

		expect(cloneElement(vnode, null).props).toEqual({ a: 1 });
		expect(cloneElement(vnode, undefined).props).toEqual({ a: 1 });
	});

	it('preserves the function type of component vnodes', () => {
		function Comp() {
			return null;
		}
		const vnode = createElement(Comp, { a: 1 });
		const cloned = cloneElement(vnode, { b: 2 });

		expect(cloned.type).toBe(Comp);
		expect(cloned.props).toEqual({ a: 1, b: 2 });
	});
});
