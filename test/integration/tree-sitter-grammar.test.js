const { describe, beforeEach, it } = require("node:test");
const path = require("path");

describe("WASM Tree-sitter Rust grammar", () => {
  beforeEach(async () => {
    await lumine.packages.activatePackage("language-rust");
  });

  it("passes grammar tests", async () => {
    await runGrammarTests(path.join(__dirname, "../../spec/fixtures", "sample.rs"), /\/\//);
  });
});
