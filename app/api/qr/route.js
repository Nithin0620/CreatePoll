import QRCode from "qrcode";

export async function GET(request) {
  const text = new URL(request.url).searchParams.get("text") ?? "";

  if (!text || text.length > 500) {
    return new Response("Invalid text", { status: 400 });
  }

  const svg = await QRCode.toString(text, {
    type: "svg",
    margin: 1,
    width: 220,
    color: { dark: "#111827", light: "#ffffff" },
  });

  return new Response(svg, {
    headers: {
      "Content-Type": "image/svg+xml",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
