const accentMap: Record<string, string> = {
  amber: 'border-amber-300 bg-amber-50',
  lapis: 'border-blue-300 bg-blue-50',
  moss: 'border-green-300 bg-green-50',
  clay: 'border-red-300 bg-red-50',
};

const accentValueMap: Record<string, string> = {
  amber: 'text-amber-700',
  lapis: 'text-blue-700',
  moss: 'text-green-700',
  clay: 'text-red-700',
};

export function StatCard({ label, value, accent }: { label: string; value: string | number; accent?: string }) {
  const tone = accent ? accentMap[accent] : 'border-ink/15 bg-rice';
  const valueTone = accent ? accentValueMap[accent] : 'text-ink';
  return (
    <div className={`border p-5 ${tone}`}>
      <p className="text-sm text-ink/55">{label}</p>
      <p className={`mt-2 font-display text-3xl ${valueTone}`}>{value}</p>
    </div>
  );
}
