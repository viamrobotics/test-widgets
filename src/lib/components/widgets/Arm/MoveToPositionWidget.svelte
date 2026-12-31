<!--
@component
Edits an end effector pose and moves the arm to it. By default the move goes through the motion service's `move`, which plans around obstacles and reads the pose with `getPose`. That needs a motion service and an arm in the frame system. A toggle switches to a direct `moveToPosition` on the arm, which plans nothing and ignores obstacles. The direct mode needs an arm that supports Cartesian commands, and when it does not, the widget stays on the motion service. When more than one motion service exists, a picker chooses which one moves the arm. It is in the motion group, so while one move is in flight the other members are disabled and a press is dropped, never queued. A move from any member of the group locks the editor. Move arm is held back while the last position read failed, because an unedited field would send an old position. The text beside Move arm says how far the move takes the end of the arm from where it is now, and how far it turns. A caution under it says when the arm could swing widely, meaning a joint could turn more than 90 degrees, or when the pose could be out of reach. It is an estimate from the arm's kinematics, so the arm can move differently. It needs `viam-server` v1.14.0 or later, and an arm with a kinematic model. It never holds the move back.
-->
<script lang="ts">
	import MoveToPositionControl from './MoveToPositionControl.svelte'

	interface Props {
		partID: string
		resourceName: string
	}

	const { partID, resourceName }: Props = $props()
</script>

<MoveToPositionControl
	{partID}
	{resourceName}
/>
