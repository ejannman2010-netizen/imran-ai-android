export async function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = reader.result;
      if (typeof result === 'string') {
        const commaIdx = result.indexOf(',');
        resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
      } else {
        reject(new Error('Gagal membaca fail audio.'));
      }
    };
    reader.onerror = () => reject(new Error('Gagal memproses fail audio.'));
    reader.readAsDataURL(blob);
  });
}

export async function fileToAttachment(file: File): Promise<{
  id: string;
  name: string;
  mimeType: string;
  data: string;
  kind: 'image' | 'audio' | 'document' | 'text';
  previewUrl?: string;
  sizeBytes: number;
}> {
  const id = `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const mime = file.type || 'application/octet-stream';
  const ext = file.name.split('.').pop()?.toLowerCase() || '';

  const textExts = new Set([
    'txt', 'md', 'csv', 'json', 'ts', 'tsx', 'js', 'jsx', 'kt', 'java',
    'py', 'html', 'css', 'xml', 'yaml', 'yml', 'sql', 'sh', 'log',
  ]);

  if (mime.startsWith('text/') || textExts.has(ext)) {
    const text = await file.text();
    return {
      id,
      name: file.name,
      mimeType: mime || 'text/plain',
      data: text,
      kind: 'text',
      sizeBytes: file.size,
    };
  }

  const base64 = await blobToBase64(file);

  if (mime.startsWith('image/')) {
    return {
      id,
      name: file.name,
      mimeType: mime,
      data: base64,
      kind: 'image',
      previewUrl: URL.createObjectURL(file),
      sizeBytes: file.size,
    };
  }

  if (mime.startsWith('audio/')) {
    return {
      id,
      name: file.name,
      mimeType: mime,
      data: base64,
      kind: 'audio',
      sizeBytes: file.size,
    };
  }

  return {
    id,
    name: file.name,
    mimeType: mime === 'application/octet-stream' && ext === 'pdf' ? 'application/pdf' : mime,
    data: base64,
    kind: 'document',
    sizeBytes: file.size,
  };
}
