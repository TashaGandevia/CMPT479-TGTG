import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('t');
	});

	it('merges new props over existing props', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', extra: 1 });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);
	});

	it('does not mutate the original vnode props', () => {
		const original = createElement('div', { id: 'a' });
		cloneElement(original, { id: 'b', extra: 1 });

		expect(original.props.id).toBe('a');
		expect('extra' in original.props).toBe(false);
	});

	it('preserves the original key and ref when none are provided', () => {
		const ref = () => {};
		const original = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key from props and does not put it in props', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('overrides ref from props for DOM element types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const newRef = () => {};
		const original = createElement(Comp, {});
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref == null).toBe(true);
	});

	it('keeps the original ref for function components when ref passed in props', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const original = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(original, { ref: () => {} });

		expect(clone.ref).toBe(oldRef);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'orig' });
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('orig');
	});

	it('keeps existing children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child directly when exactly three arguments are passed', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('sets children to an array when more than one child is passed', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes through an array child as-is when only one child argument is given', () => {
		const original = createElement('div');
		const arr = ['x', 'y'];
		const clone = cloneElement(original, null, arr);

		expect(clone.props.children).toBe(arr);
	});

	it('overrides children with undefined when explicitly passed as third argument', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'from-props' }, 'from-arg');

		expect(clone.props.children).toBe('from-arg');
	});

	it('uses children from props when no children argument is given', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, { children: 'from-props' });

		expect(clone.props.children).toBe('from-props');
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
