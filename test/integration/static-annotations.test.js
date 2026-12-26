const { describe, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");

const packagePath = (name) => {
  const sibling = path.resolve(__dirname, "../../..", name);
  return fs.existsSync(sibling) ? sibling : name;
};

describe("language-rust static annotation bodies", () => {
  let editor;

  beforeEach(async () => {
    for (const name of ["language-rust", "language-hyperlink", "language-todo"]) {
      await lumine.packages.activatePackage(packagePath(name));
    }
    editor = await lumine.workspace.open();
    editor.setGrammar(lumine.grammars.grammarForScopeName("source.rust"));
  });

  afterEach(() => editor?.destroy());

  it("highlights annotations in comment bodies that have syntax children", async () => {
    const text =
      "/// TODO https://example.com/line\n/** FIXME https://example.com/block */\nfn main() {}\n";
    editor.setText(text);
    await editor.languageMode.ready;
    await editor.languageMode.atGrammarSettlement();
    for (const token of ["TODO", "FIXME"]) {
      const position = editor.getBuffer().positionForCharacterIndex(text.indexOf(token));
      const scopes = editor.scopeDescriptorForBufferPosition(position).getScopesArray();
      assert.ok(scopes.includes("storage.type.class.todo"));
      assert.ok(!scopes.includes("text.todo"));
    }
    for (const token of ["https://example.com/line", "https://example.com/block"]) {
      const position = editor.getBuffer().positionForCharacterIndex(text.indexOf(token));
      const scopes = editor.scopeDescriptorForBufferPosition(position).getScopesArray();
      assert.ok(scopes.includes("markup.underline.link.hyperlink"));
      assert.ok(!scopes.includes("text.hyperlink"));
    }
  });

  it("injects literal string contents without consuming delimiters or escapes", async () => {
    const text =
      'fn main() { let quoted = "https://example.com/quoted\\n"; ' +
      'let raw = r#"https://example.com/raw"#; }';
    editor.setText(text);
    await editor.languageMode.ready;
    await editor.languageMode.atGrammarSettlement();
    const links = editor.languageMode
      .getAllInjectionLayers()
      .filter((layer) => layer.grammar.scopeName === "text.hyperlink");
    assert.equal(links.length, 2);
    assert.deepEqual(
      links
        .flatMap((layer) =>
          layer.getCurrentRanges().map((range) => editor.getTextInBufferRange(range)),
        )
        .sort(),
      ["https://example.com/quoted", "https://example.com/raw"],
    );
    const position = editor.getBuffer().positionForCharacterIndex(text.indexOf("/quoted"));
    assert.ok(
      editor
        .scopeDescriptorForBufferPosition(position)
        .getScopesArray()
        .includes("markup.underline.link.hyperlink"),
    );
  });
});
