import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('preserves type and copies props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.props).not.toBe(original.props);
	});

	it('overrides and adds props without changing the original vnode', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', className: 'c' });

		expect(clone.props).toEqual({ id: 'b', title: 't', className: 'c' });
		expect(original.props).toEqual({ id: 'a', title: 't' });
	});

	it('handles null and undefined props', () => {
		const original = createElement('span', { id: 'x' });
		expect(cloneElement(original, null).props).toEqual({ id: 'x' });
		expect(cloneElement(original, undefined).props).toEqual({ id: 'x' });
	});

	it('keeps the original key when none is provided', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { id: 'z' });
		expect(clone.key).toBe('k1');
	});

	it('uses the new key and does not copy it into props', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 'k2' });
		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 0 });
		expect(clone.key).toBe('k1');
	});

	it('keeps the original ref when none is provided', () => {
		const ref = () => {};
		const original = createElement('div', { ref });
		const clone = cloneElement(original, { id: 'z' });
		expect(clone.ref).toBe(ref);
	});

	it('uses the new ref for DOM elements and does not copy it into props', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const original = createElement('div', { ref: ref1 });
		const clone = cloneElement(original, { ref: ref2 });
		expect(clone.ref).toBe(ref2);
		expect('ref' in clone.props).toBe(false);
	});

	it('does not treat ref specially for function components', () => {
		const Comp = () => null;
		const ref1 = () => {};
		const ref2 = () => {};
		const original = createElement(Comp, { ref: ref1 });
		const clone = cloneElement(original, { ref: ref2 });
		expect(clone.ref).toBe(ref1);
		expect(clone.props.ref).toBe(ref2);
	});

	it('keeps the original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'a' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'world');
		expect(clone.props.children).toBe('world');
	});

	it('sets an array of children when multiple children are passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children when an explicit undefined children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, undefined);
		expect(clone.props.children).toBeUndefined();
		expect('children' in clone.props).toBe(true);
	});

	it('children argument takes precedence over children in props', () => {
		const original = createElement('div', null);
		const clone = cloneElement(original, { children: 'from props' }, 'from arg');
		expect(clone.props.children).toBe('from arg');
	});

	it('uses children from props when no children argument is passed', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, { children: 'new' });
		expect(clone.props.children).toBe('new');
	});

	it('works with function component types', () => {
		const Comp = () => null;
		const original = createElement(Comp, { a: 1 });
		const clone = cloneElement(original, { b: 2 });
		expect(clone.type).toBe(Comp);
		expect(clone.props).toEqual({ a: 1, b: 2 });
	});
});
