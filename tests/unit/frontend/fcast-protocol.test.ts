import { describe, expect, test } from "bun:test"
import {
    ContentType,
    EventMessage,
    EventType,
    GenericMediaMetadata,
    InitialReceiverMessage,
    InitialSenderMessage,
    KeyDownEvent,
    KeyEvent,
    KeyNames,
    KeyUpEvent,
    MediaItem,
    MediaItemChangeEvent,
    MediaItemEndEvent,
    MediaItemEvent,
    MediaItemStartEvent,
    MetadataType,
    OPCODE,
    PlaybackErrorMessage,
    PlaybackState,
    PlaybackUpdateMessage,
    PlaylistContent,
    PlayMessage,
    PlayUpdateMessage,
    SeekMessage,
    SetPlaylistItemMessage,
    SetSpeedMessage,
    SetVolumeMessage,
    SubscribeEventMessage,
    UnsubscribeEventMessage,
    VersionMessage,
    VolumeUpdateMessage
} from "../../../_frontend/src/lib/client/fcast/protocol"

describe("fcast protocol enums", () => {
    test("MetadataType values", () => {
        expect(MetadataType.Generic).toBe(0)
    })

    test("ContentType values", () => {
        expect(ContentType.Playlist).toBe(0)
    })

    test("PlaybackState values", () => {
        expect(PlaybackState.Idle).toBe(0)
        expect(PlaybackState.Playing).toBe(1)
        expect(PlaybackState.Paused).toBe(2)
    })

    test("EventType values", () => {
        expect(EventType.MediaItemStart).toBe(0)
        expect(EventType.MediaItemEnd).toBe(1)
        expect(EventType.MediaItemChange).toBe(2)
        expect(EventType.KeyDown).toBe(3)
        expect(EventType.KeyUp).toBe(4)
    })

    test("KeyNames values", () => {
        expect(KeyNames.Left).toBe("ArrowLeft")
        expect(KeyNames.Right).toBe("ArrowRight")
        expect(KeyNames.Up).toBe("ArrowUp")
        expect(KeyNames.Down).toBe("ArrowDown")
        expect(KeyNames.Ok).toBe("Enter")
    })

    test("OPCODE values match wire protocol numbers", () => {
        expect(OPCODE.None).toBe(0)
        expect(OPCODE.Play).toBe(1)
        expect(OPCODE.Pause).toBe(2)
        expect(OPCODE.Resume).toBe(3)
        expect(OPCODE.Stop).toBe(4)
        expect(OPCODE.Seek).toBe(5)
        expect(OPCODE.PlaybackUpdate).toBe(6)
        expect(OPCODE.VolumeUpdate).toBe(7)
        expect(OPCODE.SetVolume).toBe(8)
        expect(OPCODE.PlaybackError).toBe(9)
        expect(OPCODE.SetSpeed).toBe(10)
        expect(OPCODE.Version).toBe(11)
        expect(OPCODE.Ping).toBe(12)
        expect(OPCODE.Pong).toBe(13)
        expect(OPCODE.Initial).toBe(14)
        expect(OPCODE.PlayUpdate).toBe(15)
        expect(OPCODE.SetPlaylistItem).toBe(16)
        expect(OPCODE.SubscribeEvent).toBe(17)
        expect(OPCODE.UnsubscribeEvent).toBe(18)
        expect(OPCODE.Event).toBe(19)
    })
})

describe("fcast protocol messages", () => {
    test("GenericMediaMetadata defaults and custom values", () => {
        const def = new GenericMediaMetadata()
        expect(def.type).toBe(MetadataType.Generic)
        expect(def.title).toBeNull()
        expect(def.thumbnailUrl).toBeNull()
        expect(def.custom).toBeNull()

        const custom = new GenericMediaMetadata("Title", "https://img", { k: 1 })
        expect(custom.type).toBe(MetadataType.Generic)
        expect(custom.title).toBe("Title")
        expect(custom.thumbnailUrl).toBe("https://img")
        expect(custom.custom).toEqual({ k: 1 })
    })

    test("PlayMessage defaults and explicit fields", () => {
        const minimal = new PlayMessage("video/mp4")
        expect(minimal.container).toBe("video/mp4")
        expect(minimal.url).toBeNull()
        expect(minimal.content).toBeNull()
        expect(minimal.time).toBeNull()
        expect(minimal.volume).toBeNull()
        expect(minimal.speed).toBeNull()
        expect(minimal.headers).toBeNull()
        expect(minimal.metadata).toBeNull()

        const meta = new GenericMediaMetadata("Clip")
        const full = new PlayMessage(
            "video/mp4",
            "https://example.com/v.mp4",
            null,
            12.5,
            0.8,
            1.5,
            { Authorization: "Bearer tok" },
            meta
        )
        expect(full.url).toBe("https://example.com/v.mp4")
        expect(full.time).toBe(12.5)
        expect(full.volume).toBe(0.8)
        expect(full.speed).toBe(1.5)
        expect(full.headers).toEqual({ Authorization: "Bearer tok" })
        expect(full.metadata).toBe(meta)
    })

    test("MediaItem and PlaylistContent", () => {
        const item1 = new MediaItem("image/jpeg")
        expect(item1.container).toBe("image/jpeg")
        expect(item1.cache).toBeNull()
        expect(item1.showDuration).toBeNull()

        const item2 = new MediaItem(
            "video/mp4",
            "https://example.com/2.mp4",
            null,
            0,
            1,
            1,
            true,
            10,
            { "X-Test": "1" },
            new GenericMediaMetadata("Two")
        )
        expect(item2.cache).toBe(true)
        expect(item2.showDuration).toBe(10)

        const playlistDefault = new PlaylistContent([item1, item2])
        expect(playlistDefault.contentType).toBe(ContentType.Playlist)
        expect(playlistDefault.items).toHaveLength(2)
        expect(playlistDefault.offset).toBeNull()
        expect(playlistDefault.forwardCache).toBeNull()
        expect(playlistDefault.backwardCache).toBeNull()

        const playlistFull = new PlaylistContent(
            [item1, item2],
            1,
            0.5,
            1.25,
            3,
            2,
            new GenericMediaMetadata("PL")
        )
        expect(playlistFull.offset).toBe(1)
        expect(playlistFull.volume).toBe(0.5)
        expect(playlistFull.speed).toBe(1.25)
        expect(playlistFull.forwardCache).toBe(3)
        expect(playlistFull.backwardCache).toBe(2)
    })

    test("playback control and update messages", () => {
        expect(new SeekMessage(42).time).toBe(42)

        const updateDef = new PlaybackUpdateMessage(1000, PlaybackState.Playing)
        expect(updateDef.generationTime).toBe(1000)
        expect(updateDef.state).toBe(PlaybackState.Playing)
        expect(updateDef.time).toBeNull()
        expect(updateDef.duration).toBeNull()
        expect(updateDef.speed).toBeNull()
        expect(updateDef.itemIndex).toBeNull()

        const updateFull = new PlaybackUpdateMessage(
            2000,
            PlaybackState.Paused,
            30,
            120,
            1.0,
            2
        )
        expect(updateFull.time).toBe(30)
        expect(updateFull.duration).toBe(120)
        expect(updateFull.speed).toBe(1.0)
        expect(updateFull.itemIndex).toBe(2)

        const volUpdate = new VolumeUpdateMessage(3000, 0.75)
        expect(volUpdate.generationTime).toBe(3000)
        expect(volUpdate.volume).toBe(0.75)

        expect(new SetVolumeMessage(0.5).volume).toBe(0.5)
        expect(new PlaybackErrorMessage("decode failed").message).toBe(
            "decode failed"
        )
        expect(new SetSpeedMessage(2.0).speed).toBe(2.0)
        expect(new VersionMessage(3).version).toBe(3)
        expect(new SetPlaylistItemMessage(4).itemIndex).toBe(4)
    })

    test("initial handshake and play update messages", () => {
        const senderDef = new InitialSenderMessage()
        expect(senderDef.displayName).toBeNull()
        expect(senderDef.appName).toBeNull()
        expect(senderDef.appVersion).toBeNull()

        const sender = new InitialSenderMessage("Phone", "Stash", "1.0.0")
        expect(sender.displayName).toBe("Phone")
        expect(sender.appName).toBe("Stash")
        expect(sender.appVersion).toBe("1.0.0")

        const playMsg = new PlayMessage("video/mp4", "https://example.com/a.mp4")
        const receiver = new InitialReceiverMessage("TV", "FCast", "2.0", playMsg)
        expect(receiver.displayName).toBe("TV")
        expect(receiver.playData).toBe(playMsg)

        const receiverDef = new InitialReceiverMessage()
        expect(receiverDef.playData).toBeNull()

        const playUpdate = new PlayUpdateMessage(5000, playMsg)
        expect(playUpdate.generationTime).toBe(5000)
        expect(playUpdate.playData).toBe(playMsg)

        const playUpdateDef = new PlayUpdateMessage(5001)
        expect(playUpdateDef.playData).toBeNull()
    })

    test("event subscription and event payload messages", () => {
        expect(new MediaItemStartEvent().type).toBe(EventType.MediaItemStart)
        expect(new MediaItemEndEvent().type).toBe(EventType.MediaItemEnd)
        expect(new MediaItemChangeEvent().type).toBe(EventType.MediaItemChange)

        const keyDown = new KeyDownEvent([KeyNames.Left, KeyNames.Right])
        expect(keyDown.type).toBe(EventType.KeyDown)
        expect(keyDown.keys).toEqual(["ArrowLeft", "ArrowRight"])

        const keyUp = new KeyUpEvent([KeyNames.Ok])
        expect(keyUp.type).toBe(EventType.KeyUp)
        expect(keyUp.keys).toEqual(["Enter"])

        const sub = new SubscribeEventMessage(keyDown)
        expect(sub.event).toBe(keyDown)

        const unsub = new UnsubscribeEventMessage(keyUp)
        expect(unsub.event).toBe(keyUp)

        const item = new MediaItem("video/mp4", "https://example.com/v.mp4")
        const mediaEvent = new MediaItemEvent(EventType.MediaItemStart, item)
        expect(mediaEvent.type).toBe(EventType.MediaItemStart)
        expect(mediaEvent.item).toBe(item)

        const keyEvent = new KeyEvent(EventType.KeyDown, KeyNames.Up, true, false)
        expect(keyEvent.type).toBe(EventType.KeyDown)
        expect(keyEvent.key).toBe("ArrowUp")
        expect(keyEvent.repeat).toBe(true)
        expect(keyEvent.handled).toBe(false)

        const eventMsg = new EventMessage(9999, keyEvent)
        expect(eventMsg.generationTime).toBe(9999)
        expect(eventMsg.event).toBe(keyEvent)
    })

    test("messages serialize cleanly to JSON", () => {
        const msg = new PlayMessage("video/mp4", "https://example.com/v.mp4", null, 5)
        const parsed = JSON.parse(JSON.stringify(msg))
        expect(parsed).toEqual({
            container: "video/mp4",
            url: "https://example.com/v.mp4",
            content: null,
            time: 5,
            volume: null,
            speed: null,
            headers: null,
            metadata: null
        })
    })
})
