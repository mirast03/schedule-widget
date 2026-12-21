// Subject colors. The first six match the old Mac widget.
export const PALETTE = [
  '#5C9EFF', '#FF9E4D', '#F26B7A', '#6BD98C', '#BF85FF', '#40D9D9',
  '#FFD43B', '#FF7AC6', '#9CA3FF', '#A3D977', '#C9A27E', '#8E8E93',
]

/** The first palette color no subject uses yet. */
export function nextColor(used: string[]): string {
  const taken = new Set(used.map((c) => c.toUpperCase()))
  return PALETTE.find((c) => !taken.has(c.toUpperCase())) ?? PALETTE[used.length % PALETTE.length]
}
