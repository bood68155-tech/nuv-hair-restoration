/**
 * Split a plain SQL script into single statements.
 * The Neon HTTP driver sends one statement per request, so the seed route
 * cannot send db/schema.sql as a single blob. The scanner understands single
 * quotes, double quotes, dollar-quoted bodies, line comments and block
 * comments, so a semicolon inside any of them is not treated as a boundary.
 */
export function splitSqlStatements(source: string): string[] {
  const statements: string[] = [];
  let current = "";
  let index = 0;

  const isDollarTagStart = (position: number): string | null => {
    const match = /^\$[A-Za-z_][A-Za-z0-9_]*\$|^\$\$/.exec(source.slice(position));
    return match ? match[0] : null;
  };

  while (index < source.length) {
    const char = source[index];
    const next = source[index + 1];

    // Line comment
    if (char === "-" && next === "-") {
      const end = source.indexOf("\n", index);
      const stop = end === -1 ? source.length : end + 1;
      current += source.slice(index, stop);
      index = stop;
      continue;
    }

    // Block comment
    if (char === "/" && next === "*") {
      const end = source.indexOf("*/", index + 2);
      const stop = end === -1 ? source.length : end + 2;
      current += source.slice(index, stop);
      index = stop;
      continue;
    }

    // Single-quoted string ('' escape)
    if (char === "'") {
      let cursor = index + 1;
      while (cursor < source.length) {
        if (source[cursor] === "'" && source[cursor + 1] === "'") {
          cursor += 2;
          continue;
        }
        if (source[cursor] === "'") {
          cursor += 1;
          break;
        }
        cursor += 1;
      }
      current += source.slice(index, cursor);
      index = cursor;
      continue;
    }

    // Double-quoted identifier
    if (char === '"') {
      let cursor = index + 1;
      while (cursor < source.length) {
        if (source[cursor] === '"' && source[cursor + 1] === '"') {
          cursor += 2;
          continue;
        }
        if (source[cursor] === '"') {
          cursor += 1;
          break;
        }
        cursor += 1;
      }
      current += source.slice(index, cursor);
      index = cursor;
      continue;
    }

    // Dollar-quoted body
    if (char === "$") {
      const tag = isDollarTagStart(index);
      if (tag) {
        const end = source.indexOf(tag, index + tag.length);
        const stop = end === -1 ? source.length : end + tag.length;
        current += source.slice(index, stop);
        index = stop;
        continue;
      }
    }

    if (char === ";") {
      if (current.trim()) statements.push(current.trim());
      current = "";
      index += 1;
      continue;
    }

    current += char;
    index += 1;
  }

  if (current.trim()) statements.push(current.trim());
  return statements;
}
