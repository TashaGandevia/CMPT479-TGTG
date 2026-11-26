import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';

let child;
let hydration;
let FakeElement;
let FakeText;

function setup_fake_dom() {
	class FakeNode {
		constructor() {
			this.parentNode = null;
			this.childNodes = [];
		}
		get firstChild() {
			return this.childNodes.length > 0 ? this.childNodes[0] : null;
		}
		get nextSibling() {
			if (!this.parentNode) return null;
			const siblings = this.parentNode.childNodes;
			const i = siblings.indexOf(this);
			return i >= 0 && i + 1 < siblings.length ? siblings[i + 1] : null;
		}
		appendChild(node) {
			if (node.parentNode) {
				const arr = node.parentNode.childNodes;
				arr.splice(arr.indexOf(node), 1);
			}
			node.parentNode = this;
			this.childNodes.push(node);
			return node;
		}
		before(node) {
			const parent = this.parentNode;
			if (node.parentNode) {
				const arr = node.parentNode.childNodes;
				arr.splice(arr.indexOf(node), 1);
			}
			node.parentNode = parent;
			parent.childNodes.splice(parent.childNodes.indexOf(this), 0, node);
		}
	}

	class El extends FakeNode {
		constructor(tag = 'div') {
			super();
			this.nodeType = 1;
			this.tagName = tag.toUpperCase();
		}
	}

	class Tx extends FakeNode {
		constructor(data = '') {
			super();
			this.nodeType = 3;
			this.textContent = data;
			this.data = data;
		}
	}

	const fake_document = {
		createTextNode: (v = '') => new Tx(v),
		createElement: (t) => new El(t),
		createComment: (d = '') => {
			const n = new FakeNode();
			n.nodeType = 8;
			n.data = d;
			return n;
		},
		createDocumentFragment: () => new FakeNode()
	};

	vi.stubGlobal('window', {});
	vi.stubGlobal('document', fake_document);
	vi.stubGlobal('navigator', { userAgent: 'test' });
	vi.stubGlobal('Node', FakeNode);
	vi.stubGlobal('Element', El);
	vi.stubGlobal('Text', Tx);

	FakeElement = El;
	FakeText = Tx;
}

beforeAll(async () => {
	setup_fake_dom();
	const ops = await import('../packages/svelte/src/internal/client/dom/operations.js');
	hydration = await import('../packages/svelte/src/internal/client/dom/hydration.js');
	ops.init_operations();
	child = ops.child;
});

afterEach(() => {
	hydration.set_hydrating(false);
});

describe('child', () => {
	describe('when not hydrating', () => {
		it('returns the first child of the node', () => {
			const parent = new FakeElement('div');
			const a = parent.appendChild(new FakeElement('span'));
			parent.appendChild(new FakeElement('b'));
			expect(child(parent, false)).toBe(a);
		});

		it('returns null when the node has no children', () => {
			const parent = new FakeElement('div');
			expect(child(parent, false)).toBeNull();
			expect(child(parent, true)).toBeNull();
		});

		it('does not modify the DOM or the hydrate node', () => {
			const parent = new FakeElement('div');
			const other = new FakeElement('i');
			hydration.set_hydrate_node(other);
			child(parent, true);
			expect(parent.childNodes.length).toBe(0);
			expect(hydration.hydrate_node).toBe(other);
		});
	});

	describe('when hydrating', () => {
		it('returns the first child and sets it as hydrate node', () => {
			const parent = new FakeElement('div');
			const a = parent.appendChild(new FakeElement('span'));
			parent.appendChild(new FakeElement('b'));
			hydration.set_hydrate_node(parent);
			hydration.set_hydrating(true);

			const result = child(parent, false);
			expect(result).toBe(a);
			expect(hydration.hydrate_node).toBe(a);
			expect(parent.childNodes.length).toBe(2);
		});

		it('creates and appends an empty text node when there are no children', () => {
			const parent = new FakeElement('p');
			hydration.set_hydrate_node(parent);
			hydration.set_hydrating(true);

			const result = child(parent, false);
			expect(result.nodeType).toBe(3);
			expect(result.textContent).toBe('');
			expect(parent.childNodes).toEqual([result]);
			expect(result.parentNode).toBe(parent);
			expect(hydration.hydrate_node).toBe(result);
		});

		it('creates and appends an empty text node when there are no children and is_text is true', () => {
			const parent = new FakeElement('p');
			hydration.set_hydrate_node(parent);
			hydration.set_hydrating(true);

			const result = child(parent, true);
			expect(result.nodeType).toBe(3);
			expect(parent.childNodes).toEqual([result]);
			expect(hydration.hydrate_node).toBe(result);
		});

		it('returns an existing text node when is_text is true', () => {
			const parent = new FakeElement('p');
			const text = parent.appendChild(new FakeText('hello'));
			hydration.set_hydrate_node(parent);
			hydration.set_hydrating(true);

			const result = child(parent, true);
			expect(result).toBe(text);
			expect(result.textContent).toBe('hello');
			expect(parent.childNodes.length).toBe(1);
			expect(hydration.hydrate_node).toBe(text);
		});

		it('returns an existing text node when is_text is false', () => {
			const parent = new FakeElement('p');
			const text = parent.appendChild(new FakeText('hello'));
			hydration.set_hydrate_node(parent);
			hydration.set_hydrating(true);

			expect(child(parent, false)).toBe(text);
			expect(hydration.hydrate_node).toBe(text);
		});

		it('inserts an empty text node before a non-text first child when is_text is true', () => {
			const parent = new FakeElement('div');
			const el = parent.appendChild(new FakeElement('span'));
			hydration.set_hydrate_node(parent);
			hydration.set_hydrating(true);

			const result = child(parent, true);
			expect(result).not.toBe(el);
			expect(result.nodeType).toBe(3);
			expect(result.textContent).toBe('');
			expect(parent.childNodes).toEqual([result, el]);
			expect(hydration.hydrate_node).toBe(result);
		});

		it('uses hydrate_node (not the passed node) to find the child', () => {
			const parent = new FakeElement('div');
			const real = parent.appendChild(new FakeElement('span'));
			const unrelated = new FakeElement('section');
			unrelated.appendChild(new FakeElement('em'));
			hydration.set_hydrate_node(parent);
			hydration.set_hydrating(true);

			expect(child(unrelated, false)).toBe(real);
		});
	});
});
