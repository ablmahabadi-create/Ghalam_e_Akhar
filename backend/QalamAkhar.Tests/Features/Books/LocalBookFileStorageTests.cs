using Microsoft.Extensions.FileProviders;
using Microsoft.Extensions.Hosting;
using Microsoft.VisualStudio.TestTools.UnitTesting;
using QalamAkhar.Application.Common.Exceptions;
using QalamAkhar.Infrastructure.Storage;

namespace QalamAkhar.Tests.Features.Books;

[TestClass]
public sealed class LocalBookFileStorageTests
{
    private sealed class TestEnvironment(string root) : IHostEnvironment
    {
        public string EnvironmentName { get; set; } = "Test";
        public string ApplicationName { get; set; } = "Test";
        public string ContentRootPath { get; set; } = root;
        public IFileProvider ContentRootFileProvider { get; set; } = new NullFileProvider();
    }

    private sealed class BrokenStream : Stream
    {
        private bool _read;
        public override bool CanRead => true;
        public override bool CanSeek => false;
        public override bool CanWrite => false;
        public override long Length => throw new NotSupportedException();
        public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }
        public override int Read(byte[] buffer, int offset, int count)
        {
            if (_read) throw new IOException("Simulated interrupted upload");
            _read = true;
            buffer[offset] = 42;
            return 1;
        }
        public override void Flush() => throw new NotSupportedException();
        public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
        public override void SetLength(long value) => throw new NotSupportedException();
        public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    }

    [TestMethod]
    public void Storage_RefusesOverwriteTraversalAndRemovesPartialUploads()
    {
        var root = Path.Combine(Path.GetTempPath(), "qalam-storage-test-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(root);
        try
        {
            var storage = new LocalBookFileStorage(new TestEnvironment(root));
            var bookId = Guid.NewGuid();
            var original = new byte[] { 1, 2, 3 };
            var path = storage.Save(bookId, "book.docx", new MemoryStream(original));
            Assert.ThrowsException<IOException>(() => storage.Save(bookId, "book.docx", new MemoryStream([4, 5])));
            CollectionAssert.AreEqual(original, File.ReadAllBytes(path));

            var other = Path.Combine(root, $"{Guid.NewGuid():D}.docx");
            File.WriteAllText(other, "private");
            Assert.ThrowsException<NotFoundException>(() => storage.Open(other));
            Assert.ThrowsException<NotFoundException>(() => storage.Delete(other));
            Assert.IsTrue(File.Exists(other));

            var partialId = Guid.NewGuid();
            Assert.ThrowsException<IOException>(() => storage.Save(partialId, "book.docx", new BrokenStream()));
            Assert.IsFalse(File.Exists(Path.Combine(root, "App_Data", "books", $"{partialId:D}.docx")));
        }
        finally
        {
            Directory.Delete(root, recursive: true);
        }
    }
}
