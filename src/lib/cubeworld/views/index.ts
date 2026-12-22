import type { Component } from 'svelte'
import type { BlockState, BlockType } from '../blocks'
import type { Stick } from '../sticks'
import type { Game } from '../game.svelte'

import roomSprite from '#lib/cubeworld/assets/room-basic.png'
import mineSprite from '#lib/cubeworld/assets/cube-mine-static.png'
import discoSprite from '#lib/cubeworld/assets/room-disco-off.png'
import RoomView from './RoomView.svelte'
import MineView from './MineView.svelte'
import DiscoView from './DiscoView.svelte'

/** what every block view gets */
export type ViewProps = { game: Game; block: BlockState; sticks: Stick[] }

/** how a block type looks in the shop */
export type ShopIcon = { sprite: string } | { text: string }

export type BlockView = {
    component: Component<ViewProps>
    shop: ShopIcon
    /** which sticks inside get drawn on top of the view (default: all). Hide ones the art already shows. */
    showStick?: (stick: Stick) => boolean
}

export const BLOCK_VIEWS: Record<BlockType, BlockView> = {
    room: { component: RoomView, shop: { sprite: roomSprite } },
    mine: { component: MineView, shop: { sprite: mineSprite } },
    // the disco art shows its guests: hide them from the moment they step in
    disco: {
        component: DiscoView,
        shop: { sprite: discoSprite },
        showStick: (s) => !(s.activity === 'party' && s.targetId === s.blockId)
    }
}
