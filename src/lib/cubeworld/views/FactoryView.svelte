<script lang="ts">
    // Smokes while someone's working. The sticks themselves are hidden (views/index.ts):
    // instead, each worker plays the "entering" animation once when it steps in.
    import activeSheet from '#lib/cubeworld/assets/building-factory-active.png'
    import activeData from '#lib/cubeworld/assets/building-factory-active.json'
    import inactiveSheet from '#lib/cubeworld/assets/building-factory-inactive.png'
    import inactiveData from '#lib/cubeworld/assets/building-factory-inactive.json'
    import enteringSheet from '#lib/cubeworld/assets/building-factory-entering.png'
    import enteringData from '#lib/cubeworld/assets/building-factory-entering.json'
    import { fromAseprite } from '../anims'
    import AnimLayer from './AnimLayer.svelte'
    import type { ViewProps } from './index'

    const active = fromAseprite(activeSheet, activeData)
    const inactive = fromAseprite(inactiveSheet, inactiveData)
    const entering = fromAseprite(enteringSheet, enteringData)

    let { block, sticks }: ViewProps = $props()

    let running = $derived(sticks.some((s) => s.state === 'working'))
    /** here to work (not passing through), from the moment they step in */
    let workers = $derived(sticks.filter((s) => s.activity === 'work' && s.targetId === block.id))
</script>

<AnimLayer anim={running ? active : inactive} />
<!-- one layer per worker, so several can walk in at once -->
{#each workers as worker (worker.id)}
    <AnimLayer anim={entering} once />
{/each}
