import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../src/diff/index.js', () => ({
	diff: vi.fn(),
	commitRoot: vi.fn()
}));

import { render } from '../src/render.js';
import { diff, commitRoot } from '../src/diff/index.js';
import { EMPTY_OBJ, MODE_HYDRATE } from '../src/constants.js';
import { Fragment } from '../src/create-element.js';
import options from '../src/options.js';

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
	let fakeDocument;
	let originalRoot;

	beforeEach(() => {
		diff.mockClear();
		commitRoot.mockClear();
		fakeDocument = makeParent({ documentElement: makeParent() });
		vi.stubGlobal('document', fakeDocument);
		originalRoot = options._root;
		delete options._root;
	});

	afterEach(() => {
		vi.unstubAllGlobals();
		if (originalRoot) options._root = originalRoot;
		else delete options._root;
	});

	it('stores a Fragment wrapping the vnode on parentDom._children', () => {
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		render(vnode, parent);

		expect(parent._children).toBeDefined();
		expect(parent._children.type).toBe(Fragment);
		expect(parent._children.props.children).toEqual([vnode]);
	});

	it('calls diff with the expected arguments on first render of empty parent', () => {
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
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
		expect(args[7]).toBe(parent.firstChild);
		expect(args[8]).toBeFalsy();
		expect(Array.isArray(args[9])).toBe(true);
		expect(args[10]).toBe(parent.ownerDocument);
	});

	it('passes existing child nodes as excessDomChildren on first render', () => {
		const a = { name: 'a' };
		const b = { name: 'b' };
		const parent = makeParent({ firstChild: a, childNodes: [a, b] });
		render({ type: 'div', props: {} }, parent);

		const args = diff.mock.calls[0];
		expect(args[5]).toEqual([a, b]);
		expect(args[5]).not.toBe(parent.childNodes);
		expect(args[7]).toBe(a);
	});

	it('uses the previous tree when rendering again into the same parent', () => {
		const parent = makeParent();
		render({ type: 'div', props: {} }, parent);
		const first = parent._children;
		first._dom = { name: 'oldDom' };

		render({ type: 'span', props: {} }, parent);

		expect(parent._children).not.toBe(first);
		const args = diff.mock.calls[1];
		expect(args[1]).toBe(parent._children);
		expect(args[2]).toBe(first);
		expect(args[5]).toBeNull();
		expect(args[7]).toBe(first._dom);
	});

	it('ignores the previous tree when hydrating', () => {
		const a = { name: 'a' };
		const parent = makeParent({ firstChild: a, childNodes: [a] });
		parent._children = { _dom: { name: 'oldDom' } };

		const vnode = { type: 'div', props: {}, _flags: MODE_HYDRATE };
		render(vnode, parent);

		const args = diff.mock.calls[0];
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[5]).toEqual([a]);
		expect(args[7]).toBe(a);
		expect(args[8]).toBeTruthy();
	});

	it('is not hydrating when vnode has no hydrate flag', () => {
		const parent = makeParent();
		render({ type: 'div', props: {}, _flags: 0 }, parent);
		expect(diff.mock.calls[0][8]).toBeFalsy();
	});

	it('handles a null vnode', () => {
		const parent = makeParent();
		render(null, parent);

		expect(parent._children.props.children).toEqual([null]);
		expect(diff).toHaveBeenCalledTimes(1);
		expect(diff.mock.calls[0][8]).toBeFalsy();
	});

	it('uses document.documentElement when parentDom is document', () => {
		render({ type: 'div', props: {} }, fakeDocument);

		const target = fakeDocument.documentElement;
		expect(diff.mock.calls[0][0]).toBe(target);
		expect(target._children).toBeDefined();
		expect(fakeDocument._children).toBeUndefined();
	});

	it('calls options._root with vnode and parentDom when defined', () => {
		const root = vi.fn();
		options._root = root;
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		render(vnode, parent);

		expect(root).toHaveBeenCalledTimes(1);
		expect(root).toHaveBeenCalledWith(vnode, parent);
	});

	it('calls options._root with documentElement when document is passed', () => {
		const root = vi.fn();
		options._root = root;
		const vnode = { type: 'div', props: {} };
		render(vnode, fakeDocument);

		expect(root).toHaveBeenCalledWith(vnode, fakeDocument.documentElement);
	});

	it('calls commitRoot with the same queues passed to diff', () => {
		const parent = makeParent();
		render({ type: 'div', props: {} }, parent);

		expect(commitRoot).toHaveBeenCalledTimes(1);
		const [commitQueue, root, refQueue] = commitRoot.mock.calls[0];
		expect(commitQueue).toBe(diff.mock.calls[0][6]);
		expect(refQueue).toBe(diff.mock.calls[0][9]);
		expect(root).toBe(parent._children);
	});

	it('calls commitRoot after diff', () => {
		const order = [];
		diff.mockImplementationOnce(() => order.push('diff'));
		commitRoot.mockImplementationOnce(() => order.push('commit'));
		render({ type: 'div', props: {} }, makeParent());
		expect(order).toEqual(['diff', 'commit']);
	});
});
