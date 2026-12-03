export async function readBlobAsText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') {
    return blob.text();
  }
  if (typeof FileReader !== 'undefined') {
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === 'string' ? reader.result : '');
      reader.onerror = () =>
        reject(reader.error ?? new Error('Failed to read file text.'));
      reader.readAsText(blob, 'utf-8');
    });
  }
  return new Response(blob).text();
}

export async function blobToUint8Array(blob: Blob): Promise<Uint8Array<ArrayBuffer>> {
  if (typeof blob.arrayBuffer === 'function') {
    return new Uint8Array(await blob.arrayBuffer());
  }
  if (typeof FileReader !== 'undefined') {
    return new Promise<Uint8Array<ArrayBuffer>>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (reader.result !== null && typeof reader.result !== 'string') {
          resolve(new Uint8Array(reader.result));
          return;
        }
        reject(new Error('Failed to read Blob as ArrayBuffer.'));
      };
      reader.onerror = () =>
        reject(reader.error ?? new Error('Failed to read Blob.'));
      reader.readAsArrayBuffer(blob);
    });
  }
  return new Uint8Array(await new Response(blob).arrayBuffer());
}
