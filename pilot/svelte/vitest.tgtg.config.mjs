// Minimal Vitest config for the pilot: runs only the TGTG test files.
export default {
	test: {
		include: ["tgtg-tests/**/*.test.js"],
	},
};
