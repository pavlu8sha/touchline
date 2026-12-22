/** Encodes at once. toBlob waits for an idle moment and Chrome sometimes never calls back. */
export function png(canvas: HTMLCanvasElement) {
  const text = atob(canvas.toDataURL("image/png").split(",")[1]);
  if (!text) throw Error("png");
  return new Blob([Uint8Array.from(text, (c) => c.charCodeAt(0))], {
    type: "image/png",
  });
}
