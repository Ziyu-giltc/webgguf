// remark-math treats any two single `$` on a line as inline math, so prices
// like "$5 到 $10" render as a formula. Escape the dollars that cannot be a
// real inline-math pair before the markdown is parsed.
//
// Rules for a valid `$...$` pair (mirrors KaTeX auto-render's heuristics):
// - The opening `$` is not followed by whitespace.
// - The content stays on one line and contains no other unescaped `$`.
// - The closing `$` is not preceded by whitespace and not followed by an
//   ASCII word character or digit (so "$x$foo" and "$5 到 $10" stay literal).

const ASCII_WORD = /[A-Za-z0-9_]/
const SPACE = /\s/

function runLength(source: string, start: number, char: string): number {
  let end = start
  while (source[end] === char) end += 1
  return end - start
}

function isLineStartIndent(source: string, index: number): boolean {
  const lineStart = index === 0 ? 0 : source.lastIndexOf('\n', index - 1) + 1
  const indent = source.slice(lineStart, index)
  return indent.length <= 3 && /^ *$/.test(indent)
}

// Returns the index just past a fenced code block starting at `start`, or
// null when the backticks/tildes are not a fence.
function fenceEnd(source: string, start: number): number | null {
  const char = source[start]
  const length = runLength(source, start, char)
  if (length < 3 || !isLineStartIndent(source, start)) return null

  let lineEnd = source.indexOf('\n', start + length)
  while (lineEnd !== -1) {
    const nextStart = lineEnd + 1
    const nextEnd = source.indexOf('\n', nextStart)
    const line = source.slice(
      nextStart,
      nextEnd === -1 ? source.length : nextEnd
    )
    const closing = line.trimEnd()
    if (
      closing.length >= length &&
      runLength(closing, 0, char) === closing.length &&
      /^ {0,3}$/.test(line.slice(0, line.length - closing.length))
    ) {
      return nextEnd === -1 ? source.length : nextEnd + 1
    }
    lineEnd = nextEnd
  }
  return source.length
}

// Returns the index of a closing backtick run of exactly `length`, skipping
// longer or shorter runs that cannot close the span.
function closingBackticks(
  source: string,
  start: number,
  length: number
): number {
  let index = start
  while (index < source.length) {
    const found = source.indexOf('`', index)
    if (found === -1) return -1
    const run = runLength(source, found, '`')
    if (run === length) return found
    index = found + run
  }
  return -1
}

function doubleDollarEnd(source: string, start: number): number {
  let index = start
  while (index < source.length - 1) {
    if (source[index] === '\\') {
      index += 2
      continue
    }
    if (source[index] === '$' && source[index + 1] === '$') return index
    index += 1
  }
  return -1
}

function inlineMathClose(source: string, open: number): number {
  const first = source[open + 1]
  if (first === undefined || SPACE.test(first) || first === '$') return -1

  let index = open + 2
  while (index < source.length) {
    const char = source[index]
    if (char === '\\') {
      index += 2
      continue
    }
    if (char === '\n') return -1
    if (char === '$') {
      if (source[index + 1] === '$') return -1
      if (SPACE.test(source[index - 1])) return -1
      const next = source[index + 1]
      if (next !== undefined && ASCII_WORD.test(next)) return -1
      return index
    }
    index += 1
  }
  return -1
}

export function escapeCurrencyDollars(source: string): string {
  if (!source.includes('$')) return source

  let output = ''
  let index = 0

  while (index < source.length) {
    const char = source[index]

    if (char === '\\') {
      output += source.slice(index, index + 2)
      index += 2
      continue
    }

    if (char === '`' || char === '~') {
      if (char === '~' || runLength(source, index, '`') >= 3) {
        const end = fenceEnd(source, index)
        if (end !== null) {
          output += source.slice(index, end)
          index = end
          continue
        }
      }
      if (char === '`') {
        const run = runLength(source, index, '`')
        const close = closingBackticks(source, index + run, run)
        const end = close === -1 ? index + run : close + run
        output += source.slice(index, end)
        index = end
        continue
      }
    }

    if (char !== '$') {
      output += char
      index += 1
      continue
    }

    if (source[index + 1] === '$') {
      const close = doubleDollarEnd(source, index + 2)
      const end = close === -1 ? index + 2 : close + 2
      output += source.slice(index, end)
      index = end
      continue
    }

    const close = inlineMathClose(source, index)
    if (close === -1) {
      output += '\\$'
      index += 1
      continue
    }
    output += source.slice(index, close + 1)
    index = close + 1
  }

  return output
}
