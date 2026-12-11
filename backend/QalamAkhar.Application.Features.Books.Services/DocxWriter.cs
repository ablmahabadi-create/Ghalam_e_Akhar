using DocumentFormat.OpenXml.Packaging;
using DocumentFormat.OpenXml.Wordprocessing;
using System;
using System.Collections.Generic;
using System.Linq;

namespace QalamAkhar.Application.Features.Books.Services
{
    /// <summary>
    /// Writer for DOCX documents with Track Changes support
    /// </summary>
    public class DocxWriter : IDisposable
    {
        private readonly WordprocessingDocument _document;
        private readonly MainPart _mainPart;
        private int _paraCount;
        private int _changeId;

        public DocxWriter()
        {
            _document = WordprocessingDocument.Create();
            _mainPart = _document.AddMainPart();
            _mainPart.Document = new Document();
            _changeId = 0;
        }

        /// <summary>
        /// Add a paragraph with normal text
        /// </summary>
        public void AddParagraph(string text)
        {
            var para = new Paragraph();
            var run = new Run(new RunText(text));
            para.Append(run);
            _mainPart.Document.Append(para);
            _paraCount++;
        }

        /// <summary>
        /// Add a paragraph showing deletion (for Track Changes)
        /// </summary>
        public void AddDeletedParagraph(string text)
        {
            _changeId++;
            var para = new Paragraph();
            var run = new Run(new RunText(text));
            run.AppendChild(new RunProperties() { Del = new Del() { Val = text, Id = _changeId } });
            para.Append(run);
            _mainPart.Document.Append(para);
            _paraCount++;
        }

        /// <summary>
        /// Add a paragraph showing insertion (for Track Changes)
        /// </summary>
        public void AddInsertedParagraph(string text, string author = "Editor")
        {
            _changeId++;
            var para = new Paragraph();
            var run = new Run(new RunText(text));
            run.AppendChild(new RunProperties() { Ins = new Ins() { Val = text, Id = _changeId, Author = author, Date = DateTime.Now } });
            para.Append(run);
            _mainPart.Document.Append(para);
            _paraCount++;
        }

        /// <summary>
        /// Add a paragraph with modification tracking
        /// </summary>
        public void AddModifiedParagraph(string original, string modified)
        {
            _changeId++;
            var para = new Paragraph();

            // deletion part
            var delRun = new Run(new RunText(original));
            delRun.AppendChild(new RunProperties() { Del = new Del() { Val = original, Id = _changeId } });
            para.Append(delRun);

            // insertion part
            var insRun = new Run(new RunText(modified));
            insRun.AppendChild(new RunProperties() { Ins = new Ins() { Val = modified, Id = _changeId, Author = "Editor", Date = DateTime.Now } });
            para.Append(insRun);

            _mainPart.Document.Append(para);
            _paraCount++;
        }

        /// <summary>
        /// Get the DOCX bytes
        /// </summary>
        public byte[] GetBytes()
        {
            _document.Save();
            using var ms = new MemoryStream();
            _document.WriteTo(ms);
            _document.Close();
            return ms.ToArray();
        }

        public void Dispose()
        {
            _document?.Dispose();
        }
    }
}