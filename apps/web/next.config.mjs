/** Static export so the portal can be served from Firebase Hosting with no server. */
const config = {
  output: "export",
  images: { unoptimized: true },
  transpilePackages: ["@sqc/shared"],
  trailingSlash: false,
};
export default config;
