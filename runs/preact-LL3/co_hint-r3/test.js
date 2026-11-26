import { describe, it, expect, vi, beforeEach } from 'vitest';
import { _catchError } from '../src/diff/catch-error.js';
import { resetRenderCount } from '../src/component';
import {
	COMPONENT_DIRTY,
	COMPONENT_PENDING_ERROR,
	COMPONENT_PROCESSING_EXCEPTION,
	COMPONENT_FORCE
} from '../src/constants';

vi.mock('../src/component', () => ({
	resetRenderCount: vi.fn()
}));

function makeComponent({
	gdsfe,
	didCatch,
	markDirty = true,
	bits = 0
} = {}) {
	const ctor = function () {};
	if (gdsfe) ctor.getDerivedStateFromError = gdsfe;
	const component = {
		_bits: bits,
		constructor: ctor,
		setState: vi.fn(function () {
			if (markDirty) component._bits |= COMPONENT_DIRTY;
		})
	};
	if (didCatch) component.componentDidCatch = didCatch;
	return component;
}

function chain(...components) {
	// components[0] is the closest ancestor. Returns the leaf vnode.
	let parent;
	for (let i = components.length - 1; i >= 0; i--) {
		parent = { _parent: parent, _component: components[i] };
	}
	return { _parent: parent, _component: undefined };
}

describe('_catchError', () => {
	beforeEach(() => {
		resetRenderCount.mockClear();
	});

	it('rethrows the error and resets render count when there is no parent', () => {
		const err = new Error('boom');
		expect(() => _catchError(err, { _parent: undefined })).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('rethrows when no ancestor is an error boundary', () => {
		const err = new Error('boom');
		const comp = makeComponent();
		const leaf = chain(comp);
		expect(() => _catchError(err, leaf)).toThrow(err);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
		expect(comp._bits & COMPONENT_FORCE).toBeTruthy();
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
	});

	it('handles error via getDerivedStateFromError and calls setState', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(e => ({ error: e }));
		const comp = makeComponent({ gdsfe });
		const leaf = chain(comp);

		expect(() => _catchError(err, leaf)).not.toThrow();
		expect(gdsfe).toHaveBeenCalledWith(err);
		expect(comp.setState).toHaveBeenCalledWith({ error: err });
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(comp._bits & COMPONENT_FORCE).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('returns undefined when handled', () => {
		const comp = makeComponent({ gdsfe: () => ({}) });
		expect(_catchError(new Error('x'), chain(comp))).toBeUndefined();
	});

	it('handles error via componentDidCatch with provided errorInfo', () => {
		const err = new Error('boom');
		const info = { componentStack: 'stack' };
		const comp = makeComponent({
			didCatch: vi.fn(function () {
				comp._bits |= COMPONENT_DIRTY;
			})
		});
		_catchError(err, chain(comp), undefined, info);
		expect(comp.componentDidCatch).toHaveBeenCalledWith(err, info);
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
		expect(resetRenderCount).not.toHaveBeenCalled();
	});

	it('passes an empty object as errorInfo when none is given', () => {
		const err = new Error('boom');
		const comp = makeComponent({
			didCatch: vi.fn(function () {
				comp._bits |= COMPONENT_DIRTY;
			})
		});
		_catchError(err, chain(comp));
		expect(comp.componentDidCatch).toHaveBeenCalledWith(err, {});
	});

	it('does not treat a boundary as handling if component is not dirty afterwards', () => {
		const err = new Error('boom');
		const comp = makeComponent({
			gdsfe: () => ({}),
			markDirty: false
		});
		expect(() => _catchError(err, chain(comp))).toThrow(err);
		expect(comp.setState).toHaveBeenCalled();
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('skips components that are already processing an exception', () => {
		const err = new Error('boom');
		const skipped = makeComponent({
			gdsfe: vi.fn(() => ({})),
			bits: COMPONENT_PROCESSING_EXCEPTION
		});
		const handler = makeComponent({ gdsfe: vi.fn(() => ({})) });
		_catchError(err, chain(skipped, handler));

		expect(skipped.setState).not.toHaveBeenCalled();
		expect(skipped._bits & COMPONENT_FORCE).toBeFalsy();
		expect(handler.setState).toHaveBeenCalled();
		expect(handler._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('throws if the only boundary is processing an exception', () => {
		const err = new Error('boom');
		const comp = makeComponent({
			gdsfe: vi.fn(() => ({})),
			bits: COMPONENT_PROCESSING_EXCEPTION
		});
		expect(() => _catchError(err, chain(comp))).toThrow(err);
		expect(comp.setState).not.toHaveBeenCalled();
	});

	it('starts at the parent, not the vnode itself', () => {
		const err = new Error('boom');
		const own = makeComponent({ gdsfe: vi.fn(() => ({})) });
		const parentComp = makeComponent({ gdsfe: vi.fn(() => ({})) });
		const leaf = chain(parentComp);
		leaf._component = own;

		_catchError(err, leaf);
		expect(own.setState).not.toHaveBeenCalled();
		expect(parentComp.setState).toHaveBeenCalled();
	});

	it('walks past vnodes without components', () => {
		const err = new Error('boom');
		const comp = makeComponent({ gdsfe: () => ({}) });
		const top = { _parent: undefined, _component: comp };
		const mid = { _parent: top, _component: undefined };
		const leaf = { _parent: mid, _component: undefined };
		expect(() => _catchError(err, leaf)).not.toThrow();
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('stops at the nearest handling boundary', () => {
		const err = new Error('boom');
		const near = makeComponent({ gdsfe: vi.fn(() => ({})) });
		const far = makeComponent({ gdsfe: vi.fn(() => ({})) });
		_catchError(err, chain(near, far));
		expect(near.setState).toHaveBeenCalled();
		expect(far.setState).not.toHaveBeenCalled();
		expect(far._bits & COMPONENT_FORCE).toBeFalsy();
	});

	it('forwards an error thrown by a boundary to the next boundary', () => {
		const original = new Error('original');
		const second = new Error('second');
		const near = makeComponent({
			gdsfe: () => {
				throw second;
			}
		});
		const far = makeComponent({
			didCatch: vi.fn(function () {
				far._bits |= COMPONENT_DIRTY;
			})
		});

		_catchError(original, chain(near, far));
		expect(far.componentDidCatch).toHaveBeenCalledWith(second, {});
		expect(near._bits & COMPONENT_PENDING_ERROR).toBeFalsy();
		expect(far._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});

	it('throws the replacement error if a boundary throws and nobody handles it', () => {
		const original = new Error('original');
		const replaced = new Error('replaced');
		const comp = makeComponent({
			didCatch: () => {
				throw replaced;
			}
		});
		expect(() => _catchError(original, chain(comp))).toThrow(replaced);
		expect(resetRenderCount).toHaveBeenCalledTimes(1);
	});

	it('calls both getDerivedStateFromError and componentDidCatch when both exist', () => {
		const err = new Error('boom');
		const gdsfe = vi.fn(() => ({ failed: true }));
		const comp = makeComponent({
			gdsfe,
			didCatch: vi.fn()
		});
		_catchError(err, chain(comp));
		expect(gdsfe).toHaveBeenCalledWith(err);
		expect(comp.componentDidCatch).toHaveBeenCalledWith(err, {});
		expect(comp._bits & COMPONENT_PENDING_ERROR).toBeTruthy();
	});
});
