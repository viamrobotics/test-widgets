/** A JPEG that holds only an APP1 segment with `xmpXml`, which is all the XMP reader looks for. */
export const buildJpegWithXmp = (xmpXml: string): Uint8Array => {
	const identifier = new TextEncoder().encode('http://ns.adobe.com/xap/1.0/\0')
	const xmpBytes = new TextEncoder().encode(xmpXml)
	const app1Length = 2 + identifier.length + xmpBytes.length
	const app1Segment = new Uint8Array(2 + app1Length)

	app1Segment[0] = 0xff
	app1Segment[1] = 0xe1
	app1Segment[2] = (app1Length >> 8) & 0xff
	app1Segment[3] = app1Length & 0xff
	app1Segment.set(identifier, 4)
	app1Segment.set(xmpBytes, 4 + identifier.length)

	return new Uint8Array([0xff, 0xd8, ...app1Segment, 0xff, 0xd9])
}

const xmpPacket = (description: string) => `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    ${description}
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`

/** XMP for a full sphere, which the camera offers as "Display as 360°". */
export const EQUIRECTANGULAR_XMP = xmpPacket(`<rdf:Description
      rdf:about=""
      xmlns:viam="https://www.viam.com/"
      viam:equirectangular="true"
    />`)

/** XMP for a cropped band of a sphere, which the camera offers as "Display as panorama". */
export const GPANO_XMP = xmpPacket(`<rdf:Description
      rdf:about=""
      xmlns:GPano="http://ns.google.com/photos/1.0/panorama/">
      <GPano:ProjectionType>equirectangular</GPano:ProjectionType>
      <GPano:FullPanoWidthPixels>1920</GPano:FullPanoWidthPixels>
      <GPano:FullPanoHeightPixels>645</GPano:FullPanoHeightPixels>
      <GPano:CroppedAreaImageWidthPixels>1920</GPano:CroppedAreaImageWidthPixels>
      <GPano:CroppedAreaImageHeightPixels>190</GPano:CroppedAreaImageHeightPixels>
      <GPano:CroppedAreaLeftPixels>0</GPano:CroppedAreaLeftPixels>
      <GPano:CroppedAreaTopPixels>227</GPano:CroppedAreaTopPixels>
    </rdf:Description>`)

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

const pngChunk = (type: string, data: Uint8Array): Uint8Array => {
	const chunk = new Uint8Array(12 + data.length)
	new DataView(chunk.buffer).setUint32(0, data.length, false)
	chunk.set(new TextEncoder().encode(type), 4)
	chunk.set(data, 8)
	return chunk
}

/** A PNG with a header chunk, then an `iTXt` chunk under `keyword` that holds `xmpXml`. */
export const buildPngWithXmp = (xmpXml: string, keyword = 'XML:com.adobe.xmp'): Uint8Array => {
	const encoder = new TextEncoder()
	const keywordBytes = encoder.encode(keyword)
	const xmpBytes = encoder.encode(xmpXml)
	const itxt = new Uint8Array(keywordBytes.length + 5 + xmpBytes.length)
	itxt.set(keywordBytes, 0)
	itxt.set(xmpBytes, keywordBytes.length + 5)

	return new Uint8Array([
		...PNG_SIGNATURE,
		...pngChunk('IHDR', new Uint8Array(13)),
		...pngChunk('iTXt', itxt),
		...pngChunk('IEND', new Uint8Array(0)),
	])
}
