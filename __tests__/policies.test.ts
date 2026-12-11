import { POLICIES, POLICY_NAMES, spans } from '@/cloudflare-worker/src/policies';

describe('policy text', () => {
  test('splits bold and links', () => {
    expect(spans('Read the **rules** or [terms](/terms) now.')).toEqual([
      { text: 'Read the ' },
      { text: 'rules', bold: true },
      { text: ' or ' },
      { text: 'terms', href: '/terms' },
      { text: ' now.' },
    ]);
  });

  test('plain text stays whole', () => {
    expect(spans('Nothing special.')).toEqual([{ text: 'Nothing special.' }]);
  });

  test('every link goes to another policy or a full web address', () => {
    for (const name of POLICY_NAMES) {
      const lines = POLICIES[name].blocks.flatMap((block) => ('ul' in block ? block.ul : ['p' in block ? block.p : block.h2]));
      for (const { href } of lines.flatMap(spans)) {
        if (href) expect(href).toMatch(/^(\/(privacy|rules|terms)|https:\/\/\S+)$/);
      }
      // No markup is left unparsed.
      expect(lines.flatMap(spans).some(({ text }) => /\*\*|\]\(/.test(text))).toBe(false);
    }
  });
});
