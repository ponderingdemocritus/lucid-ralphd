import { describe, test, expect } from "bun:test";
import { app } from "./agent";

describe("HN Sentiment Agent", () => {
  describe("analyze-text entrypoint", () => {
    test("should analyze positive text", async () => {
      const response = await app.request("/entrypoints/analyze-text/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "This is excellent and amazing! Great work.",
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.sentiment).toBe("positive");
      expect(data.output.score).toBeGreaterThan(0);
    });

    test("should analyze negative text", async () => {
      const response = await app.request("/entrypoints/analyze-text/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "This is terrible and awful. The worst thing ever.",
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.sentiment).toBe("negative");
      expect(data.output.score).toBeLessThan(0);
    });

    test("should analyze neutral text", async () => {
      const response = await app.request("/entrypoints/analyze-text/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "The sky is blue. The grass is green.",
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.sentiment).toBe("neutral");
    });

    test("should reject empty text", async () => {
      const response = await app.request("/entrypoints/analyze-text/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "",
        }),
      });

      expect(response.status).toBe(400);
    });
  });

  describe("analyze-story entrypoint", () => {
    test("should analyze a real HN story", async () => {
      // Using a well-known story ID (HN's first story)
      const response = await app.request("/entrypoints/analyze-story/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storyId: 1,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.storyId).toBe(1);
      expect(data.output.title).toBeDefined();
      expect(data.output.titleSentiment).toBeDefined();
      expect(["positive", "negative", "neutral"]).toContain(data.output.titleSentiment);
      expect(data.output.overallSentiment).toBeDefined();
      expect(["positive", "negative", "neutral"]).toContain(data.output.overallSentiment);
    }, { timeout: 30000 });

    test("should reject invalid story ID", async () => {
      const response = await app.request("/entrypoints/analyze-story/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          storyId: -1,
        }),
      });

      expect(response.status).toBe(400);
    });
  });

  describe("analyze-top-stories entrypoint", () => {
    test("should analyze top stories with default limit", async () => {
      const response = await app.request("/entrypoints/analyze-top-stories/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          limit: 5,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output).toBeDefined();
      expect(data.output.analyzed).toBeGreaterThanOrEqual(1);
      expect(data.output.analyzed).toBeLessThanOrEqual(5);
      expect(data.output.stories).toBeDefined();
      expect(Array.isArray(data.output.stories)).toBe(true);
      expect(data.output.sentimentDistribution).toBeDefined();
      expect(data.output.averageScore).toBeDefined();
      expect(typeof data.output.averageScore).toBe("number");
    }, { timeout: 30000 });

    test("should respect custom limit", async () => {
      const response = await app.request("/entrypoints/analyze-top-stories/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          limit: 3,
        }),
      });

      expect(response.status).toBe(200);
      const data = await response.json();
      expect(data.output.analyzed).toBeGreaterThanOrEqual(1);
      expect(data.output.analyzed).toBeLessThanOrEqual(3);
    }, { timeout: 30000 });

    test("should reject limit above 30", async () => {
      const response = await app.request("/entrypoints/analyze-top-stories/invoke", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          limit: 50,
        }),
      });

      expect(response.status).toBe(400);
    });
  });

  describe("API manifest", () => {
    test("should expose agent manifest", async () => {
      const response = await app.request("/.well-known/agent.json");
      expect(response.status).toBe(200);
      const manifest = await response.json();
      expect(manifest).toBeDefined();
      expect(manifest.name).toBe("hn-sentiment");
      expect(manifest.version).toBe("0.1.0");
    });
  });
});
