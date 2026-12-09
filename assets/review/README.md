# Review Queue

Assets that passed `npm run asset-check` wait here for Khma (D-21). Nothing in this folder is in the game.

1. The Asset Pipeline agent exports the cleaned model as `.glb`, adds its row to `assets/LOG.md`, and runs `npm run asset-check -- <file>`.
2. A pass is copied here with the checker's output pasted into the pull request. A fail goes back with its reasons.
3. Khma opens the pull request, looks at the asset, and approves or rejects it. Approval writes the date in the log's last column.
4. Only then is the asset moved to `apps/client/public/assets/` and used by the game.

The budget lives in `scripts/asset-check.ts` (D-22): characters 3,000 to 5,000 triangles on one shared skin, weapons up to 1,500, props up to 2,500, textures at most 1024 px, metres with Y up. The look follows the Caedes Row Style Guide.
