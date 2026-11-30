import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import options from '../src/options.js';

describe('cloneElement', () => {
	const originalVnodeHook = options.vnode;

	afterEach(() => {
		options.vnode = originalVnodeHook;
	});

	it('preserves type and copies props of the original vnode', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.props).not.toBe(vnode.props);
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'b', className: 'c' });

		expect(clone.props.id).toBe('b');
		expect(clone.props.title).toBe('t');
		expect(clone.props.className).toBe('c');
		expect(vnode.props).toEqual({ id: 'a', title: 't' });
	});

	it('works when props is null or undefined', () => {
		const vnode = createElement('span', { id: 'x' });
		expect(cloneElement(vnode, null).props).toEqual({ id: 'x' });
		expect(cloneElement(vnode, undefined).props).toEqual({ id: 'x' });
	});

	it('keeps original key and ref when not overridden', () => {
		const ref = () => {};
		const vnode = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(vnode, { id: 'z' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key and does not put it in props', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 'k2' });

		expect(clone.key).toBe('k2');
		expect(clone.props.key).toBeUndefined();
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'k1' });
		const clone = cloneElement(vnode, { key: 0 });

		expect(clone.key).toBe('k1');
	});

	it('overrides ref for DOM element vnodes', () => {
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement('div', { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });

		expect(clone.ref).toBe(ref2);
		expect(clone.props.ref).toBeUndefined();
	});

	it('does not override ref for component (function type) vnodes; ref goes into props', () => {
		const Comp = () => null;
		const ref1 = () => {};
		const ref2 = () => {};
		const vnode = createElement(Comp, { ref: ref1 });
		const clone = cloneElement(vnode, { ref: ref2 });

		expect(clone.ref).toBe(ref1);
		expect(clone.props.ref).toBe(ref2);
	});

	it('keeps original children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, { id: 'a' });

		expect(clone.props.children).toBe('hello');
	});

	it('replaces children with a single child when exactly one is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'world');

		expect(clone.props.children).toBe('world');
		expect(vnode.props.children).toBe('hello');
	});

	it('sets children to undefined when explicitly passed undefined', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, undefined);

		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('uses an array of children when more than one child is passed', () => {
		const vnode = createElement('div', null, 'hello');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children passed as an argument take precedence over props.children', () => {
		const vnode = createElement('div', null);
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('uses props.children when no children argument is given', () => {
		const vnode = createElement('div', null, 'orig');
		const clone = cloneElement(vnode, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});

	it('creates a fresh vnode and invokes options.vnode with it', () => {
		const hook = vi.fn();
		const vnode = createElement('div', { id: 'a' });
		options.vnode = hook;

		const clone = cloneElement(vnode, { id: 'b' });

		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
		expect(clone.props.id).toBe('b');
	});

	it('allows options.vnode to modify the cloned vnode', () => {
		const vnode = createElement('div', { id: 'a' });
		options.vnode = v => {
			v.props.injected = true;
		};

		const clone = cloneElement(vnode);

		expect(clone.props.injected).toBe(true);
		expect(vnode.props.injected).toBeUndefined();
	});
});
