import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const original = createElement('div', { id: 'a', title: 'b' });
		const cloned = cloneElement(original);

		expect(cloned).not.toBe(original);
		expect(cloned.type).toBe('div');
		expect(cloned.props).not.toBe(original.props);
		expect(cloned.props.id).toBe('a');
		expect(cloned.props.title).toBe('b');
	});

	it('merges and overrides props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 'b' });
		const cloned = cloneElement(original, { id: 'z', extra: 1 });

		expect(cloned.props.id).toBe('z');
		expect(cloned.props.title).toBe('b');
		expect(cloned.props.extra).toBe(1);

		expect(original.props.id).toBe('a');
		expect(original.props.extra).toBeUndefined();
	});

	it('keeps the original key when none is provided', () => {
		const original = createElement('div', { key: 'k1' });
		const cloned = cloneElement(original, { id: 'x' });
		expect(cloned.key).toBe('k1');
	});

	it('overrides the key and does not put it in props', () => {
		const original = createElement('div', { key: 'k1' });
		const cloned = cloneElement(original, { key: 'k2' });
		expect(cloned.key).toBe('k2');
		expect(cloned.props.key).toBeUndefined();
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'k1' });
		const cloned = cloneElement(original, { key: 0 });
		expect(cloned.key).toBe('k1');
	});

	it('keeps the original ref when none is provided', () => {
		const ref = () => {};
		const original = createElement('div', { ref });
		const cloned = cloneElement(original, { id: 'x' });
		expect(cloned.ref).toBe(ref);
	});

	it('overrides the ref for DOM element vnodes', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const original = createElement('div', { ref: ref1 });
		const cloned = cloneElement(original, { ref: ref2 });
		expect(cloned.ref).toBe(ref2);
		expect(cloned.props.ref).toBeUndefined();
	});

	it('treats ref as a regular prop for function component vnodes', () => {
		const Comp = () => null;
		const ref = () => {};
		const original = createElement(Comp, {});
		const cloned = cloneElement(original, { ref });
		expect(cloned.props.ref).toBe(ref);
		expect(cloned.ref).not.toBe(ref);
	});

	it('preserves existing children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, { id: 'x' });
		expect(cloned.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, null, 'world');
		expect(cloned.props.children).toBe('world');
		expect(original.props.children).toBe('hello');
	});

	it('sets children to an array when multiple children are passed', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, null, 'a', 'b', 'c');
		expect(cloned.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array of children through as-is when given as one argument', () => {
		const original = createElement('div');
		const kids = ['a', 'b'];
		const cloned = cloneElement(original, null, kids);
		expect(cloned.props.children).toBe(kids);
	});

	it('overrides children from props when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, { children: 'from-props' });
		expect(cloned.props.children).toBe('from-props');
	});

	it('children argument takes precedence over props.children', () => {
		const original = createElement('div');
		const cloned = cloneElement(original, { children: 'from-props' }, 'arg');
		expect(cloned.props.children).toBe('arg');
	});

	it('explicit undefined children argument clears children', () => {
		const original = createElement('div', null, 'hello');
		const cloned = cloneElement(original, null, undefined);
		expect(cloned.props.children).toBeUndefined();
	});

	it('works with function component types', () => {
		const Comp = () => null;
		const original = createElement(Comp, { a: 1 });
		const cloned = cloneElement(original, { b: 2 });
		expect(cloned.type).toBe(Comp);
		expect(cloned.props.a).toBe(1);
		expect(cloned.props.b).toBe(2);
	});

	it('handles undefined props argument', () => {
		const original = createElement('span', { id: 's' });
		const cloned = cloneElement(original, undefined);
		expect(cloned.props.id).toBe('s');
		expect(cloned.type).toBe('span');
	});
});
