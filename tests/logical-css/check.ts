/**
 * Finds physical left and right styling, which breaks right-to-left layouts. Amplify uses logical
 * properties only (CLAUDE.md): `margin-inline-start`, `ps-4`, `text-start`, `start-0`, `rounded-s`.
 * A line that really needs a physical side ends with the comment `logical-css-ignore`.
 */

export interface Finding {
  line: number;
  text: string;
  use: string;
}

const IGNORE = 'logical-css-ignore';

/** CSS properties and values with a physical side, and their logical replacements. */
const CSS_RULES: [RegExp, string][] = [
  [
    /\b(margin|padding|border|scroll-margin|scroll-padding)-(left|right)\b/,
    'the -inline-start or -inline-end property',
  ],
  [/\bborder-(top|bottom)-(left|right)-radius\b/, 'border-start-start-radius and its siblings'],
  [/(^|[\s;{])(left|right)\s*:/, 'inset-inline-start or inset-inline-end'],
  [/\b(text-align|float|clear)\s*:\s*(left|right)\b/, 'start or end'],
];

/** JSX style objects with a physical side. */
const STYLE_OBJECT_RULES: [RegExp, string][] = [
  [
    /\b(margin|padding|border|scrollMargin|scrollPadding)(Left|Right)\b/,
    'the ...InlineStart or ...InlineEnd property',
  ],
  [/\b(textAlign|float|clear)\s*:\s*['"](left|right)['"]/, "'start' or 'end'"],
  [/\b(left|right)\s*:\s*['"\d]/, 'insetInlineStart or insetInlineEnd'],
];

/** Tailwind utilities with a physical side. `px-*` and `mx-*` are fine: they compile to inline properties. */
const TAILWIND_RULE: [RegExp, string] = [
  // Spacing and position utilities always carry a value (`ml-4`, `left-0`), so they need the hyphen;
  // that keeps words like "right to left" in strings from matching. The rest may stand alone.
  /(?<![\w.-])(-?(m[lr]|p[lr]|scroll-m[lr]|scroll-p[lr]|left|right)-[\w[]|(border-[lr]|rounded-[lr]|rounded-[tb][lr]|text-left|text-right|float-left|float-right|clear-left|clear-right)(?=[-\s"'`}:]|$))/,
  'the logical utility: ms/me, ps/pe, start/end, border-s/e, rounded-s/e, text-start/end',
];

export function findPhysicalStyling(file: string, source: string): Finding[] {
  const isCss = /\.(css|scss)$/.test(file);
  const isScript = /\.[cm]?[jt]sx?$/.test(file);
  const findings: Finding[] = [];

  source.split('\n').forEach((text, index) => {
    if (text.includes(IGNORE)) return;
    const rules = isCss
      ? [...CSS_RULES, TAILWIND_RULE].filter(
          ([, use]) => use !== TAILWIND_RULE[1] || /@apply/.test(text),
        )
      : isScript
        ? [...STYLE_OBJECT_RULES, ...(/["'`]/.test(text) ? [TAILWIND_RULE] : [])]
        : [];
    for (const [pattern, use] of rules) {
      if (pattern.test(text)) {
        findings.push({ line: index + 1, text: text.trim(), use });
        break;
      }
    }
  });
  return findings;
}
