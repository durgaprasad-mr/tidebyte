export const languageNames = {
  javascript: 'JavaScript', python: 'Python', c: 'C', cpp: 'C++',
  csharp: 'C#', go: 'Go', java: 'Java', rust: 'Rust',
};

export function encodeInput(args) {
  const lines = args.flatMap((value) => {
    if (!Array.isArray(value)) return [String(value)];
    if (Array.isArray(value[0])) {
      return [`${value.length} ${value[0].length}`, ...value.map((row) => row.join(' '))];
    }
    return value.length ? [String(value.length), value.join(' ')] : ['0'];
  });
  return lines.join('\n') + '\n';
}

const inputTypes = {
  'signal-stones': ['integer array', 'integer'],
  'tide-marks': ['integer array'],
  'smugglers-cipher': ['string'],
  'distress-signal': ['string'],
  'sealed-scroll': ['string'],
  'drowned-ledger': ['integer array', 'integer array'],
  'archive-keeper': ['integer array'],
  'island-watch': ['integer matrix'],
  'tide-engine': ['integer matrix'],
};

export function inputGuide(challenge) {
  const names = challenge.parameters.split(', ');
  const fields = inputTypes[challenge.id].map((type, index) => `${names[index]} (${type})`).join(', ');
  return `Read ${fields} from standard input in that order. Each scalar is on a line. Arrays begin with their length, then the values on the next line (omitted when empty). Matrices begin with row and column counts, then one row per line. An empty matrix is a single 0. Print one JSON value.`;
}

const programStarters = {
  python: 'import sys\n\n# Read the input and print your result as JSON.\n',
  c: '#include <stdio.h>\n\nint main(void) {\n    // Read the input and print your result as JSON.\n    return 0;\n}\n',
  cpp: '#include <iostream>\n#include <vector>\n#include <string>\n\nint main() {\n    // Read the input and print your result as JSON.\n    return 0;\n}\n',
  csharp: 'using System;\n\nclass MainProgram {\n    static void Main() {\n        // Read the input and print your result as JSON.\n    }\n}\n',
  go: 'package main\n\nfunc main() {\n    // Read the input and print your result as JSON.\n}\n',
  java: 'import java.util.Scanner;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner input = new Scanner(System.in);\n        // Read the input and print your result as JSON.\n    }\n}\n',
  rust: 'fn main() {\n    // Read the input and print your result as JSON.\n}\n',
};

export function starter(challenge, language) {
  return language === 'javascript'
    ? `function ${challenge.functionName}(${challenge.parameters}) {\n  // Write your solution here.\n  \n}\n`
    : programStarters[language];
}
