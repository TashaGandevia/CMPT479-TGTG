import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('copies the type and props of the original vnode', () => {
		const vnode = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.className).toBe('b');
	});

	it('merges new props and overrides existing ones', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'z', extra: 1 });

		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = createElement('div', { id: 'a' });
		cloneElement(vnode, { id: 'z', extra: 1 }, 'child');

		expect(vnode.props.id).toBe('a');
		expect(vnode.props.extra).toBeUndefined();
		expect(vnode.props.children).toBeUndefined();
	});

	it('works when props is undefined or null', () => {
		const vnode = createElement('span', { id: 'x' });
		expect(cloneElement(vnode, undefined).props.id).toBe('x');
		expect(cloneElement(vnode, null).props.id).toBe('x');
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = () => {};
		const vnode = createElement('div', { key: 'k', ref });
		const clone = cloneElement(vnode, { id: 'a' });

		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('overrides the key and does not put it into props', () => {
		const vnode = createElement('div', { key: 'k' });
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
	});

	it('overrides the ref for DOM element vnodes and does not put it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'k' });
		const clone = cloneElement(vnode, { key: 0 });

		expect(clone.key).toBe('k');
	});

	it('treats ref as a regular prop for function component vnodes', () => {
		function Comp() {
			return null;
		}
		const ref = () => {};
		const vnode = createElement(Comp, { a: 1 });
		const clone = cloneElement(vnode, { ref });

		expect(clone.type).toBe(Comp);
		expect(clone.props.ref).toBe(ref);
		expect(clone.ref).toBeUndefined();
	});

	it('keeps the original children when no children argument is given', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'a' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, {}, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('passes an array through as children when three arguments are passed', () => {
		const vnode = createElement('div');
		const arr = ['a', 'b'];
		const clone = cloneElement(vnode, {}, arr);

		expect(clone.props.children).toBe(arr);
	});

	it('collects multiple children into an array', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, {}, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides a children prop from props with the children arguments', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'prop' }, 'arg');

		expect(clone.props.children).toBe('arg');
	});

	it('uses children from props when no children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'prop' });

		expect(clone.props.children).toBe('prop');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, {}, undefined);

		expect(clone.props.children).toBeUndefined();
	});
});
