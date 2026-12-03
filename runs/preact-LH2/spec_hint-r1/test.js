import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const original = createElement('div', { id: 'a', className: 'foo' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.className).toBe('foo');
	});

	it('handles null and undefined props', () => {
		const original = createElement('span', { title: 't' });
		expect(cloneElement(original, null).props.title).toBe('t');
		expect(cloneElement(original, undefined).props.title).toBe('t');
	});

	it('overrides and adds props without mutating the original', () => {
		const original = createElement('div', { id: 'a', title: 'x' });
		const clone = cloneElement(original, { id: 'b', extra: 1 });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('x');
		expect(clone.props.extra).toBe(1);
		expect(original.props.id).toBe('a');
		expect(original.props.extra).toBeUndefined();
	});

	it('preserves the original key and ref when not overridden', () => {
		const ref = vi.fn();
		const original = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(original, { id: 'z' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key and does not put it in props', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect(clone.props.key).toBeUndefined();
	});

	it('overrides ref for DOM element types', () => {
		const ref1 = vi.fn();
		const ref2 = vi.fn();
		const original = createElement('div', { ref: ref1 });
		const clone = cloneElement(original, { ref: ref2 });

		expect(clone.ref).toBe(ref2);
		expect(clone.props.ref).toBeUndefined();
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'orig' });
		expect(cloneElement(original, { key: 0 }).key).toBe('orig');
		expect(cloneElement(original, { key: '' }).key).toBe('orig');
	});

	it('keeps the original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('passes an array child through unchanged for a single children argument', () => {
		const original = createElement('div');
		const kids = ['a', 'b'];
		const clone = cloneElement(original, null, kids);

		expect(clone.props.children).toBe(kids);
	});

	it('collects multiple children into an array', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('explicitly passing undefined children overrides existing children', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('children argument takes precedence over children in props', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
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
