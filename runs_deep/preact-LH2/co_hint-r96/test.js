import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props).toEqual(original.props);
	});

	it('merges and overrides props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', extra: 1 });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);
		expect(original.props.id).toBe('a');
		expect(original.props.extra).toBeUndefined();
	});

	it('handles null/undefined props', () => {
		const original = createElement('span', { id: 'x' });
		expect(cloneElement(original, null).props.id).toBe('x');
		expect(cloneElement(original, undefined).props.id).toBe('x');
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = () => {};
		const original = createElement('div', { key: 'k', ref });
		const clone = cloneElement(original, { id: 1 });

		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key and does not put it in props', () => {
		const original = createElement('div', { key: 'k' });
		const clone = cloneElement(original, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'k' });
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('k');
	});

	it('overrides ref for DOM element types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('does not treat ref as a ref for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('preserves existing children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'world');

		expect(clone.props.children).toBe('world');
		expect(original.props.children).toBe('hello');
	});

	it('keeps an array passed as the single children argument as-is', () => {
		const original = createElement('div', null, 'hello');
		const arr = ['a', 'b'];
		const clone = cloneElement(original, null, arr);

		expect(clone.props.children).toBe(arr);
	});

	it('sets an array of children when several children are passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children passed via props when children args are given', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'p' }, 'c');

		expect(clone.props.children).toBe('c');
	});

	it('uses children from props when no children argument is given', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, { children: 'p' });

		expect(clone.props.children).toBe('p');
	});

	it('sets children to undefined when explicitly passed undefined as third arg', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('works with function component types', () => {
		const Comp = props => props.children;
		const original = createElement(Comp, { a: 1 });
		const clone = cloneElement(original, { b: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
	});
});
