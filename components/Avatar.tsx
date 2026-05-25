import { initials, userColor } from '@/lib/format';

export default function Avatar({
  user,
  size = 32,
  ring = false,
}: {
  user: { id: string; name: string };
  size?: number;
  ring?: boolean;
}) {
  const color = userColor(user.id);
  return (
    <div
      title={user.name}
      style={{
        width: size,
        height: size,
        background: `linear-gradient(135deg, ${color}, ${color}cc)`,
        boxShadow: ring ? `0 0 0 2px #0a0a0b, 0 0 0 3px ${color}` : undefined,
      }}
      className="rounded-full inline-flex items-center justify-center text-white font-semibold flex-shrink-0"
    >
      <span style={{ fontSize: size * 0.4 }}>{initials(user.name)}</span>
    </div>
  );
}
