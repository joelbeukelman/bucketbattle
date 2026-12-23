import type { WorldLayout } from '@bb/world';

/** Whether a spot is on a raised block, not the road. */
export const onKerb = (layout: Pick<WorldLayout, 'blocks'>, x: number, z: number) => layout.blocks.some(({ outer: r }) => x >= r.x && x <= r.x + r.w && z >= r.z && z <= r.z + r.d);
