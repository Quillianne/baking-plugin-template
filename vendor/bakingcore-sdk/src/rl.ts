// Written by crates/api/tests/typescript.rs. Do not edit.

/**
 * Names one followed game. There is one per connected PC.
 */
export type SourceId = string;

export type Connection = "searching" | "connected";

/**
 * Everything known about one game at a given moment.
 */
export type GameState = { connection: Connection, 
/**
 * `null` in the menus.
 */
match: Match | null, };

export type Match = { 
/**
 * Always present and unique. It is the game's own identifier when there is
 * one, so it stays the same after a reconnection.
 */
key: string, 
/**
 * The game's identifier, only sent for online and LAN matches.
 */
guid: string | null, 
/**
 * Milliseconds since the Unix epoch.
 */
startedAt: number, 
/**
 * The connection was made after the start, so earlier events are unknown.
 */
joinedInProgress: boolean, phase: Phase, paused: boolean, perspective: Perspective, 
/**
 * Shortcut of the player on this computer, once known.
 */
localPlayer: number | null, arena: string, playlist: number | null, clock: Clock, teams: Array<Team>, players: Array<Player>, ball: Ball, 
/**
 * Player followed by the camera.
 */
target: PlayerRef | null, winner: number | null, 
/**
 * Present when watching a replay file, not a goal replay.
 */
savedReplay: SavedReplay | null, 
/**
 * Position in the replay being shown, of either kind.
 */
replayPosition: ReplayPosition | null, };

export type Phase = "waiting" | "countdown" | "playing" | "goal" | "goalReplay" | "ended" | "podium";

/**
 * From where the match is seen, deduced from what the game shows.
 */
export type Perspective = "unknown" | "player" | "spectator";

export type Clock = { seconds: number, overtime: boolean, };

export type Team = { number: number, name: string, score: number, 
/**
 * CSS colour, such as `#1873FF`.
 */
primaryColor: string, secondaryColor: string, };

export type Player = { 
/**
 * Unique within the match. Use it to follow a player.
 */
shortcut: number, 
/**
 * `Platform|Uid|Splitscreen`. Do not rely on it alone to tell players
 * apart within a match, since bots have no account.
 */
id: string, name: string, team: number | null, stats: PlayerStats, loadout: Array<string>, car: Reading<Car>, };

export type PlayerStats = { score: number, goals: number, shots: number, assists: number, saves: number, touches: number, carTouches: number, demos: number, };

/**
 * A value the game may not give, together with the reason.
 *
 * Written `{"value": ...}` or `{"missing": "hidden"}`.
 */
export type Reading<T> = { "value": T } | { "missing": Missing };

export type Missing = "hidden" | "noCar";

export type Car = { 
/**
 * As sent by the game. Captures are consistent with km/h.
 */
speed: number, 
/**
 * From 0 to 100.
 */
boost: number, boosting: boolean, onGround: boolean, onWall: boolean, powersliding: boolean, supersonic: boolean, demolished: boolean, demolishedBy: PlayerRef | null, 
/**
 * Rumble item, as named by the game.
 */
item: string | null, };

export type Ball = { speed: number, 
/**
 * Last team to touch the ball.
 */
team: number | null, };

export type PlayerRef = { shortcut: number, name: string, team: number | null, };

export type SavedReplay = { fileName: string, date: string, };

export type ReplayPosition = { frame: number | null, seconds: number | null, };

/**
 * Something that happened.
 */
export type GameEvent = { 
/**
 * Milliseconds since the Unix epoch.
 */
at: number, 
/**
 * The match it belongs to, see [`Match::key`].
 */
matchKey: string | null, 
/**
 * It was shown in a replay, so it is not happening now.
 */
inReplay: boolean, } & ({ "type": "connected" } | { "type": "disconnected" } | { "type": "matchStarted" } | { "type": "matchLeft", "data": { reason: LeaveReason, } } | { "type": "countdownStarted" } | { "type": "roundStarted" } | { "type": "clockChanged", "data": Clock } | { "type": "paused" } | { "type": "resumed" } | { "type": "matchEnded", "data": { winner: number | null, } } | { "type": "podiumStarted" } | { "type": "goalScored", "data": Goal } | { "type": "goalReplayed", "data": Goal } | { "type": "goalReplayStarted" } | { "type": "goalReplayEnding" } | { "type": "goalReplayEnded" } | { "type": "ballHit", "data": { players: Array<PlayerRef>, speedBefore: number, speedAfter: number, location: Vector3, } } | { "type": "crossbarHit", "data": { ballSpeed: number, impactForce: number, location: Vector3, lastTouch: PlayerRef | null, } } | { "type": "boostPickedUp", "data": { player: PlayerRef | null, amount: number, full: boolean, location: Vector3, } } | { "type": "statEarned", "data": { 
/**
 * Name that does not depend on the game's language.
 */
stat: string, 
/**
 * Name in the game's language.
 */
label: string, player: PlayerRef | null, 
/**
 * The other player involved, such as the one demolished.
 */
other: PlayerRef | null, } } | { "type": "playerJoined", "data": { name: string, id: string, } } | { "type": "playerLeft", "data": { name: string, id: string, } } | { "type": "replayLoaded", "data": SavedReplay });

/**
 * Written `{"type": "goalScored", "data": {...}}`.
 */
export type EventKind = { "type": "connected" } | { "type": "disconnected" } | { "type": "matchStarted" } | { "type": "matchLeft", "data": { reason: LeaveReason, } } | { "type": "countdownStarted" } | { "type": "roundStarted" } | { "type": "clockChanged", "data": Clock } | { "type": "paused" } | { "type": "resumed" } | { "type": "matchEnded", "data": { winner: number | null, } } | { "type": "podiumStarted" } | { "type": "goalScored", "data": Goal } | { "type": "goalReplayed", "data": Goal } | { "type": "goalReplayStarted" } | { "type": "goalReplayEnding" } | { "type": "goalReplayEnded" } | { "type": "ballHit", "data": { players: Array<PlayerRef>, speedBefore: number, speedAfter: number, location: Vector3, } } | { "type": "crossbarHit", "data": { ballSpeed: number, impactForce: number, location: Vector3, lastTouch: PlayerRef | null, } } | { "type": "boostPickedUp", "data": { player: PlayerRef | null, amount: number, full: boolean, location: Vector3, } } | { "type": "statEarned", "data": { 
/**
 * Name that does not depend on the game's language.
 */
stat: string, 
/**
 * Name in the game's language.
 */
label: string, player: PlayerRef | null, 
/**
 * The other player involved, such as the one demolished.
 */
other: PlayerRef | null, } } | { "type": "playerJoined", "data": { name: string, id: string, } } | { "type": "playerLeft", "data": { name: string, id: string, } } | { "type": "replayLoaded", "data": SavedReplay };

export type LeaveReason = "left" | "replaced" | "connectionLost";

export type Goal = { scorer: PlayerRef | null, assister: PlayerRef | null, lastTouch: PlayerRef | null, speed: number, 
/**
 * Length of the round that the goal ended, in seconds.
 */
roundSeconds: number, location: Vector3, };

export type Vector3 = { x: number, y: number, z: number, };

/**
 * What the spectator camera looks at.
 */
export type Focus = string;

/**
 * How the camera is held.
 */
export type CameraView = "Fly" | "SoftAttach" | "HardAttach" | "PlayerView" | "AutoCam" | "Camera_Director";

export type Command = { "Command": "ChangePOV", "Data": { Focus?: Focus | null, Perspective?: CameraView | null, } } | { "Command": "LoadReplay", "Data": { FileName?: string | null, 
/**
 * Only used by the game when there is no file name.
 */
Path?: string | null, } } | { "Command": "SeekReplay", "Data": { 
/**
 * Takes precedence over the time.
 */
Frame?: number | null, TimeSeconds?: number | null, } } | { "Command": "SetGameSpeed", "Data": { Speed: number, } } | { "Command": "SetHUDVisibility", "Data": { bVisible: boolean, } } | { "Command": "SetMatchPaused", "Data": { bPaused: boolean, } };
