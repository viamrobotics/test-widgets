import type * as SDK from '@viamrobotics/sdk'

export type Client =
	| typeof SDK.ArmClient
	| typeof SDK.BaseClient
	| typeof SDK.GantryClient
	| typeof SDK.GripperClient
	| typeof SDK.MotorClient
	| typeof SDK.ServoClient

export type Resource = SDK.Arm | SDK.Base | SDK.Gantry | SDK.Gripper | SDK.Motor | SDK.Servo
