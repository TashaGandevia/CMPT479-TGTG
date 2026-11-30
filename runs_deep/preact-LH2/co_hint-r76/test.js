import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import options from '../src/options.js';

describe('cloneElement', () => {
	afterEach(() => {
		delete options.vnode;
	});

	it('copies type and props from the original vnode', () => {
		const vnode = createElement('div', { id: 'a', class: 'b' });
		const clone = cloneElement(vnode);
		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.class).toBe('b');
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 't' });
		const clone = cloneElement(vnode, { id: 'z', extra: 1 });
		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('t');
		expect(clone.props.extra).toBe(1);
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.extra).toBeUndefined();
	});

	it('uses key from props and does not put it in props', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });
		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
	});

	it('falls back to the original key when no key given', () => {
		const vnode = createElement('div', { key: 'old' });
		expect(cloneElement(vnode, {}).key).toBe('old');
		expect(cloneElement(vnode).key).toBe('old');
	});

	it('falls back to the original key when the new key is falsy', () => {
		const vnode = createElement('div', { key: 'old' });
		expect(cloneElement(vnode, { key: 0 }).key).toBe('old');
	});

	it('uses ref from props for DOM element types', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
	});

	it('keeps the original ref when none is provided', () => {
		const oldRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		expect(cloneElement(vnode, {}).ref).toBe(oldRef);
	});

	it('does not apply a ref from props for function component types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		// ref is passed through as a normal prop
		expect(clone.props.ref).toBe(newRef);
	});

	it('does not set children when no third argument is passed', () => {
		const vnode = createElement('div', null, 'orig');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('orig');
	});

	it('sets a single child when exactly three arguments are passed', () => {
		const vnode = createElement('div', null, 'orig');
		const clone = cloneElement(vnode, {}, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('sets children to undefined when third argument is explicitly undefined', () => {
		const vnode = createElement('div', null, 'orig');
		const clone = cloneElement(vnode, {}, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('keeps an array passed as a single children argument as is', () => {
		const vnode = createElement('div');
		const arr = ['a', 'b'];
		const clone = cloneElement(vnode, {}, arr);
		expect(clone.props.children).toBe(arr);
	});

	it('collects multiple children arguments into an array', () => {
		const vnode = createElement('div', null, 'orig');
		const clone = cloneElement(vnode, {}, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('handles null/undefined props', () => {
		const vnode = createElement('span', { id: 'q' });
		expect(cloneElement(vnode, null).props.id).toBe('q');
		expect(cloneElement(vnode, undefined).props.id).toBe('q');
	});

	it('creates a new vnode that triggers options.vnode', () => {
		const hook = vi.fn();
		options.vnode = hook;
		const vnode = createElement('div');
		hook.mockClear();
		const clone = cloneElement(vnode, { id: 'h' });
		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});

	it('preserves function component type', () => {
		const Comp = () => null;
		const vnode = createElement(Comp, { a: 1 });
		const clone = cloneElement(vnode, { b: 2 });
		expect(clone.type).toBe(Comp);
		expect(clone.props.a).toBe(1);
		expect(clone.props.b).toBe(2);
	});
});
