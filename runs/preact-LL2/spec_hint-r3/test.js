import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../src/diff/index', () => ({
	diff: vi.fn(),
	commitRoot: vi.fn()
}));

import { render } from '../src/render.js';
import { diff, commitRoot } from '../src/diff/index';
import { EMPTY_OBJ, MODE_HYDRATE } from '../src/constants';
import { Fragment, createElement } from '../src/create-element';
import options from '../src/options';

function makeParent(extra) {
	return Object.assign(
		{
			namespaceURI: 'http://www.w3.org/1999/xhtml',
			firstChild: null,
			childNodes: [],
			ownerDocument: { name: 'ownerDoc' }
		},
		extra
	);
}

describe('render', () => {
	let fakeDocument;

	beforeEach(() => {
		fakeDocument = { documentElement: makeParent({ tag: 'html' }) };
		vi.stubGlobal('document', fakeDocument);
		diff.mockReset();
		commitRoot.mockReset();
	});

	afterEach(() => {
		delete options._root;
		vi.unstubAllGlobals();
	});

	it('stores a Fragment vnode wrapping the vnode on parentDom._children', () => {
		const parent = makeParent();
		const vnode = createElement('div', null);
		render(vnode, parent);

		expect(parent._children).toBeTruthy();
		expect(parent._children.type).toBe(Fragment);
		expect(parent._children.props.children).toEqual([vnode]);
	});

	it('calls diff with the expected arguments on first mount (no children)', () => {
		const parent = makeParent();
		const vnode = createElement('div', null);
		render(vnode, parent);

		expect(diff).toHaveBeenCalledTimes(1);
		const args = diff.mock.calls[0];
		expect(args[0]).toBe(parent);
		expect(args[1]).toBe(parent._children);
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[3]).toBe(EMPTY_OBJ);
		expect(args[4]).toBe(parent.namespaceURI);
		expect(args[5]).toBeNull();
		expect(Array.isArray(args[6])).toBe(true);
		expect(args[7]).toBeNull();
		expect(args[8]).toBeFalsy();
		expect(Array.isArray(args[9])).toBe(true);
		expect(args[10]).toBe(parent.ownerDocument);
	});

	it('passes existing child nodes as excessDomChildren on first mount', () => {
		const c1 = { id: 1 };
		const c2 = { id: 2 };
		const parent = makeParent({ firstChild: c1, childNodes: [c1, c2] });
		render(createElement('div', null), parent);

		const args = diff.mock.calls[0];
		expect(args[5]).toEqual([c1, c2]);
		expect(args[5]).not.toBe(parent.childNodes);
		expect(args[7]).toBe(c1);
	});

	it('calls commitRoot with the same queues passed to diff and the new root', () => {
		const parent = makeParent();
		render(createElement('div', null), parent);

		const args = diff.mock.calls[0];
		expect(commitRoot).toHaveBeenCalledTimes(1);
		const cargs = commitRoot.mock.calls[0];
		expect(cargs[0]).toBe(args[6]);
		expect(cargs[1]).toBe(parent._children);
		expect(cargs[2]).toBe(args[9]);
	});

	it('uses the previous tree when rendering again into the same parent', () => {
		const parent = makeParent();
		const domNode = { tag: 'dom' };
		diff.mockImplementation((p, newVNode) => {
			newVNode._dom = domNode;
		});

		render(createElement('div', null), parent);
		const first = parent._children;

		render(createElement('span', null), parent);
		const args = diff.mock.calls[1];

		expect(args[1]).toBe(parent._children);
		expect(parent._children).not.toBe(first);
		expect(args[2]).toBe(first);
		expect(args[5]).toBeNull();
		expect(args[7]).toBe(domNode);
	});

	it('treats document as documentElement', () => {
		const vnode = createElement('div', null);
		render(vnode, fakeDocument);

		expect(fakeDocument.documentElement._children).toBeTruthy();
		expect(fakeDocument._children).toBeUndefined();
		expect(diff.mock.calls[0][0]).toBe(fakeDocument.documentElement);
	});

	it('invokes options._root with vnode and parentDom when defined', () => {
		options._root = vi.fn();
		const parent = makeParent();
		const vnode = createElement('div', null);
		render(vnode, parent);

		expect(options._root).toHaveBeenCalledTimes(1);
		expect(options._root).toHaveBeenCalledWith(vnode, parent);
	});

	it('ignores the old tree and flags hydration when vnode has MODE_HYDRATE', () => {
		const parent = makeParent();
		const oldTree = { _dom: { old: true } };
		parent._children = oldTree;
		const first = { a: 1 };
		parent.firstChild = first;
		parent.childNodes = [first];

		const vnode = createElement('div', null);
		vnode._flags = MODE_HYDRATE;
		render(vnode, parent);

		const args = diff.mock.calls[0];
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[5]).toEqual([first]);
		expect(args[7]).toBe(first);
		expect(args[8]).toBe(MODE_HYDRATE);
		expect(parent._children).not.toBe(oldTree);
	});

	it('handles a null vnode', () => {
		const parent = makeParent();
		expect(() => render(null, parent)).not.toThrow();
		expect(parent._children.props.children).toEqual([null]);
		expect(diff.mock.calls[0][8]).toBeFalsy();
		expect(commitRoot).toHaveBeenCalledTimes(1);
	});

	it('returns undefined', () => {
		expect(render(createElement('div', null), makeParent())).toBeUndefined();
	});
});
