/**
 * The `PoseEditor` width in px from which each axes row sits on one line. Below it the axes stack
 * one a row. Four orientation fields in radians, with every reset button as wide as the longest live
 * value, set it. They need 773 px, and the rest is room for wider glyphs on other platforms, so a shorter
 * row such as one without reset buttons fits too. `PoseEditor.svelte` writes it as the container class `@min-[51rem]`.
 */
export const POSE_AXES_ROW_PX = 816

/**
 * The `PoseEditor` width in px from which Position and Orientation sit in two columns, each one
 * `POSE_AXES_ROW_PX` wide with an 8 px gap between them. `PoseEditor.svelte` writes it as the container class `@min-[102.5rem]`.
 */
export const POSE_TWO_COLUMN_PX = 1640
