<script lang="ts">
    import growingSprite from '#lib/cubeworld/assets/building-farm-growning.png'
    import grownSprite from '#lib/cubeworld/assets/building-farm-grown.png'
    import ImageLayer from './ImageLayer.svelte'
    import type { ViewProps } from './index'

    let { game, block }: ViewProps = $props()

    // later: more growth stages, picked from block.progress (1 = ripe)
    let ripe = $derived(game.isRipe(block.id))
</script>

<ImageLayer src={ripe ? grownSprite : growingSprite} alt={ripe ? 'Farm, ready to harvest' : 'Farm, growing'} />
