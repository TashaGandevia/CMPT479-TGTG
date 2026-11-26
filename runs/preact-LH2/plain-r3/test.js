import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('preserves the type and copies props into a new props object', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.title).toBe('t');
	});

	it('overrides and adds props without mutating the original vnode', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', lang: 'en' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.lang).toBe('en');

		expect(original.props.id).toBe('a');
		expect(original.props.lang).toBeUndefined();
	});

	it('accepts null props', () => {
		const original = createElement('span', { id: 'x' });
		const clone = cloneElement(original, null);
		expect(clone.props.id).toBe('x');
		expect(clone.type).toBe('span');
	});

	it('keeps the original key when none is given', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { id: 'z' });
		expect(clone.key).toBe('k1');
	});

	it('uses the key from props and does not put it in props', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 'k2' });
		expect(clone.key).toBe('k2');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the given key is falsy', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 0 });
		expect(clone.key).toBe('k1');
	});

	it('keeps the original ref when none is given', () => {
		const ref = () => {};
		const original = createElement('div', { ref });
		const clone = cloneElement(original, { id: 'z' });
		expect(clone.ref).toBe(ref);
	});

	it('overrides ref for DOM element types and keeps it out of props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'a' });
		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const child = createElement('b', null, 'x');
		const clone = cloneElement(original, null, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets children as an array when multiple children are passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children when explicitly passed undefined as third argument', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, undefined);
		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over props.children', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { children: 'from-props' }, 'arg');
		expect(clone.props.children).toBe('arg');
	});

	it('uses props.children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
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
