/**
 * A save as text that a player can copy, or keep as a file. It is packed, so it is
 * about a quarter as long. Only the format is decided here, and not what is in a save.
 */

/** Says how the rest is packed, so that another way can come later and old texts still open. */
const PACKED = 'ALPHADESK1:'

export async function packSave(json: string): Promise<string> {
  const bytes = await pipe(new TextEncoder().encode(json), new CompressionStream('gzip'))
  let binary = ''
  // One call cannot take all bytes at once.
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return PACKED + btoa(binary)
}

/**
 * Turns the text back into what `parseSave` reads. Plain saves, such as files from before
 * there was a packed format, pass unchanged. Null when a part of the text is missing.
 */
export async function unpackSave(text: string): Promise<string | null> {
  // Mail and chat programs like to add line breaks and spaces.
  const packed = text.replace(/\s/g, '')
  if (!packed.startsWith(PACKED)) return text
  try {
    const binary = atob(packed.slice(PACKED.length))
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    return new TextDecoder().decode(await pipe(bytes, new DecompressionStream('gzip')))
  } catch {
    return null
  }
}

async function pipe(bytes: Uint8Array<ArrayBuffer>, through: CompressionStream | DecompressionStream) {
  const stream = new Blob([bytes]).stream().pipeThrough(through)
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
