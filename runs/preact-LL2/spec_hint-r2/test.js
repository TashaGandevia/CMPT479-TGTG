import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../src/diff/index', () => ({
	diff: vi.fn(),
	commitRoot: vi.fn()
}));

import { render } from '../src/render.js';
import { diff, commitRoot } from '../src/diff/index';
import { EMPTY_OBJ, MODE_HYDRATE } from '../src/constants';
import { Fragment } from '../src/create-element';
import options from '../src/options';

function makeParent(extra = {}) {
	return {
		namespaceURI: 'http://www.w3.org/1999/xhtml',
		firstChild: null,
		childNodes: [],
		ownerDocument: { name: 'ownerDoc' },
		...extra
	};
}

describe('render', () => {
	let originalRoot;

	beforeEach(() => {
		diff.mockClear();
		commitRoot.mockClear();
		originalRoot = options._root;
		options._root = undefined;
	});

	afterEach(() => {
		options._root = originalRoot;
		vi.unstubAllGlobals();
	});

	it('stores a Fragment wrapping the vnode on parentDom._children', () => {
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		render(vnode, parent);

		expect(parent._children).toBeDefined();
		expect(parent._children.type).toBe(Fragment);
		expect(parent._children.props.children).toEqual([vnode]);
	});

	it('calls diff with the expected arguments on first render of an empty parent', () => {
		const parent = makeParent();
		render({ type: 'div', props: {} }, parent);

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

	it('passes existing child nodes as excess DOM children on first render', () => {
		const a = { nodeName: 'A' };
		const b = { nodeName: 'B' };
		const parent = makeParent({ firstChild: a, childNodes: [a, b] });
		render({ type: 'div', props: {} }, parent);

		const args = diff.mock.calls[0];
		expect(args[5]).toEqual([a, b]);
		expect(args[5]).not.toBe(parent.childNodes);
		expect(args[7]).toBe(a);
	});

	it('reuses the previous tree as oldVNode when rendering again', () => {
		const parent = makeParent();
		render({ type: 'div', props: {} }, parent);
		const firstTree = parent._children;
		const dom = { nodeName: 'DIV' };
		firstTree._dom = dom;

		render({ type: 'span', props: {} }, parent);

		expect(parent._children).not.toBe(firstTree);
		const args = diff.mock.calls[1];
		expect(args[1]).toBe(parent._children);
		expect(args[2]).toBe(firstTree);
		expect(args[5]).toBeNull();
		expect(args[7]).toBe(dom);
	});

	it('calls commitRoot with the commit queue, new tree and ref queue', () => {
		const parent = makeParent();
		render({ type: 'div', props: {} }, parent);

		expect(commitRoot).toHaveBeenCalledTimes(1);
		const [commitQueue, root, refQueue] = commitRoot.mock.calls[0];
		expect(commitQueue).toBe(diff.mock.calls[0][6]);
		expect(root).toBe(parent._children);
		expect(refQueue).toBe(diff.mock.calls[0][9]);
	});

	it('calls diff before commitRoot', () => {
		const order = [];
		diff.mockImplementationOnce(() => order.push('diff'));
		commitRoot.mockImplementationOnce(() => order.push('commit'));
		render({ type: 'div', props: {} }, makeParent());
		expect(order).toEqual(['diff', 'commit']);
	});

	it('uses document.documentElement when parentDom is the document', () => {
		const docEl = makeParent();
		const fakeDocument = { documentElement: docEl };
		vi.stubGlobal('document', fakeDocument);

		render({ type: 'html', props: {} }, fakeDocument);

		expect(diff.mock.calls[0][0]).toBe(docEl);
		expect(docEl._children).toBeDefined();
		expect(fakeDocument._children).toBeUndefined();
	});

	it('does not replace parentDom when it is not the document', () => {
		vi.stubGlobal('document', { documentElement: makeParent() });
		const parent = makeParent();
		render({ type: 'div', props: {} }, parent);
		expect(diff.mock.calls[0][0]).toBe(parent);
	});

	it('invokes options._root with vnode and parentDom if defined', () => {
		const spy = vi.fn();
		options._root = spy;
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		render(vnode, parent);

		expect(spy).toHaveBeenCalledTimes(1);
		expect(spy).toHaveBeenCalledWith(vnode, parent);
	});

	it('ignores the previous tree when hydrating', () => {
		const child = { nodeName: 'P' };
		const parent = makeParent({ firstChild: child, childNodes: [child] });
		const previous = { _dom: { nodeName: 'OLD' } };
		parent._children = previous;

		const vnode = { type: 'div', props: {}, _flags: MODE_HYDRATE };
		render(vnode, parent);

		const args = diff.mock.calls[0];
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[5]).toEqual([child]);
		expect(args[7]).toBe(child);
		expect(args[8]).toBeTruthy();
		expect(parent._children).not.toBe(previous);
	});

	it('handles a null vnode without hydrating', () => {
		const parent = makeParent();
		expect(() => render(null, parent)).not.toThrow();
		expect(parent._children.type).toBe(Fragment);
		expect(parent._children.props.children).toEqual([null]);
		expect(diff.mock.calls[0][8]).toBeFalsy();
	});

	it('returns undefined', () => {
		expect(render({ type: 'div', props: {} }, makeParent())).toBeUndefined();
	});
});
