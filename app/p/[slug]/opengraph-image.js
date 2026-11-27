import { ImageResponse } from "next/og";
import { getPollDTO } from "@/lib/data";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const TYPE_LABELS = {
  SINGLE: "Single choice",
  MULTIPLE: "Multiple choice",
  DATE_TIME: "Date / time",
  RANKED: "Ranked choice",
  RATING: "Rating",
  YES_NO_MAYBE: "Yes / No / Maybe",
  OPEN: "Open answer",
};

export default async function Image({ params }) {
  const { slug } = await params;
  const poll = await getPollDTO(slug);
  const question = poll?.question ?? "Vote on CreatePoll";
  const options = poll?.options.slice(0, 4) ?? [];
  const typeLabel = poll ? TYPE_LABELS[poll.type] ?? poll.type : "Poll";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#f8fafc",
          padding: 80,
          fontFamily: "Arial, sans-serif",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div style={{ display: "flex", fontSize: 30, color: "#4f46e5", fontWeight: 700 }}>
            CreatePoll
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 24,
              color: "#3730a3",
              background: "#e0e7ff",
              borderRadius: 999,
              padding: "10px 24px",
            }}
          >
            {typeLabel}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div
            style={{
              display: "flex",
              fontSize: question.length > 70 ? 58 : 72,
              lineHeight: 1.15,
              fontWeight: 700,
              color: "#0f172a",
            }}
          >
            {question}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {options.map((option) => (
              <div
                key={option.id}
                style={{
                  display: "flex",
                  fontSize: 30,
                  color: "#334155",
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 16,
                  padding: "14px 24px",
                }}
              >
                {option.label}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", fontSize: 26, color: "#94a3b8" }}>
          Create. Share. Vote. Decide.
        </div>
      </div>
    ),
    size,
  );
}
