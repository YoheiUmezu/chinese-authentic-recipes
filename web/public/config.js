// Runtime configuration (edit WITHOUT rebuilding). Images resolve to R2_BASE_URL + "/" + image_key (every key starts with "chinese/").
//   sample / local preview : "/media"   (files under web/public/media, copied to dist/media)   ← current setting (nothing is uploaded yet)
//   production (after the R2 upload, see docs/pre-live-checklist.md §B):
//     "https://pub-620dfbea37484e3db86c6b716f7f07d8.r2.dev"   (shared bucket italian-recipe; no trailing slash)
window.APP_CONFIG = {
  R2_BASE_URL: "/media",
};
