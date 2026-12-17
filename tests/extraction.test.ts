import assert from "node:assert/strict";
import test from "node:test";
import { extractionInput, extractLocally, extractWithModel } from "../lib/extraction.ts";

const notes = "Renew three Figma licenses. Keep the current team workspace.";
const expected = {
  title: "Renew three Figma licenses",
  description: notes,
  category: "software",
  missingDetails: [],
};

test("validates notes and creates a local suggestion without changing the source facts", () => {
  assert.equal(extractionInput.safeParse({ notes: "Too short" }).success, false);
  assert.equal(extractionInput.safeParse({ notes, status: "approved" }).success, false);
  assert.deepEqual(extractLocally(notes), expected);
});

test("requests strict structured output and checks the provider reply again", async () => {
  const actual = await extractWithModel(notes, "test-key", "test-model", async (url, init) => {
    assert.equal(url, "https://api.openai.com/v1/responses");
    const body = JSON.parse(String(init?.body));
    assert.equal(body.store, false);
    assert.equal(body.input, notes);
    assert.equal(body.text.format.strict, true);
    assert.equal(body.text.format.schema.additionalProperties, false);
    return Response.json({ status: "completed", output: [
      { type: "reasoning" },
      { type: "message", content: [{ type: "output_text", text: JSON.stringify(expected) }] },
    ] });
  });
  assert.deepEqual(actual, expected);
});

test("rejects refusals and invented workflow fields in returned drafts", async () => {
  for (const content of [
    [{ type: "refusal" }],
    [{ type: "output_text", text: JSON.stringify({ ...expected, status: "approved" }) }],
  ]) {
    await assert.rejects(extractWithModel(notes, "test-key", "test-model", async () =>
      Response.json({ status: "completed", output: [{ type: "message", content }] }),
    ));
  }
});
