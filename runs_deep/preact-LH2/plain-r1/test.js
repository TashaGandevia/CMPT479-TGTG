import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('keeps the type and copies props into a new vnode', () => {
		const original = createElement('div', { id: 'a', className: 'x' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.className).toBe('x');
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

	it('works when props is null or undefined', () => {
		const original = createElement('span', { id: 'a' });
		expect(cloneElement(original, null).props.id).toBe('a');
		expect(cloneElement(original, undefined).props.id).toBe('a');
	});

	it('preserves key and ref of the original vnode', () => {
		const ref = vi.fn();
		const original = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(original, { id: 'z' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key via props and does not leave it in props', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect(clone.props.key).toBeUndefined();
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'k1' });
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('k1');
	});

	it('overrides ref via props for DOM element types', () => {
		const oldRef = vi.fn();
		const newRef = vi.fn();
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
		expect('ref' in clone.props).toBe(false);
	});

	it('passes ref through as a regular prop for function component types', () => {
		const Comp = () => null;
		const newRef = vi.fn();
		const original = createElement(Comp, {});
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.type).toBe(Comp);
		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(original.ref);
	});

	it('keeps original children when no children argument is given', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'a' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('sets children to an array when multiple children are passed', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with the children argument', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('clears children when undefined is explicitly passed as the third argument', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('does not mutate the original props when setting children', () => {
		const original = createElement('div', null, 'old');
		cloneElement(original, null, 'new');

		expect(original.props.children).toBe('old');
	});

	it('works with plain vnode-like objects', () => {
		const vnode = { type: 'p', props: { a: 1 }, key: 'x', ref: null };
		const clone = cloneElement(vnode, { b: 2 });

		expect(clone.type).toBe('p');
		expect(clone.props).toEqual({ a: 1, b: 2 });
		expect(clone.key).toBe('x');
	});
});
