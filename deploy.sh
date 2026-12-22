#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

fail() { echo "$*" >&2; exit 1; }
[[ "$(git rev-parse --show-toplevel)" == "$(pwd -P)" ]] || fail "Initialize Git in the frontend folder first."
git remote get-url origin >/dev/null || fail "Configure origin first."
source_commit=$(git rev-parse --verify refs/heads/main) || fail "Commit the site to main first."
for file in index.html CNAME .nojekyll; do
  git cat-file -e "$source_commit:$file" || fail "Missing $file on main."
done
[[ "$(git show "$source_commit:CNAME")" == advent-for-love.com ]] || fail "Unexpected domain."
[[ -z "$(git status --porcelain)" ]] || fail "Commit or stash local changes before deploying."

remote=$(git remote get-url origin)
remote=${remote#git@github.com:}
repo=$(gh repo view "${remote%.git}" --json nameWithOwner --jq .nameWithOwner)
endpoint="repos/$repo/pages"
if pages=$(gh api "$endpoint" --jq '.source.branch // "none"' 2>&1); then
  method=PUT
elif [[ "$pages" == *"HTTP 404"* ]]; then
  method=POST
else
  fail "$pages"
fi

# Rebuild a fresh snapshot from main without switching the working branch.
tmp=$(mktemp -d)
trap 'rm -f "$tmp/index" "$tmp/index.lock"; rmdir "$tmp"' EXIT
export GIT_INDEX_FILE="$tmp/index"
git read-tree "$source_commit"
git update-index --force-remove -- AGENTS.md deploy.sh .gitignore package.json package-lock.json playwright.config.cjs
git ls-files -z -- tests scripts | git update-index --force-remove -z --stdin
tree=$(git write-tree)
release=$(git commit-tree "$tree" -m "Publish main $source_commit")
ref=refs/heads/gh-pages
previous=$(git ls-remote --refs origin "$ref" | cut -f1)
# Replace only the observed revision, without a gap in availability.
git push --force-with-lease="$ref:$previous" origin "$release:$ref"
if [[ "$method" == POST ]]; then
  gh api -X POST "$endpoint" -f 'source[branch]=gh-pages' -f 'source[path]=/' --silent
fi
gh api -X PUT "$endpoint" -f build_type=legacy -f 'source[branch]=gh-pages' -f 'source[path]=/' -f cname=advent-for-love.com --silent
echo "Deployment requested for https://advent-for-love.com ($repo, gh-pages)"
