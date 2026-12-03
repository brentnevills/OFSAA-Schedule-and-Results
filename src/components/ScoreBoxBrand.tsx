import React from 'react';

interface ScoreBoxMarkProps {
  variant?: 'light' | 'dark';
  className?: string;
}

const DOT_ROWS_Y = [5.5, 16.3, 27.1, 37.9, 48.7, 59.5, 70.3];

const S_POINTS: Array<[number, number]> = [
  // Row 0
  [16.1, DOT_ROWS_Y[0]],
  [26.7, DOT_ROWS_Y[0]],
  [37.3, DOT_ROWS_Y[0]],
  [47.9, DOT_ROWS_Y[0]],
  // Row 1
  [5.5, DOT_ROWS_Y[1]],
  [58.5, DOT_ROWS_Y[1]],
  // Row 2
  [5.5, DOT_ROWS_Y[2]],
  // Row 3
  [16.1, DOT_ROWS_Y[3]],
  [26.7, DOT_ROWS_Y[3]],
  [37.3, DOT_ROWS_Y[3]],
  [47.9, DOT_ROWS_Y[3]],
  // Row 4
  [58.5, DOT_ROWS_Y[4]],
  // Row 5
  [5.5, DOT_ROWS_Y[5]],
  [58.5, DOT_ROWS_Y[5]],
  // Row 6
  [16.1, DOT_ROWS_Y[6]],
  [26.7, DOT_ROWS_Y[6]],
  [37.3, DOT_ROWS_Y[6]],
  [47.9, DOT_ROWS_Y[6]],
];

const B_POINTS: Array<[number, number]> = [
  // Left vertical spine (rows 0..6)
  [79.5, DOT_ROWS_Y[0]],
  [79.5, DOT_ROWS_Y[1]],
  [79.5, DOT_ROWS_Y[2]],
  [79.5, DOT_ROWS_Y[3]],
  [79.5, DOT_ROWS_Y[4]],
  [79.5, DOT_ROWS_Y[5]],
  [79.5, DOT_ROWS_Y[6]],
  // Top bar
  [90.1, DOT_ROWS_Y[0]],
  [100.7, DOT_ROWS_Y[0]],
  [111.3, DOT_ROWS_Y[0]],
  [121.9, DOT_ROWS_Y[0]],
  // Upper curve right
  [132.5, DOT_ROWS_Y[1]],
  [132.5, DOT_ROWS_Y[2]],
  // Middle bar
  [90.1, DOT_ROWS_Y[3]],
  [100.7, DOT_ROWS_Y[3]],
  [111.3, DOT_ROWS_Y[3]],
  [121.9, DOT_ROWS_Y[3]],
  // Lower curve right
  [132.5, DOT_ROWS_Y[4]],
  [132.5, DOT_ROWS_Y[5]],
  // Bottom bar
  [90.1, DOT_ROWS_Y[6]],
  [100.7, DOT_ROWS_Y[6]],
  [111.3, DOT_ROWS_Y[6]],
  [121.9, DOT_ROWS_Y[6]],
];

export const ScoreBoxMark: React.FC<ScoreBoxMarkProps> = ({
  variant = 'light',
  className = 'h-7 w-auto shrink-0',
}) => {
  const dotColor = variant === 'dark' ? '#ffffff' : '#0b2341';
  const barColor = variant === 'dark' ? '#ef4444' : '#e11d48';

  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 138 100"
      role="img"
      aria-label="ScoreBox SB logo"
      className={className}
    >
      <g fill={dotColor}>
        {S_POINTS.map(([cx, cy], idx) => (
          <circle key={`s-${idx}`} cx={cx} cy={cy} r={4.6} />
        ))}
        {B_POINTS.map(([cx, cy], idx) => (
          <circle key={`b-${idx}`} cx={cx} cy={cy} r={4.6} />
        ))}
      </g>
      <rect x={1} y={89} width={136} height={10} fill={barColor} />
    </svg>
  );
};
