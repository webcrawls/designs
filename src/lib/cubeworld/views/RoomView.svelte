<script lang="ts">
    import roomSprite from '#lib/cubeworld/assets/room-basic.png'
    import ImageLayer from './ImageLayer.svelte'
    import type { ViewProps } from './index'

    let _props: ViewProps = $props() // unused for now
</script>

<ImageLayer src={roomSprite} alt="Room" />
