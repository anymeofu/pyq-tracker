#!/bin/zsh
# Convert the scraped Marrow lists into the app's data, test, deploy, and push. Stops at the first problem.
#   scripts/sync_scraped.sh "AIIMS 2017"        # the label goes into the commit message
set -e
cd "$(dirname "$0")/.."
LABEL="${1:-latest scrape}"
node scripts/marrow_to_pyq_data.mjs
if [ -z "$(git status --porcelain -- src/pyq-scraped.js)" ]; then echo "nothing new to add"; exit 0; fi
node --test test/gt-core.test.mjs test/pyq-data.test.mjs 2>&1 | grep -E "^ℹ (pass|fail)"
node --test test/gt-core.test.mjs test/pyq-data.test.mjs >/dev/null 2>&1 || { echo "TESTS FAILED, not deployed"; exit 1; }
node --check src/index.js
npx wrangler deploy 2>&1 | grep -E "Version ID|ERROR"
git add src/pyq-scraped.js
git commit -q -m "PYQ data: add ${LABEL} from the Marrow app

Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
git push -q origin main
echo "synced: ${LABEL}"
