#!/bin/sh
# One-time setup: commits are authored as Khma, and the commit-msg hook strips tool attribution.
set -e
git config user.name "Kymarli Fisher"
git config user.email "kymarlifisher15@gmail.com"
git config core.hooksPath .githooks
chmod +x .githooks/commit-msg
echo "Git author set to Kymarli Fisher and hooks enabled."
