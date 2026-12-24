<script lang="ts">
    // placeholder until real animations exist
    import idleSprite from '#lib/cubeworld/assets/man-empty-static.png'
    import Sprite from './Sprite.svelte'
    import { WORK_ANIMS, relaxActivityFor, transitionFor, type Anim } from './anims'
    import { BLOCK_TYPES, widthOf, type BlockType } from './blocks'
    import type { Stick } from './sticks'

    // blockType = the block the stick is in (picks the work animation)
    let { stick, blockType }: { stick: Stick; blockType: BlockType } = $props()

    /** hanging out here, not working or passing through */
    let relaxing = $derived(stick.state === 'resting' || stick.state === 'idle')

    /** current animation + how far into it; null = static idle sprite */
    let current = $derived.by((): { anim: Anim; elapsed: number } | null => {
        if (stick.state === 'transition' && stick.dir && stick.phase) {
            const anim = transitionFor(stick.dir, stick.variant)?.[stick.phase]
            // transition timer counts down, so elapsed = length - remaining
            if (anim) return { anim, elapsed: anim.duration - stick.timer }
        }
        if (stick.state === 'working') {
            const anim = WORK_ANIMS[blockType]
            if (anim) return { anim, elapsed: stick.animTime % anim.duration } // looped
        }
        if (relaxing) {
            const anim = relaxActivityFor(blockType, stick.relaxRoll)?.anim
            if (anim) return { anim, elapsed: stick.animTime % anim.duration }
        }
        return null
    })

    /** px on screen (art is drawn at 2x); wider for wide animations */
    let frameWidth = $derived((current?.anim.frames[0].w ?? 64) * 2)
    /** up/down as a fraction of the block's height, only in blocks where sticks spread out (the lake) */
    let offsetY = $derived(relaxing ? stick.y * (BLOCK_TYPES[blockType].relax?.spreadY ?? 0) : 0)

    // hover card position (viewport coords); null = hidden
    let mouse = $state<{ x: number; y: number } | null>(null)
    const track = (e: MouseEvent) => (mouse = { x: e.clientX, y: e.clientY })
</script>

<!-- centered on stick.x (which is in cells). Sticks passing through draw over the ones hanging out -->
<div
    class="frame"
    style:left="{(stick.x / widthOf(blockType)) * 100}%"
    style:top="{offsetY * 100}%"
    style:width="{frameWidth}px"
    style:margin-left="{-frameWidth / 2}px"
    style:z-index={relaxing ? 0 : 1}
>
    {#if current}
        <Sprite anim={current.anim} elapsed={current.elapsed} flip={stick.facing === -1} />
    {:else}
        <img src={idleSprite} alt="" draggable="false" style:transform="scaleX({stick.facing})" />
    {/if}
    <!-- hover target around the figure only, so the rest of the block still feels like the block -->
    <div
        class="hitbox"
        role="img"
        aria-label="stick"
        onmouseenter={track}
        onmousemove={track}
        onmouseleave={() => (mouse = null)}
    ></div>
</div>

<!-- fixed, so the block's overflow: hidden doesn't clip it -->
{#if mouse}
    <div class="info" style:left="{mouse.x + 12}px" style:top="{mouse.y + 12}px">
        <div>state: {stick.state}</div>
        <div>activity: {stick.activity ?? '-'}</div>
        <div>energy: {Math.round(stick.energy * 100)}%</div>
        {#if stick.state === 'idle'}<div>next in: {stick.timer.toFixed(1)}s</div>{/if}
        {#if stick.path.length}<div>blocks to go: {stick.path.length}</div>{/if}
        {#each stick.buffs as buff}
            <div>buff: {buff.stat} x{buff.mult} ({Math.ceil(buff.remaining)}s{buff.ticking ? '' : ', waiting for work'})</div>
        {/each}
    </div>
{/if}

<style>
    .frame {
        position: absolute;
        height: 100%;
        pointer-events: none; /* let drags hit the block */
    }

    .frame img {
        width: 100%;
        height: 100%;
        image-rendering: pixelated;
    }

    /* rough box around the figure in the middle of the frame; adjust to fit the art */
    .hitbox {
        position: absolute;
        left: calc(50% - 13px);
        width: 26px;
        top: 40%;
        height: 40%;
        pointer-events: auto;
    }

    .info {
        position: fixed;
        z-index: 10;
        pointer-events: none;
        padding: 0.25rem 0.5rem;
        border: 3px groove black;
        background: white;
        color: black;
        font-family: monospace;
    }
</style>
