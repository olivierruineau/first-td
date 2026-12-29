// Godot stores positions as 32-bit floats; rounding the same way keeps both simulations in step.
export const f32 = Math.fround;

export function distance(a, b) {
  const dx = f32(a.x - b.x);
  const dy = f32(a.y - b.y);
  return f32(Math.sqrt(f32(f32(dx * dx) + f32(dy * dy))));
}
