import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  headers() {
    return [
      {
        // The DuckDB bundle sits under a version folder, so a given URL never changes
        source: "/duckdb/:version/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ]
  },
}

export default nextConfig
