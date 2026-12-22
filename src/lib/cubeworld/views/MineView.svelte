<script lang="ts">
    import mineSprite from '#lib/cubeworld/assets/cube-mine-static.png'
    import ImageLayer from './ImageLayer.svelte'
    import type { ViewProps } from './index'

    let _props: ViewProps = $props() // unused for now
</script>

<ImageLayer src={mineSprite} alt="Mine" />
