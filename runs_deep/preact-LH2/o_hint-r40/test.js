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
		expect(clone.props).toEqual({ id: 'a', title: 't' });
	});

	it('overrides and adds props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', className: 'c' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.className).toBe('c');
		expect(original.props).toEqual({ id: 'a', title: 't' });
	});

	it('preserves key and ref of the original when not overridden', () => {
		const ref = () => {};
		const original = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('uses key from props and does not put it in props', () => {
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

	it('uses ref from props for DOM element types and does not put it in props', () => {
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
		expect(clone.ref).toBe(original.ref);
	});

	it('keeps original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is given', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('sets children to an array when multiple children are given', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides props.children with the children argument', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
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
