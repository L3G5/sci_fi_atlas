#!/bin/sh
# Update the source and the Pages branch together using normal fast-forwards.
set -eu
cd "$(dirname "$0")/.."
stop() {
  printf '%s\n' "$1" >&2
  exit 1
}
[ "$(git symbolic-ref --quiet --short HEAD)" = main ] || stop 'Check out main before publishing.'
[ -z "$(git status --porcelain --untracked-files=normal)" ] || stop 'Commit or move pending changes before publishing.'
python3 tools/catalogue.py
python3 tools/site.py --check
node --test tests/*.test.cjs
git fetch --no-tags origin refs/heads/main:refs/remotes/origin/main refs/heads/gh-pages:refs/remotes/origin/gh-pages
source_commit=$(git rev-parse HEAD)
git merge-base --is-ancestor origin/main "$source_commit" || stop 'Integrate changes from origin/main first.'
tree=$(git rev-parse "$source_commit:docs")
previous=$(git rev-parse origin/gh-pages)
previous_tree=$(git rev-parse "$previous^{tree}")
if [ "$previous_tree" = "$tree" ]; then
  git push origin "$source_commit:refs/heads/main"
  exit 0
fi
# A manually edited Pages branch should be reconciled with docs/ before publication.
known=false
for commit in $(git log --format=%H "$source_commit" -- docs); do
  if [ "$(git rev-parse "$commit:docs")" = "$previous_tree" ]; then
    known=true
    break
  fi
done
[ "$known" = true ] || stop 'Pages includes changes absent from the local docs history. Review origin/gh-pages first.'
release=$(git commit-tree "$tree" -p "$previous" -m "Publish docs from $source_commit")
git push --atomic origin "$source_commit:refs/heads/main" "$release:refs/heads/gh-pages"
