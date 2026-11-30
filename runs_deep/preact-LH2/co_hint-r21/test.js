import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import { createElement } from '../src/create-element.js';
import options from '../src/options.js';

describe('cloneElement', () => {
	afterEach(() => {
		delete options.vnode;
	});

	it('copies type and props from the original vnode', () => {
		const vnode = createElement('div', { id: 'a', className: 'b' });
		const clone = cloneElement(vnode);

		expect(clone).not.toBe(vnode);
		expect(clone.type).toBe('div');
		expect(clone.props).not.toBe(vnode.props);
		expect(clone.props).toEqual(vnode.props);
		expect(clone.props.id).toBe('a');
		expect(clone.props.className).toBe('b');
	});

	it('handles null/undefined props', () => {
		const vnode = createElement('span', { title: 't' });
		expect(cloneElement(vnode, null).props.title).toBe('t');
		expect(cloneElement(vnode, undefined).props.title).toBe('t');
	});

	it('overrides and adds props without mutating the original', () => {
		const vnode = createElement('div', { id: 'a', title: 'x' });
		const clone = cloneElement(vnode, { id: 'z', extra: 1 });

		expect(clone.props.id).toBe('z');
		expect(clone.props.title).toBe('x');
		expect(clone.props.extra).toBe(1);
		expect(vnode.props.id).toBe('a');
		expect(vnode.props.extra).toBeUndefined();
	});

	it('keeps the original key and ref when none are given', () => {
		const ref = () => {};
		const vnode = createElement('div', { key: 'k1', ref });
		const clone = cloneElement(vnode, { id: 'a' });

		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('uses key from props and does not put it into props', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props.key).toBeUndefined();
		expect(vnode.key).toBe('old');
	});

	it('falls back to the original key if the new key is falsy', () => {
		const vnode = createElement('div', { key: 'old' });
		const clone = cloneElement(vnode, { key: 0 });
		expect(clone.key).toBe('old');
	});

	it('uses ref from props for non-function types and does not put it into props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement('div', { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect(clone.props.ref).toBeUndefined();
		expect(vnode.ref).toBe(oldRef);
	});

	it('does not treat ref as a vnode ref for function components (kept in props)', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const vnode = createElement(Comp, { ref: oldRef });
		const clone = cloneElement(vnode, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('keeps existing children when no children argument is passed', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, { id: 'x' });
		expect(clone.props.children).toBe('a');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const vnode = createElement('div', null, 'a', 'b');
		const child = createElement('span');
		const clone = cloneElement(vnode, null, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets children to undefined when explicitly passed as undefined', () => {
		const vnode = createElement('div', null, 'a');
		const clone = cloneElement(vnode, null, undefined);
		expect('children' in clone.props).toBe(true);
		expect(clone.props.children).toBeUndefined();
	});

	it('sets an array of children when multiple children are passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const vnode = createElement('div');
		const clone = cloneElement(vnode, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('children in props are used when no children argument is passed', () => {
		const vnode = createElement('div', null, 'old');
		const clone = cloneElement(vnode, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('does not mutate the original vnode children', () => {
		const vnode = createElement('div', null, 'old');
		cloneElement(vnode, null, 'new1', 'new2');
		expect(vnode.props.children).toBe('old');
	});

	it('creates a fresh vnode and invokes options.vnode', () => {
		const vnode = createElement('div', { id: 'a' });
		const hook = vi.fn();
		options.vnode = hook;
		const clone = cloneElement(vnode, { id: 'b' });

		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
		expect(clone).not.toBe(vnode);
	});
});
