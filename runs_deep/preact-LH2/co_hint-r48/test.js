import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import options from '../src/options.js';

describe('cloneElement', () => {
	const originalVnodeHook = options.vnode;

	afterEach(() => {
		options.vnode = originalVnodeHook;
	});

	it('returns a new vnode with the same type and copied props', () => {
		const vnode = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', className: 'b' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('does not mutate the original vnode props', () => {
		const vnode = createElement('div', { id: 'a' });
		cloneElement(vnode, { id: 'b', extra: 1 }, 'child');

		expect(vnode.props).toEqual({ id: 'a' });
	});

	it('overrides and adds props from the props argument', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', extra: 42 });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(42);
	});

	it('works when props is null or undefined', () => {
		const vnode = createElement('span', { id: 'x' });

		expect(cloneElement(vnode, null).props).toEqual({ id: 'x' });
		expect(cloneElement(vnode, undefined).props).toEqual({ id: 'x' });
	});

	it('keeps the original key and ref when none are given', () => {
		const ref = () => {};
		const vnode = createElement('div', { key: 'k', ref });
		const clone = cloneElement(vnode, { id: 'z' });

		expect(clone.key).toBe('k');
		expect(clone.ref).toBe(ref);
	});

	it('uses the key from props and does not copy it into props', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props).not.toHaveProperty('key');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 0 });

		expect(clone.key).toBe('old');
	});

	it('uses the ref from props for non-function types and does not copy it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props).not.toHaveProperty('ref');
	});

	it('treats ref as a normal prop for function (component) types', () => {
		function Comp() {
			return null;
		}
		const vnode = createElement(Comp, {});
		const newRef = () => {};
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.props.ref).toBe(newRef);
		expect(clone.ref).toBe(vnode.ref);
	});

	it('preserves existing children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'a' });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = createElement('div', null, 'old');
		const child = createElement('span', null);
		const clone = cloneElement(vnode, {}, child);

		expect(clone.props.children).toBe(child);
	});

	it('sets children to undefined when the third argument is explicitly undefined', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, {}, undefined);

		expect(clone.props).toHaveProperty('children');
		expect(clone.props.children).toBeUndefined();
	});

	it('sets children to an array when more than three arguments are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, {}, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children given in props', () => {
		const vnode = createElement('div', null);
		const clone = cloneElement(vnode, { children: 'from-props' }, 'from-arg');

		expect(clone.props.children).toBe('from-arg');
	});

	it('children in props are used if no children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'from-props' });

		expect(clone.props.children).toBe('from-props');
	});

	it('invokes options.vnode for the cloned vnode', () => {
		const vnode = createElement('div', { id: 'a' });
		const hook = vi.fn();
		options.vnode = hook;

		const clone = cloneElement(vnode, { id: 'b' });

		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});

	it('assigns a distinct internal identity to the clone', () => {
		const vnode = createElement('div', null);
		const clone = cloneElement(vnode);

		expect(clone._original).not.toBe(vnode._original);
	});
});
