import { describe, it, expect, vi } from 'vitest';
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

	it('does not mutate the original vnode props', () => {
		const original = createElement('div', { id: 'a' });
		cloneElement(original, { id: 'b', extra: 1 });

		expect(original.props.id).toBe('a');
		expect(original.props.extra).toBeUndefined();
	});

	it('overrides existing props and adds new ones', () => {
		const original = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', className: 'c' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.className).toBe('c');
	});

	it('preserves key and ref of the original vnode when none are given', () => {
		const ref = vi.fn();
		const original = createElement('div', { key: 'k', ref });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('uses key from props and does not copy it into props', () => {
		const original = createElement('div', { key: 'old' });
		const clone = cloneElement(original, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
	});

	it('falls back to the original key when the provided key is falsy', () => {
		const original = createElement('div', { key: 'old' });
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('old');
	});

	it('uses ref from props for DOM element vnodes and does not copy it into props', () => {
		const oldRef = vi.fn();
		const newRef = vi.fn();
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('ignores ref in props for component (function type) vnodes', () => {
		const Comp = () => null;
		const oldRef = vi.fn();
		const newRef = vi.fn();
		const original = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('keeps original children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const child = createElement('span', null);
		const clone = cloneElement(original, null, child);

		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when multiple children arguments are passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('works when props is undefined or null', () => {
		const original = createElement('div', { id: 'a' });

		expect(cloneElement(original).props.id).toBe('a');
		expect(cloneElement(original, null).props.id).toBe('a');
		expect(cloneElement(original, undefined).props.id).toBe('a');
	});

	it('works with function component vnodes and preserves the type', () => {
		const Comp = props => props.value;
		const original = createElement(Comp, { value: 1 });
		const clone = cloneElement(original, { value: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props.value).toBe(2);
	});
});
