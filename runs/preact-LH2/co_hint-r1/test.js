import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import { options } from '../src/options.js';

describe('cloneElement', () => {
	afterEach(() => {
		delete options.vnode;
	});

	it('returns a new vnode with the same type and props', () => {
		const original = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual(original.props);
		expect(clone.props).not.toBe(original.props);
	});

	it('preserves key and ref of the original when no overrides given', () => {
		const ref = () => {};
		const original = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(original, {});

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('merges and overrides props without mutating the original', () => {
		const original = createElement('div', { a: 1, b: 2 });
		const clone = cloneElement(original, { b: 3, c: 4 });

		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(3);
		expect(clone.props.c).toBe(4);
		expect(original.props.b).toBe(2);
		expect('c' in original.props).toBe(false);
	});

	it('uses key from props as vnode key and not as a prop', () => {
		const original = createElement('div', { key: 'old' });
		const clone = cloneElement(original, { key: 'new' });

		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = createElement('div', { key: 'old' });
		const clone = cloneElement(original, { key: 0 });

		expect(clone.key).toBe('old');
	});

	it('uses ref from props as vnode ref for DOM element types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement('div', { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a regular prop for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const original = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(oldRef);
	});

	it('does not change children when no children argument is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, { id: 'x' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single children argument directly', () => {
		const original = createElement('div', null, 'hello');
		const child = createElement('span', null);
		const clone = cloneElement(original, null, child);

		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when more than one child is passed', () => {
		const original = createElement('div', null, 'hello');
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('overrides children from props with explicit children arguments', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, { children: 'fromProps' }, 'new');

		expect(clone.props.children).toBe('new');
	});

	it('sets children to undefined when explicitly passed undefined', () => {
		const original = createElement('div', null, 'old');
		const clone = cloneElement(original, null, undefined);

		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('handles props being null or undefined', () => {
		const original = createElement('div', { id: 'a' });

		expect(cloneElement(original, null).props.id).toBe('a');
		expect(cloneElement(original, undefined).props.id).toBe('a');
	});

	it('invokes the options.vnode hook with the new vnode', () => {
		const original = createElement('div', { id: 'a' });
		const hook = vi.fn();
		options.vnode = hook;

		const clone = cloneElement(original, { id: 'b' });

		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});
});
