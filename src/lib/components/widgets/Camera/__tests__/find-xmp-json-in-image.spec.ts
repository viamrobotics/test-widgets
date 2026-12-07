import { describe, expect, it } from 'vitest'

import { findXmpJsonInImageBytes } from '../find-xmp-json-in-image'
import { buildJpegWithXmp, buildPngWithXmp, equirectangularXmp } from './fixtures/jpeg-with-xmp'

describe('findXmpJsonInImageBytes', () => {
	it('returns null when the image has no XMP segment', () => {
		const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xd9])

		expect(findXmpJsonInImageBytes(jpeg)).toBeNull()
	})

	it('parses a viam attribute from a JPEG XMP packet', () => {
		const xmpJson = findXmpJsonInImageBytes(buildJpegWithXmp(equirectangularXmp), 'image/jpeg')

		expect(xmpJson).toMatchObject({ 'viam:equirectangular': 'true' })
	})

	it('drops rdf:about from the parsed XMP', () => {
		const xmpJson = findXmpJsonInImageBytes(buildJpegWithXmp(equirectangularXmp), 'image/jpeg')

		expect(xmpJson).not.toHaveProperty('rdf:about')
	})

	it('parses GPano child-element fields from a JPEG XMP packet', () => {
		const xmpXml = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/">
  <rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
    <rdf:Description
      rdf:about=""
      xmlns:GPano="http://ns.google.com/photos/1.0/panorama/">
      <GPano:ProjectionType>equirectangular</GPano:ProjectionType>
      <GPano:FullPanoWidthPixels>1920</GPano:FullPanoWidthPixels>
      <GPano:FullPanoHeightPixels>645</GPano:FullPanoHeightPixels>
      <GPano:CroppedAreaImageWidthPixels>1920</GPano:CroppedAreaImageWidthPixels>
      <GPano:CroppedAreaImageHeightPixels>190</GPano:CroppedAreaImageHeightPixels>
      <GPano:CroppedAreaLeftPixels>0</GPano:CroppedAreaLeftPixels>
      <GPano:CroppedAreaTopPixels>227</GPano:CroppedAreaTopPixels>
    </rdf:Description>
  </rdf:RDF>
</x:xmpmeta>
<?xpacket end="w"?>`

		const jpeg = buildJpegWithXmp(xmpXml)
		const xmpJson = findXmpJsonInImageBytes(jpeg, 'image/jpeg')

		expect(xmpJson).toMatchObject({
			'GPano:ProjectionType': 'equirectangular',
			'GPano:FullPanoWidthPixels': '1920',
			'GPano:FullPanoHeightPixels': '645',
			'GPano:CroppedAreaImageWidthPixels': '1920',
			'GPano:CroppedAreaImageHeightPixels': '190',
			'GPano:CroppedAreaLeftPixels': '0',
			'GPano:CroppedAreaTopPixels': '227',
		})
	})

	it('parses a viam attribute from a PNG iTXt chunk after its header chunk', () => {
		const png = buildPngWithXmp(equirectangularXmp)

		expect(findXmpJsonInImageBytes(png, 'image/png')).toMatchObject({
			'viam:equirectangular': 'true',
		})
	})

	it('returns null for a PNG iTXt chunk under another keyword', () => {
		const png = buildPngWithXmp(equirectangularXmp, 'Comment')

		expect(findXmpJsonInImageBytes(png, 'image/png')).toBeNull()
	})

	it('returns null for PNG bytes that lack the PNG signature', () => {
		const png = buildPngWithXmp(equirectangularXmp)

		expect(findXmpJsonInImageBytes(png.subarray(1), 'image/png')).toBeNull()
	})

	it('returns null when the XMP is not well-formed XML', () => {
		const jpeg = buildJpegWithXmp('<x:xmpmeta><rdf:RDF></x:xmpmeta>')

		expect(findXmpJsonInImageBytes(jpeg, 'image/jpeg')).toBeNull()
	})

	it('skips an APP1 segment that is not XMP and reads the one after it', () => {
		const exifSegment = [0xff, 0xe1, 0x00, 0x08, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00]
		const xmpJpeg = buildJpegWithXmp(equirectangularXmp)
		const jpeg = new Uint8Array([0xff, 0xd8, ...exifSegment, ...xmpJpeg.subarray(2)])

		expect(findXmpJsonInImageBytes(jpeg, 'image/jpeg')).toMatchObject({
			'viam:equirectangular': 'true',
		})
	})

	it('stops reading at a segment whose length runs past the end of the image', () => {
		const truncatedSegment = [0xff, 0xe0, 0xff, 0xff]
		const xmpJpeg = buildJpegWithXmp(equirectangularXmp)
		const jpeg = new Uint8Array([0xff, 0xd8, ...truncatedSegment, ...xmpJpeg.subarray(2)])

		expect(findXmpJsonInImageBytes(jpeg, 'image/jpeg')).toBeNull()
	})

	it('returns null for an XMP document with no attributes or text', () => {
		const jpeg = buildJpegWithXmp('<root/>')

		expect(findXmpJsonInImageBytes(jpeg, 'image/jpeg')).toBeNull()
	})
})
