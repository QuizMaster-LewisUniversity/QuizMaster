import { FiDownload } from "react-icons/fi";
import { toast } from "react-toastify";
import { buildPollResultsFileName, generatePollResultsPdf } from "../../../utils/pollResultsPdf";

/**
 * Creator-only button that downloads the current poll's results as a PDF.
 * Uses the data already loaded in the poll panel; no extra Firestore reads.
 */
export default function DownloadPollResults({ poll, question, options, votes, totalVotes, joinCode }) {
    const handleDownload = () => {
        try {
            const pollQuestion = poll?.question || question;
            const doc = generatePollResultsPdf({
                question: pollQuestion,
                options: poll?.options || options,
                votes,
                totalVotes,
                numVoters: poll?.numVoters,
                status: poll?.status,
                joinCode,
                createdAt: poll?.createdAt,
            });
            doc.save(buildPollResultsFileName(pollQuestion));
        } catch (err) {
            console.error("Failed to generate poll results PDF:", err);
            toast.error("Could not download poll results. Please try again.");
        }
    };

    return (
        <button
            onClick={handleDownload}
            disabled={!poll}
            className={`px-4 py-2 rounded-full font-semibold shadow-md transition flex items-center gap-2 ${poll
                ? "bg-secondary text-accent border border-primary hover:-translate-y-0.5"
                : "bg-secondary text-secondary border border-primary cursor-not-allowed"
                }`}
        >
            <FiDownload className="h-4 w-4" aria-hidden="true" />
            Download results (PDF)
        </button>
    );
}
