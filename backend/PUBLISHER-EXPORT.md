# Publisher Word export

The book export endpoint applies the publisher layout to a copy of the source
DOCX after inserting saved chunk edits. It does not rewrite the uploaded file
or accept pending editorial suggestions.

Set `PublisherExport__Language` to `fa` or `ar` and
`PublisherExport__Trim` to `raqei` or `vaziri` to configure the export
profile for an installation. Without overrides the exporter reads the document
default language and page size; the fallback is Persian, raqei. Publisher export
changes fonts, font sizes and paragraph/page layout even for unedited text; it
is not a formatting-preserving export mode. Existing bold, italic and color
are tested for ordinary body runs, but users should review the result.

Paragraph roles come from Word style names or identifiers. For special
paragraphs, use `QuranVerse`, `Formula`, `Arabic`, `Quote`, `PartNumber`,
`PartTitle`, `ChapterNumber`, `ChapterTitle`, or `References`; Word's
`Heading1` through `Heading3` also work. An explicitly styled chapter number
can start a new section. Generic headings do not create section breaks.

Existing footnote references, media, charts, fields and numbering are retained.
Footnote hanging indentation, identifying book titles within references,
classifying illustrations, and checking their print quality require review.
The publisher fonts must be available in the environment used to open the DOCX
for the specified typography to render.
