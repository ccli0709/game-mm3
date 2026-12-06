import type { Facing, MapData } from '../../core/index.ts';

interface MinimapProps {
  map: MapData;
  position: { x: number; y: number; facing: Facing };
  exploredCoords: string[];
  wizardEyeActive?: boolean;
  defeatedSpawnIds?: string[];
}

const FACING_ROTATION: Record<Facing, number> = {
  N: 0,
  E: 90,
  S: 180,
  W: 270,
};

export function Minimap({
  map,
  position,
  exploredCoords,
  wizardEyeActive = false,
  defeatedSpawnIds = [],
}: MinimapProps) {
  const exploredSet = new Set(exploredCoords);
  const cellSize = Math.floor(224 / Math.max(map.width, map.height));

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${map.width}, ${cellSize}px)`,
        gap: 0,
        background: '#090b0f',
        padding: 4,
        borderRadius: 4,
        border: '1px solid #2d3548',
        justifyContent: 'center',
      }}
    >
      {map.tiles.map((row, y) =>
        row.map((tile, x) => {
          const isPlayer = position.x === x && position.y === y;
          const isExplored = exploredSet.has(`${x},${y}`);
          const dist = Math.abs(position.x - x) + Math.abs(position.y - y);
          const hasMonster =
            wizardEyeActive &&
            dist <= 6 &&
            map.spawns.some(
              (s) =>
                !defeatedSpawnIds.includes(s.id) &&
                s.position.x === x &&
                s.position.y === y,
            );

          let bg = '#090b0f';
          if (isExplored || (wizardEyeActive && dist <= 4)) {
            bg = tile.floorType === 'grass' ? '#244721' : '#3d424d';
          }

          return (
            <div
              key={`${x}-${y}`}
              style={{
                width: cellSize,
                height: cellSize,
                background: bg,
                borderTop:
                  isExplored && tile.edges.N !== 'none'
                    ? `1px solid ${tile.edges.N === 'door' ? '#d4af37' : tile.edges.N === 'secret_door' && wizardEyeActive ? '#c084fc' : '#8a94a6'}`
                    : 'none',
                borderRight:
                  isExplored && tile.edges.E !== 'none'
                    ? `1px solid ${tile.edges.E === 'door' ? '#d4af37' : tile.edges.E === 'secret_door' && wizardEyeActive ? '#c084fc' : '#8a94a6'}`
                    : 'none',
                borderBottom:
                  isExplored && tile.edges.S !== 'none'
                    ? `1px solid ${tile.edges.S === 'door' ? '#d4af37' : tile.edges.S === 'secret_door' && wizardEyeActive ? '#c084fc' : '#8a94a6'}`
                    : 'none',
                borderLeft:
                  isExplored && tile.edges.W !== 'none'
                    ? `1px solid ${tile.edges.W === 'door' ? '#d4af37' : tile.edges.W === 'secret_door' && wizardEyeActive ? '#c084fc' : '#8a94a6'}`
                    : 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: Math.max(8, cellSize - 4),
                color: '#ffd700',
                lineHeight: 1,
              }}
            >
              {isPlayer ? (
                <svg
                  viewBox="0 0 12 12"
                  width={Math.max(8, cellSize - 2)}
                  height={Math.max(8, cellSize - 2)}
                  style={{
                    transform: `rotate(${FACING_ROTATION[position.facing]}deg)`,
                    display: 'block',
                  }}
                >
                  <path
                    d="M6 1.5 L10 5.5 M6 1.5 L2 5.5 M6 1.5 L6 10.5"
                    stroke="#ffd700"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </svg>
              ) : hasMonster ? (
                <span style={{ color: '#ef4444', fontSize: 9 }}>●</span>
              ) : null}
            </div>
          );
        }),
      )}
    </div>
  );
}
