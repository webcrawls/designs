<script lang="ts">
    // One full picture, picked by how many guests are inside, plus the start button.
    // The guests themselves are hidden (views/index.ts): the picture shows them.
    import offSheet from '#lib/cubeworld/assets/room-disco-off.png'
    import offData from '#lib/cubeworld/assets/room-disco-off.json'
    import emptySheet from '#lib/cubeworld/assets/room-disco-empty.png'
    import emptyData from '#lib/cubeworld/assets/room-disco-empty.json'
    import p10Sheet from '#lib/cubeworld/assets/room-disco-10p.png'
    import p10Data from '#lib/cubeworld/assets/room-disco-10p.json'
    import p100Sheet from '#lib/cubeworld/assets/room-disco-100p.png'
    import p100Data from '#lib/cubeworld/assets/room-disco-100p.json'
    import { fromAseprite, type Anim } from '../anims'
    import { BLOCK_TYPES } from '../blocks'
    import AnimLayer from './AnimLayer.svelte'
    import DebugText from './DebugText.svelte'
    import type { ViewProps } from './index'

    const off = fromAseprite(offSheet, offData)
    const solo = fromAseprite(emptySheet, emptyData) // one dancer on stage, no crowd
    const p10 = fromAseprite(p10Sheet, p10Data)

    /** 2+ guests: first row whose `min` fill (guests / max) is reached wins. Swap in 25p/50p/75p when they exist. */
    const CROWD: { min: number; anim: Anim }[] = [
        { min: 1, anim: fromAseprite(p100Sheet, p100Data) },
        { min: 0.75, anim: p10 },
        { min: 0.5, anim: p10 },
        { min: 0.25, anim: p10 },
        { min: 0, anim: p10 }
    ]

    let { game, block, sticks }: ViewProps = $props()

    let max = $derived(BLOCK_TYPES[block.type].event?.maxGuests ?? 1)
    // counted from the moment they step in, which is also when they're hidden
    let guests = $derived(sticks.filter((s) => s.activity === 'party' && s.targetId === block.id).length)
    let ev = $derived(block.event)
    let anim = $derived(
        guests === 0 ? off : guests === 1 ? solo : CROWD.find((c) => guests / max >= c.min)!.anim
    )

    let lines = $derived([
        'DANCE FLOOR',
        `phase: ${ev?.phase ?? '-'}`,
        ev && ev.phase !== 'ready' ? `timer: ${Math.ceil(ev.timer)}s` : '',
        `guests: ${guests}/${max}`,
        `playing: ${ev?.phase === 'playing'}`
    ])
</script>

<AnimLayer {anim} />
<!-- <DebugText {lines} transparent /> -->
{#if ev?.phase === 'ready' || ev?.phase === 'cooldown'}
    <button class="start" disabled={ev.phase === 'cooldown'} onclick={() => game.startEvent(block)}>
        {ev.phase === 'cooldown' ? `${Math.ceil(ev.timer)}s` : 'start'}
    </button>
{/if}

<style>
    .start {
        position: absolute;
        bottom: 4px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 2;
        font-family: monospace;
    }
</style>
