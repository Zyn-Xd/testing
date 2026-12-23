/** Makes a photo small enough for the web before it is uploaded. */
export async function shrink(file: File, width: number, quality: number): Promise<Blob> {
  const image = await createImageBitmap(file).catch(() => {
    throw new Error("That file couldn’t be opened. Try a JPG or PNG.");
  });
  const scale = Math.min(1, width / image.width, (width * 2) / image.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const pen = canvas.getContext("2d");
  if (!pen) throw new Error("This browser can’t resize photos.");
  pen.fillStyle = "#fff"; // Shows behind see-through images.
  pen.fillRect(0, 0, canvas.width, canvas.height);
  pen.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  const make = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
  const webp = await make("image/webp");
  // Some browsers can't write WebP and quietly return a PNG.
  const result = webp?.type === "image/webp" ? webp : await make("image/jpeg");
  if (!result) throw new Error("That photo couldn’t be resized. Try another one.");
  return result;
}
