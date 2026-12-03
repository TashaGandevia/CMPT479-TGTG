import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../src/component.js', () => ({
	resetRenderCount: vi.fn()
}));

import { _catchError } from '../src/diff/catch-error.js';
import { resetRenderCount } from '../src/component.js';
import {
	COMPONENT_DIRTY,
	COMPONENT_PENDING_ERROR,
	COMPONENT_PROCESSING_EXCEPTION,
	COMPONENT_FORCE
} from '../src/constants.js';

/**
 * Build a fake component. setState marks the component dirty when `dirty` is true.
 */
function makeComponent({ gdsfe, didCatch, dirty = true, bits = 0 } = {}) {
	class C {}
	if (gdsfe) C.getDerivedStateFromError = gdsfe;
	const c = new C();
	c._bits = bits;
	c.setState = vi.fn(() => {
		if (dirty) c._bits |= COMPONENT_DIRTY;
	});
	if (didCatch) c.componentDidCatch = didCatch;
	return c;
}

/** Build a vnode chain: returns [child, ...ancestors] where each has _parent set. */
function chain(...components) {
	// components[0] is the closest parent
	let parent = null;
	const vnodes = [];
	for (let i = components.length - 1; i >= 0; i--) {
		parent = { _parent: parent, _component: components[i] };
		vnodes[i] = parent;
	}
	const child = { _parent: vnodes[0] || null, _component: null };
	return child;
}

describe('_catchError', () => {
	beforeEach(() => {
		resetRenderCount.mockClear();
	});

	it('rethrows the error and resets render count when there is no parent', () => {
		const err = new Error('boom');
		const vnode = { _parent: null };
		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('rethrows when no ancestor has a component', () => {
		const err = new Error('boom');
		const vnode = {
			_parent: { _parent: { _parent: null, _component: null }, _component: null }
		};
		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('rethrows when ancestors are not error boundaries', () => {
		const err = new Error('boom');
		const comp = makeComponent();
		const vnode = chain(comp);
		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(comp.setState).not.toHaveBeenCalled();
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('handles error with getDerivedStateFromError and marks pending error', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(() => ({ error: true }));
		const comp = makeComponent({ gdsfe });
		const vnode = chain(comp);

		const result = _catchError(err, vnode, {});

		expect(result).toBeUndefined();
		expect(gdsfe).toHaveBeenCalledWith(err);
		expect(comp.setState).toHaveBeenCalledWith({ error: true });
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(comp._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('handles error with componentDidCatch, passing errorInfo', () => {
		const err = new Error('boom');
		const info = { componentStack: 'stack' };
		const didCatch = vi.fn(function () {
			comp._bits |= COMPONENT_DIRTY;
		});
		const comp = makeComponent({ didCatch });
		const vnode = chain(comp);

		_catchError(err, vnode, {}, info);

		expect(didCatch).toHaveBeenCalledWith(err, info);
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('passes an empty object to componentDidCatch when errorInfo is missing', () => {
		const err = new Error('boom');
		const didCatch = vi.fn(function () {
			comp._bits |= COMPONENT_DIRTY;
		});
		const comp = makeComponent({ didCatch });
		_catchError(err, chain(comp), {});
		expect(didCatch).toHaveBeenCalledWith(err, {});
	});

	it('does not consider the vnode itself, only its ancestors', () => {
		const err = new Error('boom');
		const own = makeComponent({ gdsfe: () => ({}) });
		const vnode = { _parent: null, _component: own };
		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(own.setState).not.toHaveBeenCalled();
	});

	it('does not mark pending error when the component did not become dirty', () => {
		const err = new Error('boom');
		const comp = makeComponent({ gdsfe: () => ({}), dirty: false });
		const vnode = chain(comp);

		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(comp.setState).toHaveBeenCalled();
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		expect(comp._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('skips components already processing an exception', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(() => ({}));
		const skipped = makeComponent({
			gdsfe,
			bits: COMPONENT_PROCESSING_EXCEPTION
		});
		const vnode = chain(skipped);

		expect(() => _catchError(err, vnode, {})).toThrow(err);
		expect(gdsfe).not.toHaveBeenCalled();
		expect(skipped.setState).not.toHaveBeenCalled();
		expect(skipped._bits & COMPONENT_FORCE).toBeFalsy();
	});

	it('walks up to the next boundary when the first is skipped', () => {
		const err = new Error('boom');
		const skipped = makeComponent({
			gdsfe: vi.fn(() => ({})),
			bits: COMPONENT_PROCESSING_EXCEPTION
		});
		const gdsfe = vi.fn(() => ({ ok: 1 }));
		const boundary = makeComponent({ gdsfe });
		const vnode = chain(skipped, boundary);

		_catchError(err, vnode, {});

		expect(boundary.setState).toHaveBeenCalledWith({ ok: 1 });
		expect(boundary._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('passes the error to the nearest boundary only', () => {
		const err = new Error('boom');
		const inner = makeComponent({ gdsfe: vi.fn(() => ({ a: 1 })) });
		const outer = makeComponent({ gdsfe: vi.fn(() => ({ b: 1 })) });
		_catchError(err, chain(inner, outer), {});
		expect(inner.setState).toHaveBeenCalled();
		expect(outer.setState).not.toHaveBeenCalled();
		expect(outer._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
	});

	it('moves on to the parent boundary if the first does not handle the error', () => {
		const err = new Error('boom');
		const inner = makeComponent({ gdsfe: vi.fn(() => ({})), dirty: false });
		const outerGdsfe = vi.fn(() => ({ b: 1 }));
		const outer = makeComponent({ gdsfe: outerGdsfe });

		_catchError(err, chain(inner, outer), {});

		expect(outerGdsfe).toHaveBeenCalledWith(err);
		expect(outer._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(inner._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
	});

	it('replaces the error with one thrown by a handler and propagates it upward', () => {
		const original = new Error('original');
		const replacement = new Error('replacement');
		const inner = makeComponent({
			gdsfe: () => {
				throw replacement;
			}
		});
		const outerGdsfe = vi.fn(() => ({}));
		const outer = makeComponent({ gdsfe: outerGdsfe });

		_catchError(original, chain(inner, outer), {});

		expect(outerGdsfe).toHaveBeenCalledWith(replacement);
	});

	it('throws the handler-thrown error if no outer boundary handles it', () => {
		const original = new Error('original');
		const replacement = new Error('replacement');
		const comp = makeComponent({
			didCatch: () => {
				throw replacement;
			}
		});

		expect(() => _catchError(original, chain(comp), {})).toThrow(replacement);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
	});

	it('calls both getDerivedStateFromError and componentDidCatch when both exist', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(() => ({ x: 1 }));
		const didCatch = vi.fn();
		const comp = makeComponent({ gdsfe, didCatch });

		_catchError(err, chain(comp), {}, { componentStack: 's' });

		expect(gdsfe).toHaveBeenCalledWith(err);
		expect(didCatch).toHaveBeenCalledWith(err, { componentStack: 's' });
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});
});
