<script lang="ts">
    import lakeSprite from '#lib/cubeworld/assets/building-lake.png'
    import ImageLayer from './ImageLayer.svelte'
    import type { ViewProps } from './index'

    let _props: ViewProps = $props() // unused for now
</script>

<ImageLayer src={lakeSprite} alt="Lake" />
