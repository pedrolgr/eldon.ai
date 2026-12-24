/** The Eldon badge. Decorative: always pair it with visible or accessible text. */
export function EldonMark({ size = 36 }: { size?: number }) {
  return <img src="/eldon.svg" width={size} height={size} alt="" />;
}
