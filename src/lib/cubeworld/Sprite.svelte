<script lang="ts">
    import { frameAt, type Anim } from './anims'

    // `elapsed` (seconds) comes from game state, so the animation stays in sync with the logic
    let { anim, elapsed, flip = false }: { anim: Anim; elapsed: number; flip?: boolean } = $props()

    let frame = $derived(frameAt(anim, elapsed))

    // scale the sheet so one frame fills the element, then slide to the current frame
    let size = $derived(`${(anim.sheetW / frame.w) * 100}% ${(anim.sheetH / frame.h) * 100}%`)
    let pos = $derived(
        `${anim.sheetW === frame.w ? 0 : (frame.x / (anim.sheetW - frame.w)) * 100}% ` +
            `${anim.sheetH === frame.h ? 0 : (frame.y / (anim.sheetH - frame.h)) * 100}%`
    )
</script>

<div
    class="sprite"
    style:background-image="url({anim.sheet})"
    style:background-size={size}
    style:background-position={pos}
    style:transform={flip ? 'scaleX(-1)' : undefined}
></div>

<style>
    .sprite {
        width: 100%;
        height: 100%;
        background-repeat: no-repeat;
        image-rendering: pixelated;
    }
</style>
