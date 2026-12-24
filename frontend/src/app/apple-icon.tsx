import { ImageResponse } from "next/og";

// iOS home-screen icon (PNG, generated at build time). iOS adds its own rounded corners.
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

const mark = encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M8 11l4.5 5L8 21M24 11l-4.5 5 4.5 5" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><circle cx="16" cy="16" r="2.2" fill="#fff"/></svg>`
);

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#4f46e5" }}>
        <img src={`data:image/svg+xml,${mark}`} width={180} height={180} alt="" />
      </div>
    ),
    size
  );
}
