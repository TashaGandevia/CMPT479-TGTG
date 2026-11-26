import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../src/diff/index', () => ({
	diff: vi.fn(),
	commitRoot: vi.fn()
}));

import { render } from '../src/render';
import { diff, commitRoot } from '../src/diff/index';
import { EMPTY_OBJ, MODE_HYDRATE } from '../src/constants';
import { Fragment } from '../src/create-element';
import options from '../src/options';

function makeParent(overrides = {}) {
	return {
		namespaceURI: 'http://www.w3.org/1999/xhtml',
		ownerDocument: { name: 'ownerDoc' },
		firstChild: null,
		childNodes: [],
		...overrides
	};
}

describe('render', () => {
	let fakeDocument;
	let originalRoot;

	beforeEach(() => {
		diff.mockClear();
		commitRoot.mockClear();
		fakeDocument = makeParent({ name: 'document' });
		fakeDocument.documentElement = makeParent({ name: 'html' });
		vi.stubGlobal('document', fakeDocument);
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
		expect(parent._children.props.children[0]).toBe(vnode);
	});

	it('calls diff with expected arguments on first render of an empty container', () => {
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
		expect(args[6]).toEqual([]);
		expect(args[7]).toBeNull();
		expect(args[8]).toBeFalsy();
		expect(args[9]).toEqual([]);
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

	it('reuses the previous tree when rendering again into the same container', () => {
		const parent = makeParent();
		render({ type: 'div', props: {} }, parent);
		const firstTree = parent._children;
		firstTree._dom = { name: 'renderedDom' };

		const second = { type: 'span', props: {} };
		render(second, parent);

		expect(diff).toHaveBeenCalledTimes(2);
		const args = diff.mock.calls[1];
		expect(parent._children).not.toBe(firstTree);
		expect(parent._children.props.children[0]).toBe(second);
		expect(args[1]).toBe(parent._children);
		expect(args[2]).toBe(firstTree);
		expect(args[5]).toBeNull();
		expect(args[7]).toBe(firstTree._dom);
	});

	it('ignores the old tree and flags hydration when vnode has MODE_HYDRATE', () => {
		const a = { name: 'a' };
		const parent = makeParent({ firstChild: a, childNodes: [a] });
		const previous = { _dom: { name: 'old' } };
		parent._children = previous;

		const vnode = { type: 'div', props: {}, _flags: MODE_HYDRATE };
		render(vnode, parent);

		const args = diff.mock.calls[0];
		expect(args[2]).toBe(EMPTY_OBJ);
		expect(args[5]).toEqual([a]);
		expect(args[7]).toBe(a);
		expect(args[8]).toBeTruthy();
		expect(parent._children).not.toBe(previous);
	});

	it('does not hydrate when the vnode has no hydrate flag', () => {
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

	it('renders into document.documentElement when parentDom is document', () => {
		const vnode = { type: 'div', props: {} };
		render(vnode, fakeDocument);

		const html = fakeDocument.documentElement;
		expect(html._children).toBeDefined();
		expect(html._children.props.children[0]).toBe(vnode);
		expect(fakeDocument._children).toBeUndefined();
		expect(diff.mock.calls[0][0]).toBe(html);
		expect(diff.mock.calls[0][10]).toBe(html.ownerDocument);
	});

	it('calls options._root with vnode and parentDom before diffing', () => {
		const parent = makeParent();
		const vnode = { type: 'div', props: {} };
		options._root = vi.fn();
		render(vnode, parent);

		expect(options._root).toHaveBeenCalledTimes(1);
		expect(options._root).toHaveBeenCalledWith(vnode, parent);
		expect(options._root.mock.invocationCallOrder[0]).toBeLessThan(
			diff.mock.invocationCallOrder[0]
		);
	});

	it('passes the replaced documentElement to options._root for document', () => {
		const vnode = { type: 'div', props: {} };
		options._root = vi.fn();
		render(vnode, fakeDocument);
		expect(options._root).toHaveBeenCalledWith(
			vnode,
			fakeDocument.documentElement
		);
	});

	it('does not throw when options._root is not set', () => {
		expect(() => render({ type: 'div', props: {} }, makeParent())).not.toThrow();
	});

	it('flushes effects with commitRoot after diff using the same queues', () => {
		const parent = makeParent();
		diff.mockImplementationOnce((p, n, o, g, ns, ex, commitQueue, d, h, refQueue) => {
			commitQueue.push('c');
			refQueue.push('r');
		});
		render({ type: 'div', props: {} }, parent);

		expect(commitRoot).toHaveBeenCalledTimes(1);
		const [commitQueue, root, refQueue] = commitRoot.mock.calls[0];
		expect(commitQueue).toBe(diff.mock.calls[0][6]);
		expect(refQueue).toBe(diff.mock.calls[0][9]);
		expect(commitQueue).toEqual(['c']);
		expect(refQueue).toEqual(['r']);
		expect(root).toBe(parent._children);
		expect(commitRoot.mock.invocationCallOrder[0]).toBeGreaterThan(
			diff.mock.invocationCallOrder[0]
		);
	});

	it('uses fresh queues for each render call', () => {
		const parent = makeParent();
		render({ type: 'div', props: {} }, parent);
		render({ type: 'div', props: {} }, parent);
		expect(diff.mock.calls[0][6]).not.toBe(diff.mock.calls[1][6]);
		expect(diff.mock.calls[0][9]).not.toBe(diff.mock.calls[1][9]);
	});
});
