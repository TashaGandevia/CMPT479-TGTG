import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.props).not.toBe(original.props);
	});

	it('does not mutate the original vnode props', () => {
		const original = createElement('div', { id: 'a' });
		cloneElement(original, { id: 'b', extra: 1 });

		expect(original.props).toEqual({ id: 'a' });
	});

	it('overrides and adds props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', extra: 1 });

		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
	});

	it('works when props is null or undefined', () => {
		const original = createElement('span', { id: 'a' });

		expect(cloneElement(original, null).props).toEqual({ id: 'a' });
		expect(cloneElement(original, undefined).props).toEqual({ id: 'a' });
	});

	it('keeps original key and ref when none are provided', () => {
		const ref = () => {};
		const original = createElement('div', { key: 'k', ref });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('uses key from props and does not put it in props', () => {
		const original = createElement('div', { key: 'old' });
		const clone = cloneElement(original, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('uses ref from props for DOM elements and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const original = createElement('div', { key: 'orig' });
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('orig');
	});

	it('falls back to the original ref when the provided ref is falsy', () => {
		const ref = () => {};
		const original = createElement('div', { ref });
		const clone = cloneElement(original, { ref: null });

		expect(clone.ref).toBe(ref);
	});

	it('treats ref as a normal prop for function components', () => {
		function Comp() {
			return null;
		}
		const origRef = () => {};
		const newRef = () => {};
		const original = createElement(Comp, { ref: origRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(origRef);
	});

	it('preserves existing children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'a' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'bye');

		expect(clone.props.children).toBe('bye');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, undefined);

		expect(clone.props).toHaveProperty('children');
		expect(clone.props.children).toBeUndefined();
	});

	it('sets an array of children when multiple children are passed', () => {
		const original = createElement('div', null, 'hello');
		const child1 = createElement('b');
		const clone = cloneElement(original, null, child1, 'two', 3);

		expect(clone.props.children).toEqual([child1, 'two', 3]);
	});

	it('children argument overrides children in props', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('children in props are used when no children argument is given', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('creates a fresh vnode with reset internal state', () => {
		const original = createElement('div');
		original._dom = {};
		original._component = {};
		const clone = cloneElement(original);

		expect(clone._dom).toBeNull();
		expect(clone._component).toBeNull();
		expect(clone._original).not.toBe(original._original);
	});

	it('preserves a function component type', () => {
		function Comp() {
			return null;
		}
		const clone = cloneElement(createElement(Comp, { a: 1 }), { b: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props).toEqual({ a: 1, b: 2 });
	});
});
