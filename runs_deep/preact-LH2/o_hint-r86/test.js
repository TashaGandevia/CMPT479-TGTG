import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props = {}, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('copies type and props into a new vnode without mutating the original', () => {
		const original = makeVNode('div', { a: 1, b: 2 }, 'k', null);
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ a: 1, b: 2 });
		expect(clone.props).not.toBe(original.props);
		expect(original.props).toEqual({ a: 1, b: 2 });
	});

	it('keeps the original key and ref when none are given', () => {
		const ref = () => {};
		const original = makeVNode('div', {}, 'orig-key', ref);
		const clone = cloneElement(original, {});

		expect(clone.key).toBe('orig-key');
		expect(clone.ref).toBe(ref);
	});

	it('overrides and adds props without touching the original', () => {
		const original = makeVNode('span', { a: 1, b: 2 });
		const clone = cloneElement(original, { b: 3, c: 4 });

		expect(clone.props).toEqual({ a: 1, b: 3, c: 4 });
		expect(original.props).toEqual({ a: 1, b: 2 });
	});

	it('handles null / undefined props', () => {
		const original = makeVNode('div', { a: 1 });
		expect(cloneElement(original, null).props).toEqual({ a: 1 });
		expect(cloneElement(original, undefined).props).toEqual({ a: 1 });
	});

	it('uses key from props, removes it from props, and overrides vnode key', () => {
		const original = makeVNode('div', { a: 1 }, 'old');
		const clone = cloneElement(original, { key: 'new' });

		expect(clone.key).toBe('new');
		expect(clone.props).toEqual({ a: 1 });
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = makeVNode('div', {}, 'old');
		expect(cloneElement(original, { key: 0 }).key).toBe('old');
		expect(cloneElement(original, { key: '' }).key).toBe('old');
	});

	it('uses ref from props for non-function types and removes it from props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('for function component types, ref in props stays in props and vnode ref is kept', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const original = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('preserves existing children when no children argument is passed', () => {
		const original = makeVNode('div', { children: 'hello' });
		const clone = cloneElement(original, { a: 1 });

		expect(clone.props.children).toBe('hello');
	});

	it('sets a single child when exactly one children argument is passed', () => {
		const original = makeVNode('div', { children: 'old' });
		const child = { type: 'b' };
		const clone = cloneElement(original, null, child);

		expect(clone.props.children).toBe(child);
	});

	it('sets children to undefined when third argument is explicitly undefined', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, null, undefined);

		expect(clone.props.children).toBeUndefined();
	});

	it('sets children to an array when multiple children are passed', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, null, 'a', 'b', 'c');

		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children argument overrides children given in props', () => {
		const original = makeVNode('div', {});
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');

		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, { children: 'fromProps' });

		expect(clone.props.children).toBe('fromProps');
	});
});
