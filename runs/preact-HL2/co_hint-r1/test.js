import { describe, it, expect, vi } from 'vitest';
import { setProperty } from '../src/diff/props.js';

function makeDom(initialStyle = {}) {
	const style = Object.assign({ setProperty: vi.fn(), cssText: '' }, initialStyle);
	return { style };
}

describe('setStyle (via setProperty with name "style")', () => {
	describe('regular style properties', () => {
		it('assigns a string value directly to the style key', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { color: 'red' }, null);
			expect(dom.style.color).toBe('red');
			expect(dom.style.setProperty).not.toHaveBeenCalled();
		});

		it('assigns multiple keys', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { color: 'red', display: 'block' }, undefined);
			expect(dom.style.color).toBe('red');
			expect(dom.style.display).toBe('block');
		});

		it('sets empty string when new value is null', () => {
			const dom = makeDom({ color: 'red' });
			setProperty(dom, 'style', { color: null }, { color: 'red' });
			expect(dom.style.color).toBe('');
			expect(dom.style.setProperty).not.toHaveBeenCalled();
		});

		it('sets empty string when new value is undefined', () => {
			const dom = makeDom({ color: 'red' });
			setProperty(dom, 'style', { color: undefined }, { color: 'red' });
			expect(dom.style.color).toBe('');
		});

		it('clears keys that were removed from the old style object', () => {
			const dom = makeDom({ color: 'red', display: 'block' });
			setProperty(
				dom,
				'style',
				{ display: 'block' },
				{ color: 'red', display: 'block' }
			);
			expect(dom.style.color).toBe('');
			expect(dom.style.display).toBe('block');
		});

		it('clears all keys when value is null and oldValue is an object', () => {
			const dom = makeDom({ color: 'red', display: 'block' });
			setProperty(dom, 'style', null, { color: 'red', display: 'block' });
			expect(dom.style.color).toBe('');
			expect(dom.style.display).toBe('');
		});

		it('keeps an empty-string value as empty string', () => {
			const dom = makeDom({ color: 'red' });
			setProperty(dom, 'style', { color: '' }, { color: 'red' });
			expect(dom.style.color).toBe('');
		});

		it('assigns falsy non-null value 0 as-is (not treated as null)', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { opacity: 0 }, {});
			expect(dom.style.opacity).toBe(0);
		});

		it('does not touch properties whose value did not change', () => {
			const dom = makeDom({ color: 'blue' });
			// color is unchanged, so the pre-existing DOM value must be left alone
			setProperty(dom, 'style', { color: 'red' }, { color: 'red' });
			expect(dom.style.color).toBe('blue');
		});

		it('updates only changed properties', () => {
			const dom = makeDom({ color: 'red', display: 'block' });
			setProperty(
				dom,
				'style',
				{ color: 'green', display: 'block' },
				{ color: 'red', display: 'block' }
			);
			expect(dom.style.color).toBe('green');
			expect(dom.style.display).toBe('block');
		});
	});

	describe('custom properties (keys starting with "-")', () => {
		it('uses style.setProperty for CSS custom properties', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { '--main-color': 'red' }, null);
			expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
			expect(dom.style.setProperty).toHaveBeenCalledWith('--main-color', 'red');
			expect(dom.style['--main-color']).toBeUndefined();
		});

		it('passes empty string to setProperty when value is null', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { '--x': null }, { '--x': 'a' });
			expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
		});

		it('passes empty string to setProperty when value is undefined', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { '--x': undefined }, { '--x': 'a' });
			expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
		});

		it('removes a custom property no longer present by setting empty string', () => {
			const dom = makeDom();
			setProperty(dom, 'style', {}, { '--x': 'a' });
			expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
			expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
		});

		it('passes through 0 without converting to empty string', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { '--n': 0 }, {});
			expect(dom.style.setProperty).toHaveBeenCalledWith('--n', 0);
		});

		it('does not call setProperty for unchanged custom properties', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { '--x': 'a' }, { '--x': 'a' });
			expect(dom.style.setProperty).not.toHaveBeenCalled();
		});

		it('handles mixed regular and custom properties', () => {
			const dom = makeDom();
			setProperty(dom, 'style', { color: 'red', '--gap': '4px' }, {});
			expect(dom.style.color).toBe('red');
			expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
			expect(dom.style.setProperty).toHaveBeenCalledWith('--gap', '4px');
		});
	});

	describe('string style values', () => {
		it('sets cssText when value is a string and does not use setStyle', () => {
			const dom = makeDom();
			setProperty(dom, 'style', 'color: red', null);
			expect(dom.style.cssText).toBe('color: red');
			expect(dom.style.setProperty).not.toHaveBeenCalled();
		});

		it('resets cssText when old value was a string and new value is an object', () => {
			const dom = makeDom();
			dom.style.cssText = 'color: red';
			setProperty(dom, 'style', { display: 'block' }, 'color: red');
			expect(dom.style.cssText).toBe('');
			expect(dom.style.display).toBe('block');
		});
	});
});
