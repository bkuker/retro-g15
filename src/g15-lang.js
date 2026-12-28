// CodeMirror 6 language support for the drum-machine assembly listing.
//
// Every line is split into [from, to, tokenName] segments by a pure function
// (tokenizeLine) using the fixed column layout. StreamLanguage's token() just
// walks those segments, so the logic is easy to test without an editor.
//
// Instruction row, 0-indexed columns:
//   0 "."   1-2 LL   3 " "   4 "."   5 " "   6 P   7 "."   8-9 TT   10 "."
//   11-12 NN   13 "."   14 C   15 "."   16-17 SS   18 "."   19-20 DD
//   21 " "   22 B (breakpoint: " " or "-")   23 " "   24+ comment
//
// Data row: ".LL " then one data word, comment at col 24. Told apart from an
// instruction row by col 4: an instruction always has "." there.

import { StreamLanguage, LanguageSupport, HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { Tag, tags as t } from "@lezer/highlight";

export const breakpointTag = Tag.define();

// ---- field classifiers -----------------------------------------------------

// Two-character LL / TT / NN field. Anything that looks like a sexadecimal
// number (0-9, u-z) is a number, so that check comes first.
function address(f) {
  if (/^[0-9u-z]{2}$/.test(f)) { return "number"; }
  if (/^(ev|od|L[0-9]|%[0-3])$/.test(f)) { return "keyword"; }
  if (/^[A-Za-z][A-Za-z0-9]$/.test(f)) { return "labelName"; }
  return null;
}

function decimal(f) {
  return /^[0-9]+$/.test(f) ? "integer" : null;
}

// ---- line parsing ----------------------------------------------------------

function makeAdder(line, segs) {
  return (from, to, type) => {
    to = Math.min(to, line.length);
    if (type && from < to) { segs.push([from, to, type]); }
  };
}

// Everything from `from` on (after leading spaces) is comment.
function comment(line, from, add) {
  let i = from;
  while (line[i] === " ") { i++; }
  add(i, line.length, "comment");
}

// One data word starting at or after `i`. Returns the end position, or null
// if nothing recognisable was found.
function dataWord(line, i, add) {
  while (line[i] === " ") { i++; }
  const rest = line.slice(i);
  let m;
  if ((m = /^b[01][01 ]*/.exec(rest))) {                 // binary, spaces ignored
    add(i, i + 1, "keyword");
    add(i + 1, i + m[0].length, "number");
    return i + m[0].length;
  }
  if ((m = /^d-?[0-9]*\.?[0-9]+/.exec(rest))) {          // decimal int / fraction
    add(i, i + 1, "keyword");
    add(i + 1, i + m[0].length, "number");
    return i + m[0].length;
  }
  if ((m = /^[+-]?[0-9u-z]+(?![A-Za-z0-9_])/.exec(rest))) { // raw or signed sexadecimal
    add(i, i + m[0].length, "number");
    return i + m[0].length;
  }
  if ((m = /^[A-Za-z_][A-Za-z0-9_]*/.exec(rest))) {      // #define name
    add(i, i + m[0].length, "macroName");
    return i + m[0].length;
  }
  return null;
}

function instructionRow(line, add) {
  const f = (a, b) => line.slice(a, b);
  for (const c of [0, 4, 7, 10, 13, 15, 18]) { add(c, c + 1, "punctuation"); }
  add(1, 3, address(f(1, 3)));
  if (f(6, 7) === "u") { add(6, 7, "modifier"); }
  add(8, 10, address(f(8, 10)));
  add(11, 13, address(f(11, 13)));
  add(14, 15, decimal(f(14, 15)));
  add(16, 18, decimal(f(16, 18)));
  add(19, 21, decimal(f(19, 21)));
  if (f(22, 23) === "-") { add(22, 23, "breakpoint"); }
  comment(line, 23, add);
}

function dataRow(line, add) {
  add(0, 1, "punctuation");
  add(1, 3, address(line.slice(1, 3)));
  const end = dataWord(line, 4, add);
  if (end !== null) { comment(line, end, add); }
}

function directive(line, m, add) {
  add(0, m[0].length, "meta");
  if (m[1] === "include") {
    const s = /"[^"]*"/.exec(line.slice(m[0].length));
    if (s) {
      const from = m[0].length + s.index;
      add(from, from + s[0].length, "string");
      comment(line, from + s[0].length, add);
    }
    return;
  }
  // #define NAME <data word>
  let i = m[0].length;
  while (line[i] === " ") { i++; }
  const n = /^[A-Za-z_][A-Za-z0-9_]*/.exec(line.slice(i));
  if (!n) { return; }
  add(i, i + n[0].length, "macroName");
  const end = dataWord(line, i + n[0].length, add);
  if (end !== null) { comment(line, end, add); }
}

// Fill the gaps so segments cover the whole line.
function fill(segs, length) {
  segs.sort((a, b) => a[0] - b[0]);
  const out = [];
  let pos = 0;
  for (const [from, to, type] of segs) {
    if (from > pos) { out.push([pos, from, null]); }
    out.push([from, to, type]);
    pos = to;
  }
  if (pos < length) { out.push([pos, length, null]); }
  return out;
}

export function tokenizeLine(line) {
  const segs = [];
  const add = makeAdder(line, segs);
  let m;
  if (line[0] === "#") {
    if ((m = /^#(include|define)\b/.exec(line))) {
      directive(line, m, add);
    } else {
      add(0, line.length, "comment");
    }
  } else if (line[0] === ".") {
    if (line[4] === ".") { instructionRow(line, add); } else { dataRow(line, add); }
  } else if (/^\s/.test(line)) {
    comment(line, 0, add);                                // indented comment-only line
  } else if (line.startsWith("<BLOCK>")) {
    add(0, 7, "keyword");
    comment(line, 7, add);
  } else if (/^[A-Za-z][A-Za-z0-9]:/.test(line)) {        // label definition
    add(0, 2, "labelName");
    add(2, 3, "punctuation");
    comment(line, 3, add);
  }
  return fill(segs, line.length);
}

// ---- CodeMirror wiring -----------------------------------------------------

let cachedLine = null;
let cachedSegs = null;

export const g15Parser = {
  name: "g15",
  token(stream) {
    const line = stream.string;
    if (line !== cachedLine) {
      cachedSegs = tokenizeLine(line);
      cachedLine = line;
    }
    const seg = cachedSegs.find((s) => s[0] <= stream.pos && stream.pos < s[1]);
    if (!seg) {
      stream.skipToEnd();
      return null;
    }
    stream.pos = seg[1];
    return seg[2];
  },
  tokenTable: { breakpoint: breakpointTag },
};

export const g15Language = StreamLanguage.define(g15Parser);

export const g15Highlight = HighlightStyle.define([
  { tag: t.number, color: "#1f6feb" },                     // addresses, data words
  { tag: t.integer, color: "#0a8f8f" },                    // C, SS, DD
  { tag: t.keyword, color: "#a626a4" },                    // ev/od/Lk/%n, b/d prefixes, <BLOCK>
  { tag: t.labelName, color: "#c25e00" },
  { tag: t.modifier, color: "#a626a4", fontStyle: "italic" },
  { tag: t.punctuation, color: "#8a8f98" },
  { tag: t.meta, color: "#6f42c1" },
  { tag: t.macroName, color: "#b08800" },
  { tag: t.string, color: "#2e7d32" },
  { tag: t.comment, color: "#1d782e", fontStyle: "italic" },
  { tag: breakpointTag, color: "#e5000f", fontWeight: "bold" },
]);

// Drop-in for `new LanguageSupport(StreamLanguage.define(parser))`: language plus highlight style.
// One shared instance; reuse it in as many editors as you like.
export const g15 = new LanguageSupport(g15Language, [syntaxHighlighting(g15Highlight)]);