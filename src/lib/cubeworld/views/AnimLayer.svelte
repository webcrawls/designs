<script lang="ts">
    // A full-size animation layer, on its own clock. Loops, or with `once` plays through and disappears.
    import Sprite from '../Sprite.svelte'
    import type { Anim } from '../anims'

    let { anim, once = false }: { anim: Anim; once?: boolean } = $props()

    let elapsed = $state(0)
    let done = $state(false)

    $effect(() => {
        const start = performance.now()
        let raf = requestAnimationFrame(function loop(now) {
            const time = (now - start) / 1000
            if (once && time >= anim.duration) {
                done = true
                return
            }
            elapsed = time % anim.duration
            raf = requestAnimationFrame(loop)
        })
        return () => cancelAnimationFrame(raf)
    })
</script>

{#if !done}
    <div class="layer">
        <Sprite {anim} {elapsed} />
    </div>
{/if}

<style>
    .layer {
        position: absolute;
        inset: 0;
    }
</style>
