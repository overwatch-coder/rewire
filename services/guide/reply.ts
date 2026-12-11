/** Anything that could pass for a helpline or a website: the model made it up. */
const CONTACT = /(https?:|www\.|\b[a-z0-9-]+\.(com|org|net|gov|co)\b|\+?\d[\d\s().-]{6,}\d|\b(988|911|999|112|116 ?123)\b)/i;

/** The reply, tidied and ready to show. Null when it is not fit to be shown. */
export function tidyReply(raw: string): string | null {
  const text = raw
    .replace(/<\|?[^>]*\|?>/g, '')
    .replace(/\*\*|__|^#+ /gm, '')
    .replace(/^\s*(reply|they wrote|task|reflect)\s*:\s*/i, '')
    .replace(/^["“]([\s\S]*)["”]$/, '$1')
    .replace(/\s*\n\s*/g, ' ')
    .replace(/\s*—\s*/g, ', ')
    .trim();
  if (text.length < 8 || text.length > 900 || CONTACT.test(text)) return null;
  return finishSentence(text);
}

/** Drops a half-written last sentence, left when a reply hits its length limit. */
function finishSentence(text: string): string {
  if (/[.!?…。؟！？"”')]$/.test(text)) return text;
  const end = Math.max(...['.', '!', '?', '…', '。', '؟'].map((mark) => text.lastIndexOf(mark)));
  return end > 40 ? text.slice(0, end + 1) : text;
}
