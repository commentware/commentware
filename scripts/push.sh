#!/bin/sh
# Push main to GitHub as commentware[bot].
#
# The app's private key is in the Commentware vault, never in a file. The push
# starts once a person allows it with their passkey.
# https://commentware.com/docs/vault/
set -eu
cd "$(dirname "$0")/.."

git config --local credential.useHttpPath true
git config --local --replace-all credential.helper ''
git config --local --add credential.helper \
  '!node "$(git rev-parse --show-toplevel)/scripts/github-app-credential.mjs"'

exec commentware vault run -- git push origin main
