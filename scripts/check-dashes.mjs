// Fails when a tracked text file contains an em dash or an en dash (house rule, see CLAUDE.md).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const BANNED = new RegExp('[' + String.fromCharCode(0x2013, 0x2014) + ']');
const BINARY = /\.(png|jpe?g|gif|ico|webp|avif|woff2?|ttf|otf|pdf|zip|mov|mp4)$/i;

const files = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
  encoding: 'utf8',
})
  .split('\n')
  .filter((file) => file && !BINARY.test(file));

const problems = [];
for (const file of files) {
  let text;
  try {
    text = readFileSync(file, 'utf8');
  } catch {
    continue; // Deleted in the working tree but still in the index.
  }
  text.split('\n').forEach((line, index) => {
    if (BANNED.test(line)) problems.push(`${file}:${index + 1}`);
  });
}

if (problems.length > 0) {
  console.error('Em or en dashes found. Rewrite these lines with words, commas or "to":');
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
