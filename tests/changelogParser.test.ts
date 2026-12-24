import { describe, expect, it } from "vitest";
import changelogRaw from "../CHANGELOG.md?raw";
import { getLatestVersionNotes } from "../services/changelogParser";

describe("notes de version", () => {
  it("ne livre que la version la plus récente du journal", () => {
    expect(changelogRaw.match(/^## \[/gm)).toHaveLength(1);
    expect(changelogRaw).toMatch(/^## \[\d+\.\d+\.\d+\]/);
  });

  it("affiche les notes de cette version", () => {
    const version = changelogRaw.match(/^## \[(\d+\.\d+\.\d+)\]/)?.[1];
    const notes = getLatestVersionNotes();
    expect(notes).toContain(`Nouveautés v${version}`);
    expect(notes).toMatch(/^- /m);
  });
});
