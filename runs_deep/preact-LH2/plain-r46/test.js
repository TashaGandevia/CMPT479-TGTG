import { describe, it, expect, vi } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';

describe('cloneElement', () => {
	it('returns a new vnode with the same type and props', () => {
		const original = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(original.props);
		expect(clone.props).toEqual({ id: 'a', title: 'b' });
	});

	it('preserves the type for function components', () => {
		const Comp = () => null;
		const original = createElement(Comp, { foo: 1 });
		const clone = cloneElement(original);

		expect(clone.type).toBe(Comp);
		expect(clone.props.foo).toBe(1);
	});

	it('merges and overrides props', () => {
		const original = createElement('div', { id: 'a', title: 'b' });
		const clone = cloneElement(original, { id: 'z', extra: true });

		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('b');
		expect(clone.props.extra).toBe(true);
	});

	it('does not mutate the original vnode props', () => {
		const original = createElement('div', { id: 'a' });
		cloneElement(original, { id: 'z', other: 1 }, 'child');

		expect(original.props).toEqual({ id: 'a' });
	});

	it('keeps the original key and ref when none are given', () => {
		const ref = () => {};
		const original = createElement('div', { key: 'k', ref });
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('overrides the key with props.key and does not put it in props', () => {
		const original = createElement('div', { key: 'old' });
		const clone = cloneElement(original, { key: 'new' });

		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when props.key is falsy', () => {
		const original = createElement('div', { key: 'old' });
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('old');
	});

	it('overrides the ref with props.ref for DOM elements', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function components', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps existing children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('passes an array through unchanged as the single children argument', () => {
		const kids = ['a', 'b'];
		const original = createElement('div');
		const clone = cloneElement(original, null, kids);

		expect(clone.props.children).toBe(kids);
	});

	it('collects multiple children into an array', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, undefined);

		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('children argument overrides props.children', () => {
		const original = createElement('div');
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('uses props.children when no children argument is given', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('handles undefined and null props', () => {
		const original = createElement('span', { id: 'q' });

		expect(cloneElement(original, undefined).props).toEqual({ id: 'q' });
		expect(cloneElement(original, null).props).toEqual({ id: 'q' });
	});

	it('invokes the vnode hook for the clone since it is a fresh vnode', async () => {
		const { default: options } = await import('../src/options.js').then(m => ({
			default: m.default
		}));
		const original = createElement('div');
		const spy = vi.fn();
		const prev = options.vnode;
		options.vnode = spy;
		try {
			const clone = cloneElement(original, { id: 'x' });
			expect(spy).toHaveBeenCalledTimes(1);
			expect(spy).toHaveBeenCalledWith(clone);
		} finally {
			options.vnode = prev;
		}
	});
});
