import { describe, it, expect, vi, beforeEach } from 'vitest';
import { _catchError } from '../src/diff/catch-error.js';
import { resetRenderCount } from '../src/component.js';
import {
	COMPONENT_DIRTY,
	COMPONENT_PENDING_ERROR,
	COMPONENT_PROCESSING_EXCEPTION,
	COMPONENT_FORCE
} from '../src/constants.js';

vi.mock('../src/component.js', () => ({
	resetRenderCount: vi.fn()
}));

/**
 * Create a fake component.
 */
function makeComponent({
	getDerivedStateFromError,
	componentDidCatch,
	bits = 0,
	dirtyOnSetState = true
} = {}) {
	const component = {
		_bits: bits,
		constructor: {},
		setState: vi.fn(() => {
			if (dirtyOnSetState) component._bits |= COMPONENT_DIRTY;
		})
	};
	if (getDerivedStateFromError) {
		component.constructor.getDerivedStateFromError = getDerivedStateFromError;
	}
	if (componentDidCatch) {
		component.componentDidCatch = componentDidCatch;
	}
	return component;
}

/**
 * Build a chain of vnodes; returns the leaf vnode. Entries are components
 * (or null) from the top-most ancestor to the direct parent of the leaf.
 */
function makeChain(...ancestors) {
	let parent = null;
	for (const comp of ancestors) {
		parent = { _parent: parent, _component: comp };
	}
	return { _parent: parent, _component: null };
}

describe('_catchError', () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it('throws the error and resets render count when there are no parents', () => {
		const error = new Error('boom');
		const vnode = { _parent: null };
		expect(() => _catchError(error, vnode, {})).toThrow(error);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('throws the error when no ancestor is an error boundary', () => {
		const error = new Error('boom');
		const comp = makeComponent();
		const vnode = makeChain(comp);
		expect(() => _catchError(error, vnode, {})).toThrow(error);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
		expect(comp.setState).not.toHaveBeenCalled();
	});

	it('handles error with getDerivedStateFromError and returns without throwing', () => {
		const error = new Error('boom');
		const gdsfe = vi.fn(() => ({ failed: true }));
		const comp = makeComponent({ getDerivedStateFromError: gdsfe });
		const vnode = makeChain(comp);

		let result;
		expect(() => {
			result = _catchError(error, vnode, {});
		}).not.toThrow();
		expect(result).toBeUndefined();
		expect(gdsfe).toHaveBeenCalledWith(error);
		expect(comp.setState).toHaveBeenCalledWith({ failed: true });
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(comp._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('calls componentDidCatch with error and errorInfo', () => {
		const error = new Error('boom');
		const info = { componentStack: 'stack' };
		const comp = makeComponent();
		comp.componentDidCatch = vi.fn(() => {
			comp._bits |= COMPONENT_DIRTY;
		});
		const vnode = makeChain(comp);

		_catchError(error, vnode, {}, info);
		expect(comp.componentDidCatch).toHaveBeenCalledWith(error, info);
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('passes an empty object to componentDidCatch when errorInfo is missing', () => {
		const error = new Error('boom');
		const comp = makeComponent();
		comp.componentDidCatch = vi.fn(() => {
			comp._bits |= COMPONENT_DIRTY;
		});
		_catchError(error, makeChain(comp), {});
		expect(comp.componentDidCatch).toHaveBeenCalledWith(error, {});
	});

	it('calls both getDerivedStateFromError and componentDidCatch when both exist', () => {
		const error = new Error('boom');
		const didCatch = vi.fn();
		const comp = makeComponent({
			getDerivedStateFromError: () => ({ e: 1 }),
			componentDidCatch: didCatch
		});
		_catchError(error, makeChain(comp), {});
		expect(comp.setState).toHaveBeenCalledWith({ e: 1 });
		expect(didCatch).toHaveBeenCalledWith(error, {});
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('does not treat the component as handled if it did not become dirty', () => {
		const error = new Error('boom');
		const comp = makeComponent({
			getDerivedStateFromError: () => ({}),
			dirtyOnSetState: false
		});
		expect(() => _catchError(error, makeChain(comp), {})).toThrow(error);
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		expect(comp._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('does not start at the given vnode itself, only its parents', () => {
		const error = new Error('boom');
		const own = makeComponent({ getDerivedStateFromError: () => ({}) });
		const vnode = { _parent: null, _component: own };
		expect(() => _catchError(error, vnode, {})).toThrow(error);
		expect(own.setState).not.toHaveBeenCalled();
	});

	it('walks up to the nearest boundary and does not touch higher ones', () => {
		const error = new Error('boom');
		const outer = makeComponent({ getDerivedStateFromError: () => ({ o: 1 }) });
		const plain = makeComponent();
		const inner = makeComponent({ getDerivedStateFromError: () => ({ i: 1 }) });
		// order: outer (top), plain, null, inner (direct parent)
		const vnode = makeChain(outer, plain, null, inner);

		_catchError(error, vnode, {});
		expect(inner.setState).toHaveBeenCalledWith({ i: 1 });
		expect(outer.setState).not.toHaveBeenCalled();
		expect(outer._bits & COMPONENT_FORCE).toBeFalsy();
	});

	it('skips components already processing an exception', () => {
		const error = new Error('boom');
		const outer = makeComponent({ getDerivedStateFromError: () => ({ o: 1 }) });
		const busy = makeComponent({
			getDerivedStateFromError: () => ({ b: 1 }),
			bits: COMPONENT_PROCESSING_EXCEPTION
		});
		const vnode = makeChain(outer, busy);

		_catchError(error, vnode, {});
		expect(busy.setState).not.toHaveBeenCalled();
		expect(busy._bits & COMPONENT_FORCE).toBeFalsy();
		expect(outer.setState).toHaveBeenCalledWith({ o: 1 });
	});

	it('replaces the error with one thrown by a boundary and passes it on to the next', () => {
		const original = new Error('original');
		const replacement = new Error('replacement');
		const outerGdsfe = vi.fn(() => ({ ok: true }));
		const outer = makeComponent({ getDerivedStateFromError: outerGdsfe });
		const inner = makeComponent({
			getDerivedStateFromError: () => {
				throw replacement;
			}
		});
		const vnode = makeChain(outer, inner);

		_catchError(original, vnode, {});
		expect(outerGdsfe).toHaveBeenCalledWith(replacement);
		expect(inner._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		expect(outer._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('throws the replacement error if no outer boundary handles it', () => {
		const original = new Error('original');
		const replacement = new Error('replacement');
		const inner = makeComponent({
			componentDidCatch: () => {
				throw replacement;
			}
		});
		expect(() => _catchError(original, makeChain(inner), {})).toThrow(
			replacement
		);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('ignores components whose constructor lacks getDerivedStateFromError', () => {
		const error = new Error('boom');
		const comp = makeComponent();
		comp.constructor = null;
		expect(() => _catchError(error, makeChain(comp), {})).toThrow(error);
		expect(comp.setState).not.toHaveBeenCalled();
	});
});
