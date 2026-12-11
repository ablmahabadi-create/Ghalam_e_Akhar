namespace QalamAkhar.Application.Features.Books.Services
{
    /// <summary>
    /// Result of paragraph alignment between original and current text
    /// </summary>
    public record ParagraphAlignment
    {
        public ParagraphChangeKind ChangeKind { get; init; }
        public int OriginalIndex { get; init; }
        public int CurrentIndex { get; init; }
        public bool IsIdentical { get; init; }
    }

    /// <summary>
    /// Types of paragraph changes
    /// </summary>
    public enum ParagraphChangeKind
    {
        Same,
        Modified,
        Inserted,
        Deleted,
        Split,
        Merged,
        Reordered
    }

    /// <summary>
    /// Simple paragraph aligner that maps paragraphs from original to current text
    /// </summary>
    public static class ParagraphAligner
    {
        /// <summary>
        /// Align paragraphs between original and current text
        /// </summary>
        /// <param name="original">original paragraph texts</param>
        /// <param name="current">current paragraph texts after editing</param>
        /// <returns>alignment results for each paragraph</returns>
        public static List<ParagraphAlignment> Align(IList<string> original, IList<string> current)
        {
            var result = new List<ParagraphAlignment>();

            if (original == null || current == null)
            {
                return result;
            }

            int m = original.Count;
            int n = current.Count;

            // Handle edge cases
            if (m == 0 && n == 0)
            {
                return result;
            }

            if (m == 0)
            {
                // All current paragraphs are new (inserted)
                for (int i = 0; i < n; i++)
                {
                    result.Add(new ParagraphAlignment
                    {
                        ChangeKind = ParagraphChangeKind.Inserted,
                        OriginalIndex = i,
                        CurrentIndex = i,
                        IsIdentical = false
                    });
                }
                return result;
            }

            if (n == 0)
            {
                // All original paragraphs are deleted
                for (int i = 0; i < m; i++)
                {
                    result.Add(new ParagraphAlignment
                    {
                        ChangeKind = ParagraphChangeKind.Deleted,
                        OriginalIndex = i,
                        CurrentIndex = i,
                        IsIdentical = false
                    });
                }
                return result;
            }

            // Simple alignment: try one-to-one mapping by content matching
            var matchedOriginal = new bool[m];
            var matchedCurrent = new bool[n];

            // First pass: exact match
            for (int i = 0; i < m; i++)
            {
                for (int j = 0; j < n; j++)
                {
                    if (!matchedCurrent[j] && original[i] == current[j])
                    {
                        matchedOriginal[i] = true;
                        matchedCurrent[j] = true;
                        result.Add(new ParagraphAlignment
                        {
                            ChangeKind = ParagraphChangeKind.Same,
                            OriginalIndex = i,
                            CurrentIndex = j,
                            IsIdentical = true
                        });
                        break;
                    }
                }
            }

            // Second pass: remaining original paragraphs are deleted
            for (int i = 0; i < m; i++)
            {
                if (!matchedOriginal[i])
                {
                    result.Add(new ParagraphAlignment
                    {
                        ChangeKind = ParagraphChangeKind.Deleted,
                        OriginalIndex = i,
                        CurrentIndex = i,
                        IsIdentical = false
                    });
                }
            }

            // Third pass: remaining current paragraphs are inserted
            for (int j = 0; j < n; j++)
            {
                if (!matchedCurrent[j])
                {
                    result.Add(new ParagraphAlignment
                    {
                        ChangeKind = ParagraphChangeKind.Inserted,
                        OriginalIndex = j,
                        CurrentIndex = j,
                        IsIdentical = false
                    });
                }
            }

            return result;
        }
    }
}