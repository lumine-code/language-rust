const { describe, before, after, beforeEach, afterEach, it } = require("node:test");
const assert = require("node:assert/strict");
describe("rust editing settings", () => {
  let editor, pairingWasActive;
  before(() => {
    pairingWasActive = lumine.packages.isPackageActive("bracket-matcher");
  });
  after(async () => {
    if (!pairingWasActive) await lumine.packages.deactivatePackage("bracket-matcher");
  });
  beforeEach(async () => {
    editor = null;
    await lumine.packages.activatePackage("language-rust");
    await lumine.packages.activatePackage("bracket-matcher");
  });
  afterEach(() => editor?.destroy());
  async function start(scope, text = "value") {
    editor ??= await lumine.workspace.open();
    editor.setGrammar(lumine.grammars.grammarForScopeName(scope));
    editor.setText(text);
    assert.equal(await editor.whenGrammarSettled(), true);
    editor.update({ autoIndent: false });
  }
  it("pairs valid punctuation without duplicating unsupported quote or escape characters", async () => {
    for (const [scope, character, expected] of [
      ["source.rust", "`", "`"],
      ["source.rust", '"', '""'],
      ["source.rust", "(", "()"],
    ]) {
      await start(scope, "");
      await editor.insertText(character, { autoIndent: false, autoDecreaseIndent: false });
      await editor.whenGrammarSettled();
      assert.equal(editor.getText(), expected, scope + " " + character);
    }
  });
  it("types comparisons without automatic angle actions while keeping angle matching configured", async () => {
    await start("source.rust", "left ");
    editor.setCursorBufferPosition([0, Infinity]);
    await editor.insertText("<", { autoIndent: false, autoDecreaseIndent: false });
    await editor.whenGrammarSettled();
    assert.equal(editor.getText(), "left <");
    assert.ok(
      lumine.config
        .get("bracket-matcher.autocompleteCharacters", {
          scope: editor.getRootScopeDescriptor(),
        })
        .includes("<>"),
    );
  });
});
