// Minimal image-only PDF writer. Canvas renders Unicode text using system fonts,
// and each A4 page is embedded as a JPEG. No external runtime or network calls.
export function imagePDF(images) {
  if (!images.length) throw new Error('No pages to export.');
  const encoder = new TextEncoder();
  const parts = [], offsets = [0];
  let length = 0;
  const write = value => {
    const bytes = typeof value === 'string' ? encoder.encode(value) : value;
    parts.push(bytes); length += bytes.byteLength;
  };
  const object = (id, content, stream) => {
    offsets[id] = length;
    write(`${id} 0 obj\n${content}`);
    if (stream) { write('\nstream\n'); write(stream); write('\nendstream'); }
    write('\nendobj\n');
  };
  write('%PDF-1.4\n');
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${images.length} /Kids [${images.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}] >>`);
  images.forEach(({ bytes, width, height }, i) => {
    const page = 3 + i * 3, image = page + 1, content = page + 2;
    object(page, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 ${image} 0 R >> >> /Contents ${content} 0 R >>`);
    object(image, `<< /Type /XObject /Subtype /Image /Width ${width} /Height ${height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${bytes.byteLength} >>`, bytes);
    const commands = encoder.encode('q 595.28 0 0 841.89 0 0 cm /Im0 Do Q');
    object(content, `<< /Length ${commands.length} >>`, commands);
  });
  const xref = length;
  write(`xref\n0 ${offsets.length}\n0000000000 65535 f \n`);
  for (const offset of offsets.slice(1)) write(`${String(offset).padStart(10, '0')} 00000 n \n`);
  write(`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
