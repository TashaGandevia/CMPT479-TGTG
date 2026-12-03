import { describe, it, expect, vi, afterEach } from 'vitest';
import { cloneElement } from '../src/clone-element.js';
import options from '../src/options.js';

function makeVNode(type, props, key, ref) {
	return { type, props: props || {}, key, ref };
}

describe('cloneElement', () => {
	afterEach(() => {
		delete options.vnode;
	});

	it('copies type and props from the original vnode', () => {
		const original = makeVNode('div', { id: 'a', title: 'b' });
		const clone = cloneElement(original);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 'b' });
	});

	it('does not mutate the original props and returns a new props object', () => {
		const original = makeVNode('div', { id: 'a' });
		const clone = cloneElement(original, { id: 'z', extra: 1 });
		expect(original.props).toEqual({ id: 'a' });
		expect(clone.props).not.toBe(original.props);
		expect(clone.props).toEqual({ id: 'z', extra: 1 });
	});

	it('overrides and adds props', () => {
		const original = makeVNode('span', { a: 1, b: 2 });
		const clone = cloneElement(original, { b: 3, c: 4 });
		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('works when props argument is undefined or null', () => {
		const original = makeVNode('div', { a: 1 });
		expect(cloneElement(original, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(original, null).props).toEqual({ a: 1 });
	});

	it('keeps the original key and ref when none are provided', () => {
		const ref = {};
		const original = makeVNode('div', {}, 'k1', ref);
		const clone = cloneElement(original, { id: 'x' });
		expect(clone.key).toBe('k1');
		expect(clone.ref).toBe(ref);
	});

	it('overrides key and does not put it into props', () => {
		const original = makeVNode('div', { id: 'a' }, 'old');
		const clone = cloneElement(original, { key: 'new' });
		expect(clone.key).toBe('new');
		expect('key' in clone.props).toBe(false);
	});

	it('overrides ref for DOM element types and does not put it into props', () => {
		const oldRef = {};
		const newRef = {};
		const original = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(original, { ref: newRef });
		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('treats ref as a normal prop for function (component) types', () => {
		function Comp() {}
		const oldRef = {};
		const newRef = {};
		const original = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(original, { ref: newRef });
		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('falls back to original key when provided key is falsy', () => {
		const original = makeVNode('div', {}, 'orig');
		const clone = cloneElement(original, { key: '' });
		expect(clone.key).toBe('orig');
	});

	it('does not touch children when only 1 or 2 arguments are given', () => {
		const original = makeVNode('div', { children: 'hello' });
		expect(cloneElement(original).props.children).toBe('hello');
		expect(cloneElement(original, { id: 1 }).props.children).toBe('hello');
	});

	it('sets a single child as-is when 3 arguments are given', () => {
		const original = makeVNode('div', { children: 'old' });
		const child = { type: 'b', props: {} };
		const clone = cloneElement(original, null, child);
		expect(clone.props.children).toBe(child);
	});

	it('sets children to an array when more than 3 arguments are given', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children in props', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children arguments are passed', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('explicit undefined children argument clears children', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('invokes options.vnode for the new vnode', () => {
		const hook = vi.fn();
		options.vnode = hook;
		const original = makeVNode('div', { id: 'a' });
		const clone = cloneElement(original);
		expect(hook).toHaveBeenCalledTimes(1);
		expect(hook).toHaveBeenCalledWith(clone);
	});

	it('returns a new vnode object distinct from the original', () => {
		const original = makeVNode('div', { id: 'a' });
		const clone = cloneElement(original);
		expect(clone).not.toBe(original);
	});
});
