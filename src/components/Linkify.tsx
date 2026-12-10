import { splitLinks } from '../lib/linkify';

const LINK_CLASS =
  'kb-focus rounded-[3px] text-kb-accent underline decoration-[var(--kb-accent-soft)] underline-offset-2 hover:decoration-current';

/**
 * Plain text with URLs as links. Used where journal text and card details are
 * read but not edited, so a link pasted into a note is clickable.
 */
export default function Linkify({ text }: { text: string }) {
  const parts = splitLinks(text);
  if (!parts.some((p) => p.href)) return <>{text}</>;
  return (
    <>
      {parts.map((part, i) =>
        part.href ? (
          <a
            key={i}
            href={part.href}
            target="_blank"
            rel="noreferrer noopener"
            className={LINK_CLASS}
            data-testid="linkify-link"
            // Journal rows are click targets too; opening the link must not
            // also open the card behind it.
            onClick={(e) => e.stopPropagation()}
          >
            {part.text}
          </a>
        ) : (
          <span key={i}>{part.text}</span>
        ),
      )}
    </>
  );
}
