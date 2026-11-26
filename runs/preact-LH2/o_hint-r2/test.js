import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and props', () => {
		const original = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props).toEqual(original.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.className).toBe('b');
	});

	it('merges and overrides props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'z', extra: 1 });

		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);
		expect(original.props.id).toBe('a');
		expect(original.props.extra).toBeUndefined();
	});

	it('preserves the original key when none is provided', () => {
		const original = createElement('div', { key: 'orig' });
		const clone = cloneElement(original, { id: 'x' });
		expect(clone.key).toBe('orig');
	});

	it('uses a new key from props and does not put it into props', () => {
		const original = createElement('div', { key: 'orig' });
		const clone = cloneElement(original, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'orig' });
		const clone = cloneElement(original, { key: 0 });
		expect(clone.key).toBe('orig');
	});

	it('preserves the original ref when none is provided', () => {
		const ref = vi.fn();
		const original = createElement('div', { ref });
		const clone = cloneElement(original, { id: 'x' });
		expect(clone.ref).toBe(ref);
	});

	it('uses a new ref for DOM element types and not as a prop', () => {
		const ref1 = vi.fn();
		const ref2 = vi.fn();
		const original = createElement('div', { ref: ref1 });
		const clone = cloneElement(original, { ref: ref2 });
		expect(clone.ref).toBe(ref2);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function component types', () => {
		const Comp = () => null;
		const ref = vi.fn();
		const original = createElement(Comp, {});
		const clone = cloneElement(original, { ref });
		expect(clone.props.ref).toBe(ref);
		expect(clone.ref).toBe(original.ref);
	});

	it('keeps existing children when no children argument is given', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });
		expect(clone.props.children).toBe('hello');
	});

	it('replaces children with a single child argument', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'bye');
		expect(clone.props.children).toBe('bye');
		expect(original.props.children).toBe('hello');
	});

	it('uses an array of children when multiple children are passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined when explicitly passed undefined', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, undefined);
		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument overrides children in props', () => {
		const original = createElement('div', null);
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('children in props are used when no children argument is passed', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('works with undefined or null props', () => {
		const original = createElement('span', { id: 's' });
		expect(cloneElement(original, null).props.id).toBe('s');
		expect(cloneElement(original, undefined).props.id).toBe('s');
	});

	it('keeps function component type', () => {
		const Comp = () => null;
		const original = createElement(Comp, { a: 1 });
		const clone = cloneElement(original, { b: 2 });
		expect(clone.type).toBe(Comp);
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
	});
});
