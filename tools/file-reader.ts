// GLTFExporter reads its own Blob back through the browser's FileReader.
(globalThis as Record<string, unknown>).FileReader ??= class {
  result: ArrayBuffer | null = null;
  onloadend?: () => void;
  readAsArrayBuffer(blob: Blob) {
    void blob.arrayBuffer().then((b) => {
      this.result = b;
      this.onloadend?.();
    });
  }
};

export {};
