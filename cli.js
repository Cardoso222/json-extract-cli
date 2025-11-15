#!/usr/bin/env node
import process from 'node:process';
import fs from 'node:fs';
import {extractValue, formatOutput} from './lib/extract.js';

function parseArgs(args) {
	const parsed = {
		path: null,
		file: null,
		json: false,
		fallback: undefined,
		quiet: false,
	};

	for (let i = 0; i < args.length; i++) {
		const arg = args[i];

		if (arg === '--file' && args[i + 1]) {
			parsed.file = args[++i];
		} else if (arg === '--json') {
			parsed.json = true;
		} else if (arg === '--fallback' && args[i + 1]) {
			parsed.fallback = args[++i];
		} else if (arg === '--quiet') {
			parsed.quiet = true;
		} else if (arg === '--help' || arg === '-h') {
			showHelp();
			process.exit(0);
		} else if (!arg.startsWith('--') && !parsed.path) {
			parsed.path = arg;
		}
	}

	return parsed;
}

function showHelp() {
	console.log(`
  Usage
    $ json-extract <path> [options]

  Options
    --file <path>       Read from file instead of stdin
    --json              Pretty-print output as JSON
    --fallback <value>  Return fallback value if path not found
    --quiet             Suppress errors, exit 0 on failure

  Examples
    $ echo '{"user":{"email":"a@b.com"}}' | json-extract "user.email"
    a@b.com

    $ json-extract "user.name" --file data.json
    John

    $ json-extract "missing.path" --fallback "default"
    default
	`);
}

async function readStdin() {
	return new Promise((resolve, reject) => {
		let data = '';

		if (process.stdin.isTTY) {
			reject(new Error('No input provided. Use stdin or --file flag.'));
			return;
		}

		process.stdin.setEncoding('utf8');
		process.stdin.on('data', chunk => {
			data += chunk;
		});
		process.stdin.on('end', () => {
			resolve(data);
		});
		process.stdin.on('error', reject);
	});
}

async function main() {
	const args = parseArgs(process.argv.slice(2));

	if (!args.path) {
		console.error('Error: Path argument is required');
		console.error('Run with --help for usage information');
		process.exit(1);
	}

	let jsonString;

	try {
		if (args.file) {
			jsonString = fs.readFileSync(args.file, 'utf8');
		} else {
			jsonString = await readStdin();
		}
	} catch (error) {
		if (!args.quiet) {
			console.error(`Error reading input: ${error.message}`);
		}

		process.exit(args.quiet ? 0 : 1);
	}

	let data;
	try {
		data = JSON.parse(jsonString);
	} catch (error) {
		if (!args.quiet) {
			console.error('Error: Invalid JSON input');
		}

		process.exit(args.quiet ? 0 : 1);
	}

	const value = extractValue(data, args.path);

	if (value === undefined) {
		if (args.fallback !== undefined) {
			console.log(args.fallback);
			process.exit(0);
		}

		if (!args.quiet) {
			console.error(`Error: Path "${args.path}" not found`);
		}

		process.exit(args.quiet ? 0 : 1);
	}

	const output = formatOutput(value, {json: args.json});
	console.log(output);
}

main();
