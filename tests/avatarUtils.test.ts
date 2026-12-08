import { describe, it, expect } from "vitest";
import { getSafeAvatarUrl } from "../services/avatarUtils";

describe("getSafeAvatarUrl", () => {
  it("accepte un avatar Google en HTTPS", () => {
    expect(getSafeAvatarUrl("https://lh3.googleusercontent.com/a/abc=s96-c")).toBe("https://lh3.googleusercontent.com/a/abc=s96-c");
  });

  it("refuse un autre domaine, y compris un domaine qui imite Google", () => {
    expect(getSafeAvatarUrl("https://tracker.example.com/pixel.png")).toBeNull();
    expect(getSafeAvatarUrl("https://googleusercontent.com.evil.example/a.png")).toBeNull();
    expect(getSafeAvatarUrl("https://evilgoogleusercontent.com/a.png")).toBeNull();
  });

  it("refuse HTTP, les schémas non web et les valeurs invalides", () => {
    expect(getSafeAvatarUrl("http://lh3.googleusercontent.com/a/abc")).toBeNull();
    expect(getSafeAvatarUrl("javascript:alert(1)")).toBeNull();
    expect(getSafeAvatarUrl("pas une url")).toBeNull();
    expect(getSafeAvatarUrl("")).toBeNull();
    expect(getSafeAvatarUrl(undefined)).toBeNull();
    expect(getSafeAvatarUrl(42)).toBeNull();
  });
});
