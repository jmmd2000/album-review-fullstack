import { describe, it, expect } from "vitest";

import { findLinkedAlbumIDs, parseReviewContent } from "./parseReviewContent";

import type { FormattedToken } from "./parseReviewContent";

const ALBUM_ID = "3mH6qwIy9crq0I9YQbOuDf";

/** Each piece of text the parser gives, after the marks it sits in from the outside in, such as "italic > album > Blonde". */
function describeText(tokens: FormattedToken[], marks: string[] = []): string[] {
  return tokens.flatMap(token => {
    if (token.type === "text") return [[...marks, token.content].join(" > ")];
    return describeText(token.children, [...marks, token.type]);
  });
}

describe("parseReviewContent", () => {
  it("returns an empty array for empty input", () => {
    expect(parseReviewContent("")).toEqual([]);
  });

  it("returns plain text as a single text token", () => {
    expect(parseReviewContent("just a normal sentence")).toEqual([{ type: "text", content: "just a normal sentence" }]);
  });

  it("parses bold text", () => {
    expect(parseReviewContent("**loud**")).toEqual([{ type: "bold", content: "loud", children: [{ type: "text", content: "loud" }] }]);
  });

  it("parses italic text", () => {
    expect(parseReviewContent("*slanted*")).toEqual([{ type: "italic", content: "slanted", children: [{ type: "text", content: "slanted" }] }]);
  });

  it("parses underlined text", () => {
    expect(parseReviewContent("__underneath__")).toEqual([{ type: "underline", content: "underneath", children: [{ type: "text", content: "underneath" }] }]);
  });

  it("parses coloured text and keeps the hex value", () => {
    expect(parseReviewContent("{color:#fb2c36}warm red{color}")).toEqual([{ type: "colored", content: "warm red", children: [{ type: "text", content: "warm red" }], color: "#fb2c36" }]);
  });

  it("keeps the plain text around a token", () => {
    expect(parseReviewContent("before **bold** after")).toEqual([
      { type: "text", content: "before " },
      { type: "bold", content: "bold", children: [{ type: "text", content: "bold" }] },
      { type: "text", content: " after" },
    ]);
  });

  it("parses a mix of every token type in order", () => {
    expect(parseReviewContent("**a** and *b* and __c__ and {color:#ff0000}d{color}")).toEqual([
      { type: "bold", content: "a", children: [{ type: "text", content: "a" }] },
      { type: "text", content: " and " },
      { type: "italic", content: "b", children: [{ type: "text", content: "b" }] },
      { type: "text", content: " and " },
      { type: "underline", content: "c", children: [{ type: "text", content: "c" }] },
      { type: "text", content: " and " },
      { type: "colored", content: "d", children: [{ type: "text", content: "d" }], color: "#ff0000" },
    ]);
  });

  it("leaves unterminated markers as plain text", () => {
    expect(parseReviewContent("**not closed")).toEqual([{ type: "text", content: "**not closed" }]);
  });

  it("rejects colour values that are not six hex digits", () => {
    expect(parseReviewContent("{color:#f00}short{color}")).toEqual([{ type: "text", content: "{color:#f00}short{color}" }]);
  });

  it("parses an album link", () => {
    expect(parseReviewContent("better than {album:3mH6qwIy9crq0I9YQbOuDf}Blonde{album} by a mile")).toEqual([
      { type: "text", content: "better than " },
      { type: "album", content: "Blonde", children: [{ type: "text", content: "Blonde" }], spotifyID: "3mH6qwIy9crq0I9YQbOuDf" },
      { type: "text", content: " by a mile" },
    ]);
  });

  it("leaves an album link with an ID that isn't a Spotify ID as plain text", () => {
    expect(parseReviewContent("{album:not-an-id}Blonde{album}")).toEqual([{ type: "text", content: "{album:not-an-id}Blonde{album}" }]);
  });
});

describe("parseReviewContent with marks inside marks", () => {
  it.each([
    ["***both***", ["bold > italic > both"]],
    ["**loud *and slanted***", ["bold > loud ", "bold > italic > and slanted"]],
    ["***slanted* and loud**", ["bold > italic > slanted", "bold >  and loud"]],
    ["*slanted **and loud***", ["italic > slanted ", "italic > bold > and loud"]],
    ["***loud** and slanted*", ["italic > bold > loud", "italic >  and slanted"]],
    ["***one** and **two***", ["italic > bold > one", "italic >  and ", "italic > bold > two"]],
    ["__under *slanted*__", ["underline > under ", "underline > italic > slanted"]],
    ["{color:#ff0000}red {color:#00ff00}green{color} red{color}", ["colored > red ", "colored > colored > green", "colored >  red"]],
    [`*as good as {album:${ALBUM_ID}}Blonde{album}*`, ["italic > as good as ", "italic > album > Blonde"]],
    [`{album:${ALBUM_ID}}the *whole* thing{album}`, ["album > the ", "album > italic > whole", "album >  thing"]],
  ])("reads %s", (text, expected) => {
    expect(describeText(parseReviewContent(text))).toEqual(expected);
  });

  it("keeps an asterisk in an album's name out of the marks around the link", () => {
    expect(describeText(parseReviewContent(`*Not {album:${ALBUM_ID}}F*CK LOVE{album} again*`))).toEqual(["italic > Not ", "italic > album > F*CK LOVE", "italic >  again"]);
  });

  it("never puts a link inside a link", () => {
    const text = `{album:${ALBUM_ID}}one {album:${ALBUM_ID}}two{album} three{album}`;
    expect(describeText(parseReviewContent(text))).toEqual([`{album:${ALBUM_ID}}one `, "album > two", " three{album}"]);
  });
});

describe("parseReviewContent with text that only looks like marks", () => {
  it.each(["5* hotel", "2 * 3", "snake_case and __half", "{color:#ff0000}never closed", `{album:${ALBUM_ID}}never closed`, "{color}", "****", "____"])("shows %s as typed", text => {
    expect(parseReviewContent(text)).toEqual([{ type: "text", content: text }]);
  });

  it("leaves a lone asterisk before a bold word alone", () => {
    expect(describeText(parseReviewContent("A note* and a **loud** word"))).toEqual(["A note* and a ", "bold > loud", " word"]);
  });
});

describe("parseReviewContent on made-up reviews", () => {
  /** Gives the same numbers on every run, so a failure can be repeated. */
  function seededRandom(seed: number) {
    let state = seed;
    return (limit: number) => {
      state = (state * 48271) % 2147483647;
      return state % limit;
    };
  }

  const wrappers: Record<string, (inside: string) => string> = {
    bold: inside => `**${inside}**`,
    italic: inside => `*${inside}*`,
    underline: inside => `__${inside}__`,
    colored: inside => `{color:#fb2c36}${inside}{color}`,
    album: inside => `{album:${ALBUM_ID}}${inside}{album}`,
  };

  it("gives every word the marks it was written in", () => {
    const random = seededRandom(1);

    for (let run = 0; run < 2000; run++) {
      const expected: string[] = [];

      /** Writes one to three pieces, each a word or a mark that isn't already around them, and notes each word's marks. */
      const write = (marksAround: string[]): string => {
        const pieces = Array.from({ length: 1 + random(3) }, () => {
          const unusedMarks = Object.keys(wrappers).filter(mark => !marksAround.includes(mark));
          if (unusedMarks.length === 0 || random(2) === 0) {
            const word = `word${expected.length}`;
            expected.push(`${word}: ${[...marksAround].sort().join(" ")}`);
            return word;
          }
          const mark = unusedMarks[random(unusedMarks.length)];
          return wrappers[mark](write([...marksAround, mark]));
        });
        return pieces.join(" ");
      };
      const text = write([]);

      const found = describeText(parseReviewContent(text)).flatMap(piece => {
        const marks = piece.split(" > ");
        const words = marks.pop()?.match(/\w+/g) ?? [];
        return words.map(word => `${word}: ${marks.sort().join(" ")}`);
      });
      expect(found, text).toEqual(expected);
    }
  });

  it("never loses or reorders text, whatever mix of codes it holds", () => {
    const random = seededRandom(2);
    const pieces = ["*", "**", "__", "_", "{color:#fb2c36}", "{color}", `{album:${ALBUM_ID}}`, "{album}", "{", "}", "\n", " ", "<b>", "word"];
    const withoutCodes = (text: string) => text.replace(/\{(color|album)[^}]*\}|[*_]/g, "");

    for (let run = 0; run < 5000; run++) {
      const text = Array.from({ length: 1 + random(12) }, () => pieces[random(pieces.length)]).join("");
      const shown = parseReviewContent(text)
        .map(token => token.content)
        .join("");
      expect(withoutCodes(shown), text).toBe(withoutCodes(text));
    }
  });
});

describe("findLinkedAlbumIDs", () => {
  it("finds a link inside other marks", () => {
    expect(findLinkedAlbumIDs(`**loud *and {album:${ALBUM_ID}}Blonde{album}***`)).toEqual([ALBUM_ID]);
  });

  it("gives each linked album once, in order, and ignores other marks", () => {
    const text =
      "{album:3mH6qwIy9crq0I9YQbOuDf}Blonde{album}, {color:#fb2c36}a quote{color}, {album:392p3shh2jkxUxY2VHvlH8}Channel Orange{album} and {album:3mH6qwIy9crq0I9YQbOuDf}Blonde{album} again";
    expect(findLinkedAlbumIDs(text)).toEqual(["3mH6qwIy9crq0I9YQbOuDf", "392p3shh2jkxUxY2VHvlH8"]);
  });
});
