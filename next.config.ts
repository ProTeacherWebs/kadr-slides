import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "pptxgenjs",
    "pdf-lib",
    "@pdf-lib/fontkit",
    "unpdf",
    "mammoth",
    "jszip",
    "fast-xml-parser",
  ],
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
