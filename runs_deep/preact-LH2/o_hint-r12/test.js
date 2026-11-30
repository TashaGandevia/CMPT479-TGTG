import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('returns a new vnode with the same type and copied props', () => {
		const original = makeVNode('div', { id: 'a', title: 't' }, undefined, undefined);
		const clone = cloneElement(original);

		expect(clone).not.toBe(original);
		expect(clone.type).toBe('div');
		expect(clone.props).toEqual({ id: 'a', title: 't' });
		expect(clone.props).not.toBe(original.props);
	});

	it('does not mutate the original vnode props', () => {
		const original = makeVNode('div', { id: 'a' }, 'k', undefined);
		cloneElement(original, { id: 'b', extra: 1 }, 'child');

		expect(original.props).toEqual({ id: 'a' });
		expect(original.key).toBe('k');
	});

	it('overrides and adds props', () => {
		const original = makeVNode('div', { id: 'a', title: 't' });
		const clone = cloneElement(original, { id: 'b', extra: 1 });

		expect(clone.props).toEqual({ id: 'b', title: 't', extra: 1 });
	});

	it('handles null / undefined props argument', () => {
		const original = makeVNode('span', { a: 1 });
		expect(cloneElement(original, null).props).toEqual({ a: 1 });
		expect(cloneElement(original, undefined).props).toEqual({ a: 1 });
	});

	it('handles vnode with undefined props', () => {
		const original = makeVNode('span', undefined);
		const clone = cloneElement(original, { a: 1 });
		expect(clone.props).toEqual({ a: 1 });
	});

	it('keeps the original key when no key is passed', () => {
		const original = makeVNode('div', {}, 'orig-key');
		expect(cloneElement(original, {}).key).toBe('orig-key');
	});

	it('overrides the key from props and does not put it in props', () => {
		const original = makeVNode('div', {}, 'orig-key');
		const clone = cloneElement(original, { key: 'new-key' });

		expect(clone.key).toBe('new-key');
		expect('key' in clone.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const original = makeVNode('div', {}, 'orig-key');
		expect(cloneElement(original, { key: 0 }).key).toBe('orig-key');
		expect(cloneElement(original, { key: '' }).key).toBe('orig-key');
	});

	it('keeps the original ref when no ref is passed', () => {
		const ref = () => {};
		const original = makeVNode('div', {}, undefined, ref);
		expect(cloneElement(original, {}).ref).toBe(ref);
	});

	it('overrides the ref for DOM element types and does not put it in props', () => {
		const oldRef = () => {};
		const newRef = () => {};
		const original = makeVNode('div', {}, undefined, oldRef);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(newRef);
		expect('ref' in clone.props).toBe(false);
	});

	it('does not treat ref as a vnode ref for function (component) types', () => {
		const Comp = () => null;
		const oldRef = () => {};
		const newRef = () => {};
		const original = makeVNode(Comp, {}, undefined, oldRef);
		const clone = cloneElement(original, { ref: newRef });

		expect(clone.ref).toBe(oldRef);
		expect(clone.props.ref).toBe(newRef);
	});

	it('falls back to the original ref when the new ref is falsy', () => {
		const oldRef = () => {};
		const original = makeVNode('div', {}, undefined, oldRef);
		expect(cloneElement(original, { ref: null }).ref).toBe(oldRef);
	});

	it('preserves existing children prop when no children argument is given', () => {
		const original = makeVNode('div', { children: 'old' });
		expect(cloneElement(original, { id: 'x' }).props.children).toBe('old');
	});

	it('sets a single child when exactly one children argument is given', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, null, 'new');
		expect(clone.props.children).toBe('new');
	});

	it('passes an array children argument through as-is', () => {
		const original = makeVNode('div', {});
		const kids = ['a', 'b'];
		const clone = cloneElement(original, null, kids);
		expect(clone.props.children).toBe(kids);
	});

	it('collects multiple children into an array', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, null, 'a', 'b', 'c');
		expect(clone.props.children).toEqual(['a', 'b', 'c']);
	});

	it('children arguments override children in props', () => {
		const original = makeVNode('div', {});
		const clone = cloneElement(original, { children: 'fromProps' }, 'fromArg');
		expect(clone.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is passed', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, { children: 'fromProps' });
		expect(clone.props.children).toBe('fromProps');
	});

	it('explicitly passing undefined as children overrides existing children', () => {
		const original = makeVNode('div', { children: 'old' });
		const clone = cloneElement(original, null, undefined);
		expect(clone.props.children).toBeUndefined();
	});

	it('works with function component types', () => {
		const Comp = () => null;
		const original = makeVNode(Comp, { a: 1 }, 'k');
		const clone = cloneElement(original, { b: 2 });

		expect(clone.type).toBe(Comp);
		expect(clone.props).toEqual({ a: 1, b: 2 });
		expect(clone.key).toBe('k');
	});
});
