// Tests for downloading poll results as a PDF.
import {
  buildPollResultsFileName,
  buildPollResultsRows,
  generatePollResultsPdf,
} from "../utils/pollResultsPdf";

jest.mock("jspdf", () => {
  class FakePdf {
    constructor() {
      this.texts = [];
      this.rects = [];
      this.pages = 1;
      this.internal = { pageSize: { getWidth: () => 210, getHeight: () => 297 } };
    }
    text(value) { this.texts.push(value); }
    rect(x, y, w, h) { this.rects.push({ x, y, w, h }); }
    addPage() { this.pages += 1; }
    splitTextToSize(text) {
      const lines = [];
      for (let i = 0; i < text.length; i += 80) lines.push(text.slice(i, i + 80));
      return lines.length ? lines : [""];
    }
    setFontSize() {}
    setFont() {}
    setLineWidth() {}
    setFillColor() {}
    line() {}
    save() {}
  }
  return { jsPDF: FakePdf };
});

describe("buildPollResultsRows", () => {
  test("pairs each option with its count and percentage", () => {
    const rows = buildPollResultsRows(["Red", "Blue", "Green"], [1, 1, 1]);
    expect(rows.map((r) => r.option)).toEqual(["Red", "Blue", "Green"]);
    expect(rows.map((r) => r.count)).toEqual([1, 1, 1]);
    expect(rows.reduce((sum, r) => sum + r.percent, 0)).toBe(100);
  });

  test("gives 0% to every option when there are no votes", () => {
    const rows = buildPollResultsRows(["A", "B"], [0, 0]);
    expect(rows.map((r) => r.percent)).toEqual([0, 0]);
  });

  test("treats missing vote entries as zero", () => {
    const rows = buildPollResultsRows(["A", "B"], [4]);
    expect(rows).toEqual([
      { option: "A", count: 4, percent: 100 },
      { option: "B", count: 0, percent: 0 },
    ]);
  });
});

describe("buildPollResultsFileName", () => {
  const date = new Date("2026-12-07T12:00:00Z");

  test("slugifies the question", () => {
    expect(buildPollResultsFileName("What's your favorite color?", date))
      .toBe("poll_results_what-s-your-favorite-color_2026-12-07.pdf");
  });

  test("caps the slug length", () => {
    const name = buildPollResultsFileName("a".repeat(100), date);
    expect(name).toBe(`poll_results_${"a".repeat(40)}_2026-12-07.pdf`);
  });

  test("falls back to 'poll' when the question has no usable characters", () => {
    expect(buildPollResultsFileName("???", date)).toBe("poll_results_poll_2026-12-07.pdf");
    expect(buildPollResultsFileName(undefined, date)).toBe("poll_results_poll_2026-12-07.pdf");
  });
});

describe("generatePollResultsPdf", () => {
  test("writes the question, every option, and the total votes", () => {
    const doc = generatePollResultsPdf({
      question: "Best day?",
      options: ["Monday", "Friday"],
      votes: [1, 3],
      totalVotes: 4,
      status: "open",
      joinCode: "482193",
      createdAt: { toDate: () => new Date("2026-12-01T10:00:00Z") },
    });
    const text = doc.texts.join("\n");
    expect(text).toContain("Poll Results");
    expect(text).toContain("Best day?");
    expect(text).toContain("1. Monday");
    expect(text).toContain("2. Friday");
    expect(text).toContain("3 votes  |  75%");
    expect(text).toContain("Total votes: 4");
    expect(text).toContain("Join code: 482193");
    expect(text).toContain("Status: OPEN");
  });

  test("notes multi-select percentages when voters differ from selections", () => {
    const doc = generatePollResultsPdf({
      question: "Pick any",
      options: ["A", "B"],
      votes: [2, 2],
      numVoters: 2,
    });
    expect(doc.texts.join("")).toContain("4 total selections");
  });

  test("breaks long polls across pages", () => {
    const doc = generatePollResultsPdf({
      question: "Long poll",
      options: Array.from({ length: 10 }, (_, i) => `Option ${i} ${"x".repeat(200)}`),
      votes: Array(10).fill(1),
    });
    expect(doc.pages).toBeGreaterThan(1);
  });
});
