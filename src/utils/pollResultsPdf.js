// Builds a downloadable PDF of a poll's results (question, options, vote counts,
// percentages and bars). Percentages come from getPollPercentages so the PDF always
// matches what the creator sees in the poll panel.
import { jsPDF } from "jspdf";
import { getPollPercentages } from "./pollPercentages";

const MARGIN = 20;
const BAR_HEIGHT = 4;
const BAR_TRACK_COLOR = [229, 231, 235];
const BAR_FILL_COLOR = [124, 58, 237];

// Pairs each option with its vote count and percentage.
export function buildPollResultsRows(options = [], votes = []) {
  const counts = options.map((_, idx) => Number(votes[idx]) || 0);
  const percents = getPollPercentages(counts);
  return options.map((option, idx) => ({
    option: String(option ?? ""),
    count: counts[idx],
    percent: percents[idx],
  }));
}

// Makes a file-system-safe name like poll_results_favorite-color_2026-12-07.pdf.
export function buildPollResultsFileName(question, date = new Date()) {
  const slug = String(question ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  const day = date.toISOString().split("T")[0];
  return `poll_results_${slug || "poll"}_${day}.pdf`;
}

// Firestore Timestamps have toDate(); plain Dates and date strings are also accepted.
function toDate(value) {
  if (!value) return null;
  if (typeof value.toDate === "function") return value.toDate();
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function generatePollResultsPdf({
  question,
  options = [],
  votes = [],
  totalVotes,
  numVoters,
  status,
  joinCode,
  createdAt,
}) {
  const doc = new jsPDF();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const maxWidth = pageWidth - 2 * MARGIN;
  const rows = buildPollResultsRows(options, votes);
  const totalSelections = rows.reduce((sum, row) => sum + row.count, 0);
  let y = MARGIN;

  const checkPageBreak = (requiredSpace) => {
    if (y + requiredSpace > pageHeight - MARGIN) {
      doc.addPage();
      y = MARGIN;
    }
  };

  const writeLines = (text, lineHeight) => {
    doc.splitTextToSize(text, maxWidth).forEach((line) => {
      checkPageBreak(lineHeight);
      doc.text(line, MARGIN, y);
      y += lineHeight;
    });
  };

  // Title
  doc.setFontSize(20);
  doc.setFont(undefined, "bold");
  doc.text("Poll Results", pageWidth / 2, y, { align: "center" });
  y += 10;
  doc.setLineWidth(0.5);
  doc.line(MARGIN, y, pageWidth - MARGIN, y);
  y += 10;

  // Question
  doc.setFontSize(14);
  writeLines(String(question || "Untitled poll"), 7);
  y += 3;

  // Details
  doc.setFontSize(11);
  doc.setFont(undefined, "normal");
  if (status) writeLines(`Status: ${String(status).toUpperCase()}`, 6);
  if (joinCode) writeLines(`Join code: ${joinCode}`, 6);
  const created = toDate(createdAt);
  if (created) writeLines(`Created: ${created.toLocaleString()}`, 6);
  writeLines(`Downloaded: ${new Date().toLocaleString()}`, 6);
  writeLines(`Total votes: ${totalVotes ?? totalSelections}`, 6);
  if (typeof numVoters === "number" && numVoters !== totalSelections) {
    doc.setFont(undefined, "italic");
    doc.setFontSize(9);
    writeLines(
      `Voters could pick more than one option. Percentages are based on ${totalSelections} total selections.`,
      5
    );
    doc.setFontSize(11);
  }
  y += 4;
  doc.setLineWidth(0.2);
  doc.line(MARGIN, y, pageWidth - MARGIN, y);
  y += 10;

  // Options
  rows.forEach((row, idx) => {
    const optionLines = doc.splitTextToSize(`${idx + 1}. ${row.option}`, maxWidth);
    checkPageBreak(optionLines.length * 6 + 18);

    doc.setFont(undefined, "bold");
    optionLines.forEach((line) => {
      doc.text(line, MARGIN, y);
      y += 6;
    });

    doc.setFont(undefined, "normal");
    doc.text(`${row.count} vote${row.count === 1 ? "" : "s"}  |  ${row.percent}%`, MARGIN, y);
    y += 3;

    doc.setFillColor(...BAR_TRACK_COLOR);
    doc.rect(MARGIN, y, maxWidth, BAR_HEIGHT, "F");
    if (row.percent > 0) {
      doc.setFillColor(...BAR_FILL_COLOR);
      doc.rect(MARGIN, y, (maxWidth * row.percent) / 100, BAR_HEIGHT, "F");
    }
    y += BAR_HEIGHT + 9;
  });

  return doc;
}
