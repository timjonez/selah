import React from 'react';
import { StyleProp, Text, TextStyle } from 'react-native';
import { COLORS, FONTS } from '../theme/tokens';

interface KjvTextProps {
  rawText: string;
  style?: StyleProp<TextStyle>;
  italicStyle?: StyleProp<TextStyle>;
  superscriptionStyle?: StyleProp<TextStyle>;
  highlightRanges?: Array<[number, number]>;
  highlightColor?: string;
  hideSuperscription?: boolean;
  numberOfLines?: number;
}

/**
 * Renders KJV text with authentic classical typography:
 * - <<Psalm superscriptions>> in small muted caps
 * - [translator-supplied words] in delicate serif italics
 * - optional Strong's character highlight ranges illuminated in antique gold
 */
export const KjvText: React.FC<KjvTextProps> = ({
  rawText,
  style,
  italicStyle,
  superscriptionStyle,
  highlightRanges,
  highlightColor = COLORS.goldBright,
  hideSuperscription = false,
  numberOfLines,
}) => {
  // If we have exact character highlight ranges (e.g. Word Spotlight anchors),
  // render segments preserving exact offsets from rawText.
  if (highlightRanges && highlightRanges.length > 0) {
    const cleanChunk = (s: string) =>
      s
        .replace(/<<[^>]+>>\s*/g, '')
        .replace(/\s*\{[^}]+\}/g, '')
        .replace(/\[|\]/g, '');

    const sorted = [...highlightRanges].sort((a, b) => a[0] - b[0]);
    const nodes: React.ReactNode[] = [];
    let cursor = 0;

    sorted.forEach(([start, end], idx) => {
      if (start > cursor) {
        const before = cleanChunk(rawText.slice(cursor, start));
        if (before) {
          nodes.push(<Text key={`pre-${idx}`}>{before}</Text>);
        }
      }
      const rawSlice = cleanChunk(rawText.slice(start, end));
      // Separate leading/trailing punctuation so only the actual word glows
      const m = rawSlice.match(/^([\s.,;:!?—-]*)(.+?)([\s.,;:!?—-]*)$/);
      if (m) {
        const [, lead, word, trail] = m;
        if (lead) nodes.push(<Text key={`lead-${idx}`}>{lead}</Text>);
        if (word) {
          nodes.push(
            <Text
              key={`hi-${idx}`}
              style={{
                color: highlightColor,
                fontFamily: FONTS.serifSemi,
                backgroundColor: 'rgba(214, 174, 94, 0.16)',
              }}
            >
              {word}
            </Text>,
          );
        }
        if (trail) nodes.push(<Text key={`trail-${idx}`}>{trail}</Text>);
      } else if (rawSlice) {
        nodes.push(<Text key={`hi-${idx}`}>{rawSlice}</Text>);
      }
      cursor = Math.max(cursor, end);
    });

    if (cursor < rawText.length) {
      const tail = cleanChunk(rawText.slice(cursor));
      if (tail) {
        nodes.push(<Text key="tail">{tail}</Text>);
      }
    }

    return (
      <Text style={style} numberOfLines={numberOfLines}>
        {nodes}
      </Text>
    );
  }

  let superscription = '';
  let body = rawText.replace(/\s*\{[^}]+\}/g, '');
  const supMatch = body.match(/^<<([^>]+)>>\s*/);
  if (supMatch) {
    superscription = supMatch[1].trim();
    body = body.slice(supMatch[0].length);
  }

  // Split [italicized] KJV supplied words
  const tokens = body.split(/(\[[^\]]+\])/g);

  return (
    <Text style={style} numberOfLines={numberOfLines}>
      {!hideSuperscription && superscription ? (
        <Text
          style={[
            {
              fontFamily: FONTS.sansMedium,
              fontSize: 11,
              letterSpacing: 1.2,
              color: COLORS.gold,
              textTransform: 'uppercase',
            },
            superscriptionStyle,
          ]}
        >
          {superscription}
          {'\n'}
        </Text>
      ) : null}
      {tokens.map((tok, i) => {
        if (tok.startsWith('[') && tok.endsWith(']')) {
          return (
            <Text
              key={i}
              style={[
                { fontFamily: FONTS.serifItalic, opacity: 0.9 },
                italicStyle,
              ]}
            >
              {tok.slice(1, -1)}
            </Text>
          );
        }
        return <Text key={i}>{tok}</Text>;
      })}
    </Text>
  );
};
