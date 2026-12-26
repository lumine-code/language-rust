const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { Point } = require("lumine");

const HIGHLIGHTS_PATH = path.join(__dirname, "../..", "grammars", "rust-highlights.scm");

describe("Rust Tree-sitter highlights", () => {
  let editor;

  beforeEach(async () => {
    await lumine.packages.activatePackage("language-rust");
  });

  afterEach(() => editor?.destroy());

  async function setUp(text) {
    editor = await lumine.workspace.open("parameters.rs");
    editor.setText(text);
    await editor.getBuffer().languageMode.ready;
  }

  async function rawCaptures(startRow, endRow) {
    const query = await editor.getGrammar().getQuery("highlightsQuery");
    const root = editor.getBuffer().getLanguageMode().rootLanguageLayer.tree.rootNode;
    return query.captures(root, {
      startPosition: new Point(startRow, 0),
      endPosition: new Point(endRow, 0),
    });
  }

  it("keeps a large parameter list locally rooted and tile captures local", async () => {
    const lines = ["fn generated("];
    for (let index = 0; index < 6000; index++) {
      lines.push(`  parameter_${index}: i32${index < 5999 ? "," : ""}`);
    }
    lines.push(") {}");
    await setUp(lines.join("\r\n"));

    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([1, 2])
        .getScopesArray()
        .includes("variable.parameter.function.rust"),
    );

    const captures = await rawCaptures(3000, 3006);
    const parameters = captures.filter(
      (capture) => capture.name === "variable.parameter.function.rust",
    );
    assert.ok(captures.length <= 20);
    assert.equal(parameters.length, 6);
    assert.equal(
      parameters.every(
        (capture) =>
          capture.node.startPosition.row >= 3000 && capture.node.startPosition.row < 3006,
      ),
      true,
    );

    const query = fs.readFileSync(HIGHLIGHTS_PATH, "utf8").replaceAll("\r\n", "\n");
    assert.ok(
      query.includes(
        '(parameter\n  pattern: (_) @variable.parameter.function.rust\n  (#is? test.typeAt "parent.parent parameters"))',
      ),
    );
    assert.ok(!query.includes("(parameters\n  (parameter"));
  });

  it("keeps a large use list leaf-rooted with local tile captures", async () => {
    const lines = ["use root::{", "  self,"];
    for (let index = 0; index < 6000; index++) {
      lines.push(`  item_${index}${index < 5999 ? "," : ""}`);
    }
    lines.push("};");
    await setUp(lines.join("\r\n"));

    assert.ok(
      editor
        .scopeDescriptorForBufferPosition([1, 2])
        .getScopesArray()
        .includes("keyword.control.rust"),
    );

    const captures = await rawCaptures(3000, 3006);
    assert.ok(captures.length <= 24);
    assert.equal(
      captures.every(
        (capture) =>
          capture.node.startPosition.row >= 3000 && capture.node.startPosition.row < 3006,
      ),
      true,
    );

    const query = fs.readFileSync(HIGHLIGHTS_PATH, "utf8");
    assert.ok(query.includes('(#is? test.childOfType "use_list scoped_use_list")'));
    assert.doesNotMatch(query, /\((?:scoped_)?use_list\s+\(self\)/);
  });
});
