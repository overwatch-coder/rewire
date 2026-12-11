/**
 * Gemma 4 E2B, made smaller by `scripts/make-model.sh` and kept on our own
 * storage in numbered pieces. Pinned, so what people get is what we tested.
 */
export const MODEL = {
  url: 'https://models.overwatchinc.me/gemma-4-e2b-1',
  file: 'gemma-4-e2b-1.gguf',
  size: 1_733_275_680,
  sha256: 'b47cdde9251e296c746f6747ebd124f4af5c4ddb9aad93173655d072c52c11f8',
};

/** The size of each piece but the last. */
export const PIECE = 8 * 1024 * 1024;
