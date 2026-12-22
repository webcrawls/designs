<script lang="ts">
    // A full-size looping animation layer, on its own clock.
    import Sprite from '../Sprite.svelte'
    import type { Anim } from '../anims'

    let { anim }: { anim: Anim } = $props()

    let elapsed = $state(0)

    $effect(() => {
        const start = performance.now()
        let raf = requestAnimationFrame(function loop(now) {
            elapsed = ((now - start) / 1000) % anim.duration
            raf = requestAnimationFrame(loop)
        })
        return () => cancelAnimationFrame(raf)
    })
</script>

<div class="layer">
    <Sprite {anim} {elapsed} />
</div>

<style>
    .layer {
        position: absolute;
        inset: 0;
    }
</style>
