/**
 * Wraps a local stream in the event a peer connection raises when a remote track arrives, which is
 * how the SDK's `StreamClient` receives a camera's video.
 *
 * @param stream A stream with one video track.
 * @throws When the stream has no video track.
 */
export function createTrackEvent(stream: MediaStream): RTCTrackEvent {
	const [track] = stream.getVideoTracks()
	if (track === undefined) {
		throw new Error('The demo stream has no video track')
	}
	// The event's constructor requires a receiver, which only a peer connection makes. This one never connects.
	const connection = new RTCPeerConnection()
	const transceiver = connection.addTransceiver(track.kind)
	connection.close()
	return new RTCTrackEvent('track', {
		receiver: transceiver.receiver,
		transceiver,
		track,
		streams: [stream],
	})
}
