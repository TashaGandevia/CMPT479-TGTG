import { describe, it, expect } from 'vitest';
import { cloneElement } from '../src/clone-element.js';

function makeVNode(type, props, key, ref) {
	return { type, props, key, ref };
}

describe('cloneElement', () => {
	it('preserves the type', () => {
		const v = makeVNode('div', {}, undefined, undefined);
		expect(cloneElement(v).type).toBe('div');

		const Comp = () => null;
		const v2 = makeVNode(Comp, {}, undefined, undefined);
		expect(cloneElement(v2).type).toBe(Comp);
	});

	it('copies props into a new object without mutating the original', () => {
		const v = makeVNode('div', { a: 1, b: 2 }, undefined, undefined);
		const c = cloneElement(v);
		expect(c).not.toBe(v);
		expect(c.props).not.toBe(v.props);
		expect(c.props).toEqual({ a: 1, b: 2 });

		cloneElement(v, { a: 5, z: 9 });
		expect(v.props).toEqual({ a: 1, b: 2 });
	});

	it('overrides and adds props', () => {
		const v = makeVNode('div', { a: 1, b: 2 }, undefined, undefined);
		const c = cloneElement(v, { b: 3, c: 4 });
		expect(c.props).toEqual({ a: 1, b: 3, c: 4 });
	});

	it('handles null/undefined props', () => {
		const v = makeVNode('div', { a: 1 }, 'k', undefined);
		expect(cloneElement(v, null).props).toEqual({ a: 1 });
		expect(cloneElement(v, undefined).props).toEqual({ a: 1 });
		expect(cloneElement(v, null).key).toBe('k');
	});

	it('keeps the original key when none is given', () => {
		const v = makeVNode('div', {}, 'orig', undefined);
		expect(cloneElement(v, {}).key).toBe('orig');
	});

	it('overrides the key and does not put it in props', () => {
		const v = makeVNode('div', {}, 'orig', undefined);
		const c = cloneElement(v, { key: 'new' });
		expect(c.key).toBe('new');
		expect('key' in c.props).toBe(false);
	});

	it('falls back to the original key when the new key is falsy', () => {
		const v = makeVNode('div', {}, 'orig', undefined);
		expect(cloneElement(v, { key: 0 }).key).toBe('orig');
		expect(cloneElement(v, { key: '' }).key).toBe('orig');
	});

	it('keeps the original ref when none is given', () => {
		const ref = {};
		const v = makeVNode('div', {}, undefined, ref);
		expect(cloneElement(v, {}).ref).toBe(ref);
	});

	it('overrides the ref for DOM element vnodes and does not put it in props', () => {
		const oldRef = {};
		const newRef = {};
		const v = makeVNode('div', {}, undefined, oldRef);
		const c = cloneElement(v, { ref: newRef });
		expect(c.ref).toBe(newRef);
		expect('ref' in c.props).toBe(false);
	});

	it('treats ref as a regular prop for function component vnodes', () => {
		const Comp = () => null;
		const oldRef = {};
		const newRef = {};
		const v = makeVNode(Comp, {}, undefined, oldRef);
		const c = cloneElement(v, { ref: newRef });
		expect(c.ref).toBe(oldRef);
		expect(c.props.ref).toBe(newRef);
	});

	it('keeps original children when no children argument is passed', () => {
		const v = makeVNode('div', { children: 'old' }, undefined, undefined);
		expect(cloneElement(v, { a: 1 }).props.children).toBe('old');
	});

	it('sets a single child directly (not wrapped in array)', () => {
		const v = makeVNode('div', { children: 'old' }, undefined, undefined);
		const c = cloneElement(v, null, 'new');
		expect(c.props.children).toBe('new');
	});

	it('sets multiple children as an array', () => {
		const v = makeVNode('div', { children: 'old' }, undefined, undefined);
		const c = cloneElement(v, null, 'a', 'b', 'c');
		expect(c.props.children).toEqual(['a', 'b', 'c']);
	});

	it('uses two children as an array', () => {
		const v = makeVNode('div', {}, undefined, undefined);
		expect(cloneElement(v, null, 'a', 'b').props.children).toEqual([
			'a',
			'b'
		]);
	});

	it('explicit undefined/null children override existing children', () => {
		const v = makeVNode('div', { children: 'old' }, undefined, undefined);
		expect(cloneElement(v, null, undefined).props.children).toBeUndefined();
		expect('children' in cloneElement(v, null, undefined).props).toBe(true);
		expect(cloneElement(v, null, null).props.children).toBeNull();
	});

	it('children argument takes precedence over children in props', () => {
		const v = makeVNode('div', {}, undefined, undefined);
		const c = cloneElement(v, { children: 'fromProps' }, 'fromArg');
		expect(c.props.children).toBe('fromArg');
	});

	it('uses children from props when no children argument is given', () => {
		const v = makeVNode('div', { children: 'old' }, undefined, undefined);
		const c = cloneElement(v, { children: 'fromProps' });
		expect(c.props.children).toBe('fromProps');
	});
});
