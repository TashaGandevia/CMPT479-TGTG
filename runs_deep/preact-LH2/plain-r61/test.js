import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const original = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.className).toBe('b');
	});

	it('overrides and adds props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', extra: 1 });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);

		expect(original.props.id).toBe('a');
		expect(original.props.extra).toBeUndefined();
	});

	it('handles null / undefined props', () => {
		const original = createElement('span', { id: 'x' });
		expect(cloneElement(original, null).props.id).toBe('x');
		expect(cloneElement(original, undefined).props.id).toBe('x');
	});

	it('keeps the original key when none is given', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { id: 'a' });
		expect(clone.key).toBe('k1');
	});

	it('overrides the key and does not put key in props', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 'k2' });
		expect(clone.key).toBe('k2');
		expect(clone.props.key).toBeUndefined();
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 0 });
		expect(clone.key).toBe('k1');
	});

	it('keeps the original ref when none is given', () => {
		const ref = vi.fn();
		const original = createElement('div', { ref });
		const clone = cloneElement(original, { id: 'a' });
		expect(clone.ref).toBe(ref);
	});

	it('overrides the ref for DOM element types and does not put ref in props', () => {
		const ref1 = vi.fn();
		const ref2 = vi.fn();
		const original = createElement('div', { ref: ref1 });
		const clone = cloneElement(original, { ref: ref2 });
		expect(clone.ref).toBe(ref2);
		expect(clone.props.ref).toBeUndefined();
	});

	it('does not override the ref for function component types; passes it as a prop', () => {
		const Comp = () => null;
		const ref1 = vi.fn();
		const ref2 = vi.fn();
		const original = createElement(Comp, { ref: ref1 });
		const clone = cloneElement(original, { ref: ref2 });
		expect(clone.type).toBe(Comp);
		expect(clone.ref).toBe(ref1);
		expect(clone.props.ref).toBe(ref2);
	});

	it('preserves original children when no children argument is given', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'a' });
		expect(clone.props.children).toBe('hello');
	});

	it('replaces children with a single child argument', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'world');
		expect(clone.props.children).toBe('world');
		expect(original.props.children).toBe('hello');
	});

	it('replaces children with an array when multiple children are given', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('passes an array child through unchanged when given as the single children argument', () => {
		const original = createElement('div');
		const kids = ['a', 'b'];
		const clone = cloneElement(original, null, kids);
		expect(clone.props.children).toBe(kids);
	});

	it('children argument takes precedence over children in props', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, { children: 'new' });
		expect(clone.props.children).toBe('new');
	});

	it('works with function component types', () => {
		const Comp = props => props.value;
		const original = createElement(Comp, { value: 1 });
		const clone = cloneElement(original, { value: 2 });
		expect(clone.type).toBe(Comp);
		expect(clone.props.value).toBe(2);
		expect(original.props.value).toBe(1);
	});
});
