#!/bin/sh
# Makes the AI model that phones download, and puts it on our storage.
# Needs llama.cpp (brew install llama.cpp) and `npx wrangler login`.
#
# Half of Gemma 4 E2B is one tensor, per_layer_token_embd. Storing that at
# about 1 bit per number takes the file from 2.6 GB to 1.7 GB, and it did as
# well in our tests. After changing anything here, use a new NAME and update
# services/guide/modelFile.ts.
set -eu
NAME=gemma-4-e2b-1
SOURCE=https://huggingface.co/unsloth/gemma-4-E2B-it-qat-GGUF/resolve/66a399f68ddd113b06dff02fca9523e55465d11d/gemma-4-E2B-it-qat-UD-Q4_K_XL.gguf
WRANGLER="$(cd "$(dirname "$0")/../cloudflare-worker" && pwd)/node_modules/.bin/wrangler"

mkdir -p "${TMPDIR:-/tmp}/$NAME" && cd "${TMPDIR:-/tmp}/$NAME"
curl -fL -C - -o source.gguf "$SOURCE"
llama-quantize --allow-requantize --tensor-type per_layer_token_embd=q1_0 source.gguf "$NAME.gguf" Q4_0
wc -c "$NAME.gguf"
shasum -a 256 "$NAME.gguf"

mkdir -p pieces
split -b 8388608 -d -a 3 "$NAME.gguf" pieces/
cat > NOTICE.txt <<'NOTICE'
Gemma 4 E2B by Google (https://huggingface.co/google/gemma-4-E2B-it), licensed under the Apache License 2.0:
https://www.apache.org/licenses/LICENSE-2.0

The numbered files here, joined in order, are the GGUF made by Unsloth
(https://huggingface.co/unsloth/gemma-4-E2B-it-qat-GGUF), changed by Overwatch Inc. to make it smaller:
its per_layer_token_embd tensor is stored as Q1_0.
NOTICE
{
  echo '['
  for piece in pieces/*; do echo "{\"key\":\"$NAME/$(basename "$piece")\",\"file\":\"$piece\"},"; done
  echo "{\"key\":\"$NAME/NOTICE.txt\",\"file\":\"NOTICE.txt\"}]"
} > upload.json
"$WRANGLER" r2 bulk put rewire-ai --remote -f upload.json --concurrency 6 -y \
  --content-type application/octet-stream --cache-control 'public, max-age=31536000, immutable'
