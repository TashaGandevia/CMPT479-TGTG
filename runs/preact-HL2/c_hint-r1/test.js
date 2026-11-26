import { describe, it, expect, vi } from 'vitest';
import { setProperty } from '../src/diff/props.js';

function makeDom(initialStyle = {}) {
	const style = Object.assign({ setProperty: vi.fn() }, initialStyle);
	return { style };
}

describe('setStyle (via setProperty with name "style")', () => {
	it('sets a regular property directly on the style object', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { color: 'red' }, undefined);
		expect(dom.style.color).toBe('red');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('uses style.setProperty for keys starting with "-"', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--main-color': 'blue' }, undefined);
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--main-color', 'blue');
		expect(dom.style['--main-color']).toBeUndefined();
	});

	it('sets a regular property to empty string when value is null', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', { color: null }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('sets a regular property to empty string when value is undefined', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', { color: undefined }, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('passes empty string to setProperty for a custom property with null value', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': null }, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('passes empty string to setProperty for a custom property with undefined value', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': undefined }, { '--x': '1' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('does not treat an empty string value as null for custom properties', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--x': '' }, undefined);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--x', '');
	});

	it('does not treat 0 as null for custom properties', () => {
		const dom = makeDom();
		setProperty(dom, 'style', { '--zero': 0 }, undefined);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--zero', 0);
	});

	it('clears regular properties removed from the old style object', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', {}, { color: 'red' });
		expect(dom.style.color).toBe('');
	});

	it('clears custom properties removed from the old style object via setProperty', () => {
		const dom = makeDom();
		setProperty(dom, 'style', {}, { '--gone': 'a' });
		expect(dom.style.setProperty).toHaveBeenCalledWith('--gone', '');
	});

	it('clears all old properties when new value is null', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(dom, 'style', null, { color: 'red', '--v': '1' });
		expect(dom.style.color).toBe('');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--v', '');
	});

	it('does not touch properties whose value is unchanged', () => {
		const dom = makeDom({ color: 'red' });
		dom.style.color = 'green'; // manual change should be preserved
		setProperty(
			dom,
			'style',
			{ color: 'red', '--v': '1' },
			{ color: 'red', '--v': '1' }
		);
		expect(dom.style.color).toBe('green');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});

	it('updates properties whose value changed', () => {
		const dom = makeDom({ color: 'red' });
		setProperty(
			dom,
			'style',
			{ color: 'blue', '--v': '2' },
			{ color: 'red', '--v': '1' }
		);
		expect(dom.style.color).toBe('blue');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--v', '2');
	});

	it('handles mixed regular and custom properties', () => {
		const dom = makeDom();
		setProperty(
			dom,
			'style',
			{ color: 'red', '--a': 'b', background: 'blue' },
			undefined
		);
		expect(dom.style.color).toBe('red');
		expect(dom.style.background).toBe('blue');
		expect(dom.style.setProperty).toHaveBeenCalledTimes(1);
		expect(dom.style.setProperty).toHaveBeenCalledWith('--a', 'b');
	});

	it('resets cssText when old value was a string, then applies new styles', () => {
		const dom = makeDom();
		dom.style.cssText = 'color: red;';
		setProperty(dom, 'style', { '--a': '1', margin: '2px' }, 'color: red;');
		expect(dom.style.cssText).toBe('');
		expect(dom.style.margin).toBe('2px');
		expect(dom.style.setProperty).toHaveBeenCalledWith('--a', '1');
	});

	it('assigns cssText directly when value is a string (setStyle not used)', () => {
		const dom = makeDom();
		setProperty(dom, 'style', 'color: red;', undefined);
		expect(dom.style.cssText).toBe('color: red;');
		expect(dom.style.setProperty).not.toHaveBeenCalled();
	});
});
